"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { ArrowLeft, Crosshair, Download, Eraser, Wrench } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { downloadText, stripExtension } from "@/lib/download";
import { detectDelimiter, fromCsv, toCsv, type Delimiter } from "@/lib/json-formatter/csv";
import { JsonError, parseJson, type JsonNode } from "@/lib/json-formatter/parse";
import { findUnsafeNumbers, sortKeys, writeJson, writeYaml, type Indent } from "@/lib/json-formatter/write";
import { fromYaml, YamlError } from "@/lib/json-formatter/yaml";
import { CodeArea } from "../../_text/code-area";
import { OpenFileButton } from "../../_text/open-file-button";
import { Picker } from "../../_text/picker";
import { readTextFile } from "../../_text/text-file";
import { replaceRange } from "../../_text/textarea-edit";
import { ToggleRow } from "../../_text/toggle-row";
import { JsonTree } from "./json-tree";

type Format = "json" | "yaml" | "csv";
type View = "formatted" | "minified" | "tree" | "yaml" | "csv";

const FORMATS: { value: Format; label: string }[] = [
  { value: "json", label: "JSON" },
  { value: "yaml", label: "YAML" },
  { value: "csv", label: "CSV" },
];

const VIEWS: { value: View; label: string }[] = [
  { value: "formatted", label: "Formatted" },
  { value: "minified", label: "Minified" },
  { value: "tree", label: "Tree" },
  { value: "yaml", label: "YAML" },
  { value: "csv", label: "CSV" },
];

const INDENTS: { value: Indent; label: string }[] = [
  { value: "2", label: "2 spaces" },
  { value: "4", label: "4 spaces" },
  { value: "tab", label: "Tabs" },
];

const DELIMITERS: { value: Delimiter | "auto"; label: string }[] = [
  { value: "auto", label: "Detect separator" },
  { value: ",", label: "Comma" },
  { value: ";", label: "Semicolon" },
  { value: "\t", label: "Tab" },
  { value: "|", label: "Vertical bar" },
];

const LIMIT_MB: Record<Format, number> = { json: 10, yaml: 2, csv: 10 };

const SAMPLE = `{"shop":"Corner Books","open":true,"orderId":12345678901234567890,"address":{"street":"4 Mill Lane","city":"Leeds"},"books":[{"title":"Night Garden","price":12.50,"tags":["novel","new"]},{"title":"Bread at Home","price":18.00,"tags":[]}],"closed":null}`;

const GUIDE: ToolGuideSection[] = [
  {
    title: "Two boxes",
    content:
      "Your text goes on the left and the result shows on the right while you type. Use as input moves the result to the left, so you can carry on from there.",
  },
  {
    title: "Find a mistake",
    content:
      "The message names the line and column. Go to it puts the cursor there. If the text is nearly JSON, Repair rewrites it as valid JSON.",
  },
  {
    title: "Browse the tree",
    content:
      "Click a row to see its path and copy it or its value. Search looks through names and values. Press Enter for the next match and Shift+Enter for the previous one.",
  },
  {
    title: "Convert",
    content:
      "Pick YAML or CSV as the view to convert from JSON. To go the other way, choose YAML or CSV above the left box.",
  },
];

interface Problem {
  message: string;
  line?: number;
  column?: number;
  offset?: number;
}
interface Parsed {
  node: JsonNode | null;
  problem: Problem | null;
  warnings: string[];
}

function read(
  text: string,
  format: Format,
  csv: { delimiter: Delimiter | "auto"; header: boolean; typed: boolean },
): Parsed {
  if (!text.trim()) return { node: null, problem: null, warnings: [] };
  if (text.length > LIMIT_MB[format] * 1024 * 1024) {
    return {
      node: null,
      problem: { message: `This is larger than ${LIMIT_MB[format]} MB, the most this tool takes for ${format.toUpperCase()}. Try a part of it.` },
      warnings: [],
    };
  }
  try {
    if (format === "json") {
      const { node, duplicates } = parseJson(text);
      const names = duplicates.slice(0, 3).map((name) => `"${name}"`).join(", ");
      return {
        node,
        problem: null,
        warnings: duplicates.length
          ? [`${names}${duplicates.length > 3 ? " and others are" : duplicates.length > 1 ? " are" : " is"} used more than once in the same object. Most programs keep only the last one.`]
          : [],
      };
    }
    const delimiter = csv.delimiter === "auto" ? detectDelimiter(text) : csv.delimiter;
    const result = format === "yaml" ? fromYaml(text) : fromCsv(text, { ...csv, delimiter });
    return { ...result, problem: null };
  } catch (error) {
    const place =
      error instanceof JsonError || error instanceof YamlError
        ? { line: error.line, column: error.column, offset: error.offset }
        : {};
    const message = error instanceof Error ? error.message : "This text couldn't be read.";
    return { node: null, problem: { message, ...place }, warnings: [] };
  }
}

/** The line with the mistake, cut to a readable length, with a pointer under the spot. */
function excerpt(text: string, offset: number): { line: string; pointer: string } {
  const start = text.lastIndexOf("\n", offset - 1) + 1;
  const end = text.indexOf("\n", offset);
  const from = Math.max(start, offset - 30);
  const line = text.slice(from, Math.min(end === -1 ? text.length : end, offset + 30)).replace(/\t/g, " ");
  return { line, pointer: `${" ".repeat(offset - from)}^` };
}

export function JsonFormatter() {
  const [text, setText] = useState("");
  const [format, setFormat] = useState<Format>("json");
  const [view, setView] = useState<View>("formatted");
  const [indent, setIndent] = useState<Indent>("2");
  const [sorted, setSorted] = useState(false);
  const [delimiter, setDelimiter] = useState<Delimiter | "auto">("auto");
  const [header, setHeader] = useState(true);
  const [typed, setTyped] = useState(true);
  const [name, setName] = useState<string | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const shown = useDeferredValue(text);
  const parsed = useMemo(
    () => read(shown, format, { delimiter, header, typed }),
    [shown, format, delimiter, header, typed],
  );
  const node = useMemo(
    () => (parsed.node && sorted ? sortKeys(parsed.node) : parsed.node),
    [parsed, sorted],
  );
  const output = useMemo(() => {
    if (!node) return "";
    switch (view) {
      case "formatted":
        return writeJson(node, indent);
      case "minified":
        return writeJson(node, null);
      case "yaml":
        return writeYaml(node);
      case "csv":
        return toCsv(node);
      case "tree":
        return "";
    }
  }, [node, view, indent]);
  const unsafe = useMemo(() => (parsed.node ? findUnsafeNumbers(parsed.node) : []), [parsed]);
  const repaired = useMemo(() => {
    if (format !== "json" || !parsed.problem || parsed.problem.offset === undefined) return null;
    try {
      return writeJson(parseJson(shown, { lenient: true }).node, "2");
    } catch {
      return null;
    }
  }, [format, parsed, shown]);

  const { problem } = parsed;
  const extension = view === "yaml" ? "yaml" : view === "csv" ? "csv" : "json";
  const result = () => (view === "tree" && node ? writeJson(node, indent) : output);

  const open = async (file: File) => {
    const lower = file.name.toLowerCase();
    const next: Format = /\.ya?ml$/.test(lower) ? "yaml" : /\.(csv|tsv)$/.test(lower) ? "csv" : "json";
    try {
      const content = await readTextFile(file, LIMIT_MB[next]);
      setText(content.replace(/\r\n?/g, "\n"));
      setFormat(next);
      setName(stripExtension(file.name));
      setFileProblem(null);
      if (next === "json" && view !== "tree") setView("formatted");
    } catch (error) {
      setFileProblem(error instanceof Error ? error.message : "That file couldn't be opened.");
    }
  };

  /** Swap the input in a way Ctrl+Z can take back. */
  const replaceInput = (next: string) => {
    if (area.current) replaceRange(area.current, 0, area.current.value.length, next);
  };

  const goToProblem = () => {
    const box = area.current;
    if (!box || problem?.offset === undefined || problem.line === undefined) return;
    box.focus();
    box.setSelectionRange(problem.offset, Math.min(text.length, problem.offset + 1));
    // Browsers don't scroll to a selection made by code. Lines are 20 pixels high.
    box.scrollTop = Math.max(0, (problem.line - 4) * 20);
    box.scrollLeft = Math.max(0, ((problem.column ?? 1) - 20) * 7);
  };

  const mark = problem?.offset === undefined ? null : excerpt(shown, problem.offset);

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented label="Input format" value={format} onValueChange={setFormat} options={FORMATS} />
          <OpenFileButton accept=".json,.geojson,.jsonc,.map,.yaml,.yml,.csv,.tsv,.txt" inputLabel="Open a JSON, YAML or CSV file" onFile={open} />
          {format === "csv" && (
            <>
              <Picker label="Separator" className="w-44" value={delimiter} options={DELIMITERS} onValueChange={setDelimiter} />
              <ToggleRow className="items-center" label="First row has names" checked={header} onCheckedChange={setHeader} />
              <ToggleRow className="items-center" label="Detect numbers" checked={typed} onCheckedChange={setTyped} />
            </>
          )}
          <ConfirmButton
            variant="ghost"
            className="ml-auto"
            disabled={!text}
            title="Clear the text?"
            description="The text and its result are removed from this page. Files on your device are not changed."
            confirmLabel="Clear text"
            onConfirm={() => {
              setText("");
              setName(null);
              setFileProblem(null);
            }}
          >
            <Eraser aria-hidden="true" />
            Clear
          </ConfirmButton>
        </WorkspaceBar>

        {fileProblem && (
          <div className="border-b border-border p-3">
            <Notice tone="error">{fileProblem}</Notice>
          </div>
        )}

        <div className="grid lg:grid-cols-2">
          <CodeArea
            label={`${format.toUpperCase()} input`}
            placeholder={`Paste ${format.toUpperCase()} here, or drop a file.`}
            value={text}
            onValueChange={setText}
            onFile={open}
            textareaRef={area}
            lineNumbers
            aria-invalid={problem !== null}
            boxClassName="h-72 lg:h-[38rem]"
          />

          <div className="flex min-w-0 flex-col border-t border-border lg:h-[38rem] lg:border-t-0 lg:border-l">
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
              <Segmented label="Result" value={view} onValueChange={setView} options={VIEWS} />
              {view === "formatted" && (
                <Picker label="Indentation" className="w-28" value={indent} options={INDENTS} onValueChange={setIndent} />
              )}
              <ToggleRow className="items-center" label="Sort names" checked={sorted} onCheckedChange={setSorted} />
            </div>

            {(parsed.warnings.length > 0 || unsafe.length > 0) && (
              <div className="space-y-2 border-b border-border p-3">
                {parsed.warnings.map((warning) => (
                  <Notice key={warning} tone="warning">
                    {warning}
                  </Notice>
                ))}
                {unsafe.length > 0 && (
                  <Notice tone="info">
                    <span className="break-all">{unsafe[0]}</span> has more digits than many programs keep. It is
                    unchanged here, but JavaScript and others would round it. Store it as text to be safe.
                  </Notice>
                )}
              </div>
            )}

            <div className="h-80 min-h-0 lg:h-auto lg:flex-1">
              {problem ? (
                <div className="space-y-3 p-3">
                  <Notice tone="error">
                    {problem.line !== undefined && (
                      <p className="font-medium" data-testid="error-place">
                        Line {problem.line.toLocaleString("en-US")}, column {problem.column?.toLocaleString("en-US")}
                      </p>
                    )}
                    <p>{problem.message}</p>
                    {mark && (
                      <pre className="mt-2 overflow-x-auto font-mono text-xs leading-4">
                        {mark.line}
                        {"\n"}
                        <span className="font-bold text-pink-600 dark:text-pink-400">{mark.pointer}</span>
                      </pre>
                    )}
                  </Notice>
                  {problem.offset !== undefined && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={goToProblem}>
                        <Crosshair aria-hidden="true" />
                        Go to it
                      </Button>
                      {repaired !== null && (
                        <Button type="button" onClick={() => replaceInput(repaired)}>
                          <Wrench aria-hidden="true" />
                          Repair
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ) : !node ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
                  The result shows here as you type.
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setFormat("json");
                      setText(SAMPLE);
                    }}
                  >
                    Try an example
                  </Button>
                </div>
              ) : view === "tree" ? (
                <JsonTree root={node} />
              ) : (
                <CodeArea
                  label="Result"
                  readOnly
                  value={output}
                  lineNumbers={view !== "minified"}
                  boxClassName="h-full"
                  className={view === "minified" ? "text-xs leading-5 break-all md:text-xs md:leading-5" : undefined}
                />
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border bg-muted/60 px-3 py-2.5">
              <CopyButton variant="default" text={result} disabled={!node} />
              <Button
                type="button"
                variant="outline"
                disabled={!node}
                onClick={() =>
                  downloadText(
                    result(),
                    `${name ?? "data"}.${extension}`,
                    { json: "application/json", yaml: "application/yaml", csv: "text/csv" }[extension],
                  )
                }
              >
                <Download aria-hidden="true" />
                Download .{extension}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={!node}
                onClick={() => {
                  const next = result().replace(/\r\n/g, "\n");
                  setFormat(extension);
                  replaceInput(next);
                }}
              >
                <ArrowLeft aria-hidden="true" />
                Use as input
              </Button>
            </div>
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
