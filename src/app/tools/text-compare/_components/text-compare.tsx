"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, Eraser, FileDiff, Loader2 } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadText, formatBytes, stripExtension } from "@/lib/download";
import type { CompareInput, CompareResult } from "@/lib/text-compare/diff";
import { CodeArea } from "../../_text/code-area";
import { OpenFileButton } from "../../_text/open-file-button";
import { readTextFile } from "../../_text/text-file";
import { ToggleRow } from "../../_text/toggle-row";
import { useWorkerTask, type WorkerReply } from "../../_text/use-worker-task";
import type { PatchInput } from "./compare.worker";
import { DiffView, type Layout } from "./diff-view";

type SideName = "left" | "right";
interface Doc {
  text: string;
  /** File name, when it came from a file. */
  name: string | null;
  /** Which line endings the file had. */
  windows: boolean | null;
}

const EMPTY: Doc = { text: "", name: null, windows: null };
const MAX_MB = 5;
const MAX_LENGTH = MAX_MB * 1024 * 1024;
const FIRST_ROWS = 2000;

const GUIDE: ToolGuideSection[] = [
  {
    title: "Add two versions",
    content: "Paste text, press Open file, or drop a file on either side. The older version goes on the left. Swap turns them around.",
  },
  {
    title: "Read the result",
    content:
      "Lines with a minus sign are only in the original and lines with a plus sign are only in the new version. Stronger color marks the words that changed. The arrow buttons jump between changes.",
  },
  {
    title: "Hide the noise",
    content:
      "Ignore capitals and Ignore spacing treat such lines as equal. Fold unchanged lines keeps three lines around each change and hides the rest until you open them.",
  },
  {
    title: "Patch files",
    content: "Save patch writes a unified diff. In the folder of the original file, run \"patch < changes.patch\" to apply it.",
  },
];

const createWorker = () => new Worker(new URL("./compare.worker.ts", import.meta.url), { type: "module" });

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

export function TextCompare() {
  const [docs, setDocs] = useState<Record<SideName, Doc>>({ left: EMPTY, right: EMPTY });
  const [layout, setLayout] = useState<Layout>(() =>
    window.matchMedia("(min-width: 768px)").matches ? "split" : "unified",
  );
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreSpace, setIgnoreSpace] = useState(false);
  const [fold, setFold] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [patching, setPatching] = useState(false);
  const [limit, setLimit] = useState(FIRST_ROWS);
  const [position, setPosition] = useState<{ result: CompareResult; index: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const patchWorker = useRef<Worker | null>(null);
  useEffect(() => () => patchWorker.current?.terminate(), []);

  const left = docs.left.text;
  const right = docs.right.text;
  const tooLong = left.length > MAX_LENGTH || right.length > MAX_LENGTH;
  const ready = left !== "" && right !== "" && !tooLong;
  const input = useMemo<CompareInput | null>(
    () => (ready ? { left, right, ignoreCase, ignoreSpace } : null),
    [ready, left, right, ignoreCase, ignoreSpace],
  );
  const { status, result } = useWorkerTask<CompareInput, CompareResult>(createWorker, input, {
    timeout: 30_000,
    delay: 150,
  });

  /** The first row of each run of changed rows. */
  const changes = useMemo(
    () =>
      result
        ? result.rows.flatMap((row, i) =>
            row.kind !== "same" && (i === 0 || result.rows[i - 1].kind === "same") ? [i] : [],
          )
        : [],
    [result],
  );
  const current = position && position.result === result ? position.index : -1;
  const equal = result !== null && changes.length === 0;
  const lineEndings =
    docs.left.windows !== null && docs.right.windows !== null && docs.left.windows !== docs.right.windows;

  const setDoc = (side: SideName, doc: Doc) => setDocs((all) => ({ ...all, [side]: doc }));

  const open = async (side: SideName, file: File) => {
    try {
      const raw = await readTextFile(file, MAX_MB);
      setDoc(side, { text: raw.replace(/\r\n?/g, "\n"), name: file.name, windows: raw.includes("\r\n") });
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That file couldn't be opened.");
    }
  };

  const goTo = (step: 1 | -1) => {
    if (!result || changes.length === 0) return;
    const start = current === -1 && step === -1 ? 0 : current;
    const index = (start + step + changes.length) % changes.length;
    const row = changes[index];
    setPosition({ result, index });
    if (row >= limit) setLimit(row + FIRST_ROWS);
    // Wait for rows that this just revealed.
    setTimeout(() => {
      const box = scroller.current;
      const target = box?.querySelector<HTMLElement>(`[data-row="${row}"]`);
      if (box && target) {
        box.scrollTop += target.getBoundingClientRect().top - box.getBoundingClientRect().top - 72;
      }
    }, 30);
  };

  const savePatch = () => {
    setProblem(null);
    setPatching(true);
    patchWorker.current?.terminate();
    const worker = createWorker();
    patchWorker.current = worker;
    const finish = (message: string | null) => {
      worker.terminate();
      setPatching(false);
      setProblem(message);
    };
    worker.onmessage = (event: MessageEvent<WorkerReply<string | null>>) => {
      if (!("result" in event.data) && !("error" in event.data)) return;
      const patch = "result" in event.data ? event.data.result : null;
      if (patch === null) {
        finish("These texts are too different to write a patch in reasonable time.");
        return;
      }
      downloadText(patch, `${stripExtension(docs.right.name ?? "changes")}.patch`, "text/x-diff");
      finish(null);
    };
    worker.onerror = () => finish("The patch couldn't be made. Try again.");
    const request: PatchInput = {
      patch: true,
      left,
      right,
      leftName: docs.left.name ?? "original.txt",
      rightName: docs.right.name ?? docs.left.name ?? "original.txt",
    };
    worker.postMessage(request);
  };

  const editor = (side: SideName, label: string, placeholder: string) => (
    <div className="min-w-0">
      <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
        <span className="min-w-0 truncate text-sm font-medium">{docs[side].name ?? label}</span>
        <OpenFileButton
          size="sm"
          variant="ghost"
          className="ml-auto"
          inputLabel={`Open a file as ${label.toLowerCase()}`}
          onFile={(file) => open(side, file)}
        />
      </div>
      <CodeArea
        label={label}
        placeholder={placeholder}
        value={docs[side].text}
        onValueChange={(text) => setDoc(side, { ...docs[side], text })}
        onFile={(file) => open(side, file)}
        lineNumbers
        boxClassName="h-52 lg:h-64"
      />
    </div>
  );

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Button
            type="button"
            variant="outline"
            disabled={!left && !right}
            onClick={() => setDocs({ left: docs.right, right: docs.left })}
          >
            <ArrowLeftRight aria-hidden="true" />
            Swap
          </Button>
          <Button type="button" variant="outline" disabled={!ready || patching || left === right} onClick={savePatch}>
            {patching ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDiff aria-hidden="true" />}
            Save patch
          </Button>
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            disabled={!left && !right}
            title="Clear both sides?"
            description="Both texts are removed from this page. Your files are not changed."
            confirmLabel="Clear both"
            onConfirm={() => {
              setDocs({ left: EMPTY, right: EMPTY });
              setProblem(null);
            }}
          >
            <Eraser aria-hidden="true" />
            Clear
          </ConfirmButton>
        </WorkspaceBar>

        <div className="grid divide-y divide-border border-b border-border md:grid-cols-2 md:divide-x md:divide-y-0">
          {editor("left", "Original", "Paste the original text, or drop a file.")}
          {editor("right", "New version", "Paste the new version, or drop a file.")}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border bg-muted/60 px-3 py-2.5">
          <Segmented
            label="Layout"
            value={layout}
            onValueChange={setLayout}
            options={[
              { value: "split", label: "Side by side" },
              { value: "unified", label: "Unified" },
            ]}
          />
          <ToggleRow className="items-center" label="Ignore capitals" checked={ignoreCase} onCheckedChange={setIgnoreCase} />
          <ToggleRow className="items-center" label="Ignore spacing" checked={ignoreSpace} onCheckedChange={setIgnoreSpace} />
          <ToggleRow className="items-center" label="Fold unchanged lines" checked={fold} onCheckedChange={setFold} />
          {changes.length > 0 && (
            <div className="flex items-center gap-1 lg:ml-auto">
              <span className="mr-1 text-sm text-muted-foreground tabular-nums" aria-live="polite">
                {current >= 0 ? `${current + 1} of ${changes.length}` : plural(changes.length, "change", "changes")}
              </span>
              <Button type="button" variant="outline" size="icon" aria-label="Previous change" title="Previous change" onClick={() => goTo(-1)}>
                <ArrowUp />
              </Button>
              <Button type="button" variant="outline" size="icon" aria-label="Next change" title="Next change" onClick={() => goTo(1)}>
                <ArrowDown />
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-3 p-3 empty:hidden">
          {problem && <Notice tone="error">{problem}</Notice>}
          {tooLong && (
            <Notice tone="error">
              Each side can be up to {MAX_MB} MB. The longer one is about{" "}
              {formatBytes(Math.max(left.length, right.length))}. Compare it in parts.
            </Notice>
          )}
          {status === "timeout" && (
            <Notice tone="error">This comparison took too long and was stopped. Compare smaller parts.</Notice>
          )}
          {status === "failed" && <Notice tone="error">The comparison failed. Reload the page and try again.</Notice>}
          {ready && result?.rough && (
            <Notice tone="warning">
              These texts are large and very different, so lines are matched by position only. Compare smaller parts
              for a closer match.
            </Notice>
          )}
          {ready && lineEndings && (
            <Notice tone="info">
              These files use different line endings (Windows and Unix). That difference isn&apos;t marked below.
            </Notice>
          )}
          {ready && equal && status === "done" && (
            <Notice tone="success">
              {left === right
                ? "The two texts are identical."
                : ignoreCase || ignoreSpace
                  ? "No differences, apart from what you chose to ignore."
                  : "Every line is the same. Only the line break at the end differs."}
            </Notice>
          )}
          {!ready && !tooLong && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {left || right ? "Add the other version to see what changed." : "Add text to both sides to see what changed."}
            </p>
          )}
          {ready && status === "busy" && !result && (
            <p role="status" className="py-8 text-center text-sm text-muted-foreground">
              Comparing
            </p>
          )}
          {ready && result && !equal && (
            <p className="text-sm" data-testid="summary">
              <span className="text-emerald-700 dark:text-emerald-400">{plural(result.added, "line", "lines")} added</span>
              {", "}
              <span className="text-pink-700 dark:text-pink-400">{plural(result.removed, "line", "lines")} removed</span>
              {`, ${plural(result.changed, "line", "lines")} edited, ${result.same.toLocaleString("en-US")} unchanged`}
            </p>
          )}
        </div>

        {ready && result && !equal && (
          <div className="border-t border-border">
            <DiffView
              rows={result.rows}
              layout={layout}
              fold={fold}
              limit={limit}
              onLimitChange={setLimit}
              scrollRef={scroller}
            />
          </div>
        )}
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
