"use client";

import { useMemo, useRef, useState, type ClipboardEvent } from "react";
import { Eraser } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { explainRegex } from "@/lib/regex-tester/explain";
import { CHEAT_SHEET, EXAMPLES, FLAGS, REPLACEMENT_CODES } from "@/lib/regex-tester/reference";
import {
  MAX_MATCHES,
  parseLiteral,
  regexError,
  toLiteral,
  type MatchResult,
  type RegexInput,
  type RegexOutput,
} from "@/lib/regex-tester/run";
import { cn } from "@/lib/utils";
import { Picker } from "../../_text/picker";
import { ToggleRow } from "../../_text/toggle-row";
import { useWorkerTask } from "../../_text/use-worker-task";
import { HighlightedText } from "./highlighted-text";

const START = EXAMPLES[2];
const TIMEOUT = 2000;
const MAX_TEXT = 1_000_000;
const LIST_PAGE = 100;
const NO_MATCHES: MatchResult[] = [];

const GUIDE: ToolGuideSection[] = [
  {
    title: "Pattern and flags",
    content:
      "Type the pattern without the slashes around it. Pasting a whole literal such as /ab+c/gi fills in the flags too. Hover over a flag to see what it does.",
  },
  {
    title: "Read the matches",
    content:
      "Every match is marked in the text and listed with its position and groups. Click one in the list to find it in the text. Matches without any text show as a thin line.",
  },
  {
    title: "Replace",
    content:
      "Turn on Replace to see the whole text after the change. $1 stands for the first group, $<name> for a named one and $& for the entire match.",
  },
  {
    title: "Build a pattern",
    content:
      "Click anything in the cheat sheet to put it in the pattern at the cursor. The Explanation tab describes the result piece by piece.",
  },
];

type Panel = "matches" | "explain" | "cheat";

const createWorker = () => new Worker(new URL("./regex.worker.ts", import.meta.url), { type: "module" });

/** Make spaces and line breaks visible in short values. */
function Shown({ text }: { text: string }) {
  if (text === "") return <span className="text-muted-foreground italic">empty</span>;
  const cut = text.length > 200 ? `${text.slice(0, 200)}…` : text;
  return cut.split(/(\n|\t)/).map((part, i) =>
    part === "\n" || part === "\t" ? (
      <span key={i} className="text-muted-foreground">
        {part === "\n" ? "↵" : "⇥"}
      </span>
    ) : (
      part
    ),
  );
}

export function RegexTester() {
  const [pattern, setPattern] = useState(START.pattern);
  const [flags, setFlags] = useState(START.flags);
  const [text, setText] = useState(START.text);
  const [replacing, setReplacing] = useState(false);
  const [replacement, setReplacement] = useState(START.replacement ?? "");
  const [example, setExample] = useState<string>(START.id);
  const [panel, setPanel] = useState<Panel>("matches");
  const [picked, setPicked] = useState<{ output: RegexOutput; index: number } | null>(null);
  const [listed, setListed] = useState(LIST_PAGE);
  const patternInput = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const error = useMemo(() => regexError(pattern, flags), [pattern, flags]);
  const tooLong = text.length > MAX_TEXT;
  const active = pattern !== "" && error === null && !tooLong;
  const input = useMemo<RegexInput | null>(
    () => (active ? { pattern, flags, text, replacement: replacing ? replacement : null } : null),
    [active, pattern, flags, text, replacing, replacement],
  );
  const { status, result } = useWorkerTask<RegexInput, RegexOutput>(createWorker, input, {
    timeout: TIMEOUT,
    delay: 40,
  });
  const matches = result?.matches ?? NO_MATCHES;
  const current = picked && picked.output === result ? picked.index : null;
  const explanation = useMemo(() => (pattern && error === null ? explainRegex(pattern, flags) : []), [pattern, flags, error]);

  const edited = EXAMPLES.every((item) => item.text !== text) && text !== "";

  const toggleFlag = (flag: string) => {
    const kept = flags.includes(flag)
      ? flags.replace(flag, "")
      : // u and v can't be used together.
        (flag === "u" ? flags.replace("v", "") : flag === "v" ? flags.replace("u", "") : flags) + flag;
    setFlags([...kept].sort().join(""));
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const literal = parseLiteral(event.clipboardData.getData("text"));
    const box = event.currentTarget;
    const replacesAll = box.selectionStart === 0 && box.selectionEnd === box.value.length;
    if (!literal || !replacesAll) return;
    event.preventDefault();
    setPattern(literal.pattern);
    setFlags(literal.flags.replace("d", ""));
  };

  const insert = (token: string) => {
    const box = patternInput.current;
    if (!box) return;
    const at = box.selectionStart ?? pattern.length;
    const end = box.selectionEnd ?? at;
    setPattern(pattern.slice(0, at) + token + pattern.slice(end));
    if (/\\p\{/.test(token) && !/[uv]/.test(flags)) setFlags([...`${flags}u`].sort().join(""));
    setTimeout(() => {
      box.focus();
      box.setSelectionRange(at + token.length, at + token.length);
    }, 0);
  };

  const pick = (index: number) => {
    if (!result) return;
    setPicked({ output: result, index });
    setTimeout(() => {
      const box = area.current;
      const mark = box?.parentElement?.querySelector<HTMLElement>(`[data-match="${index}"]`);
      if (box && mark) box.scrollTop = mark.offsetTop - box.clientHeight / 3;
    }, 0);
  };

  const loadExample = (id: string) => {
    const next = EXAMPLES.find((item) => item.id === id);
    if (!next) return;
    setExample(id);
    setPattern(next.pattern);
    setFlags(next.flags);
    setReplacing(next.replacement !== undefined);
    setReplacement(next.replacement ?? "");
    // Leave the visitor's own text alone.
    if (!edited) setText(next.text);
  };

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <label htmlFor="re-example" className="text-sm text-muted-foreground">
            Example
          </label>
          <Picker
            id="re-example"
            label="Load an example"
            className="w-56"
            value={example}
            options={EXAMPLES.map((item) => ({ value: item.id, label: item.name }))}
            onValueChange={loadExample}
          />
          <div className="ml-auto flex gap-2">
            <CopyButton
              label="Copy as JavaScript"
              disabled={error !== null || !pattern}
              text={() => toLiteral(pattern, flags)}
            />
            <ConfirmButton
              variant="ghost"
              disabled={!text && !pattern}
              when={edited}
              title="Clear everything?"
              description="The pattern, the replacement and your test text are removed."
              confirmLabel="Clear everything"
              onConfirm={() => {
                setPattern("");
                setReplacement("");
                setText("");
              }}
            >
              <Eraser aria-hidden="true" />
              Clear
            </ConfirmButton>
          </div>
        </WorkspaceBar>

        <div className="space-y-4 border-b border-border p-4">
          <Field label="Pattern" htmlFor="re-pattern">
            <div className="flex items-center gap-2 font-mono">
              <span aria-hidden="true" className="text-lg text-muted-foreground">
                /
              </span>
              <Input
                id="re-pattern"
                ref={patternInput}
                className="h-10 text-base md:text-base"
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                aria-invalid={error !== null}
                value={pattern}
                onPaste={onPaste}
                onChange={(event) => setPattern(event.target.value)}
              />
              <span aria-label={`Flags: ${flags || "none"}`} className="min-w-10 text-lg text-muted-foreground">
                /{flags}
              </span>
            </div>
          </Field>
          <div role="group" aria-label="Flags" className="flex flex-wrap gap-1.5">
            {FLAGS.map(({ flag, name, hint }) => (
              <button
                key={flag}
                type="button"
                title={hint}
                aria-pressed={flags.includes(flag)}
                onClick={() => toggleFlag(flag)}
                className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border px-2.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-brand aria-pressed:bg-brand/10 aria-pressed:text-foreground"
              >
                <code className="font-semibold text-brand">{flag}</code>
                {name}
              </button>
            ))}
          </div>
          {error && (
            <Notice tone="error">
              <span data-testid="regex-error">{error}</span> Fix the pattern to see matches.
            </Notice>
          )}
          {tooLong && (
            <Notice tone="error">The test text is longer than 1 million characters. Test with a shorter part of it.</Notice>
          )}
          {status === "timeout" && (
            <Notice tone="error">
              This pattern was stopped after {TIMEOUT / 1000} seconds. It probably repeats something that already
              repeats, as in (a+)+. Make the inner part more specific, or remove one of the repeats.
            </Notice>
          )}
          {status === "failed" && <Notice tone="error">Matching failed. Reload the page and try again.</Notice>}
        </div>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
          <div className="min-w-0">
            <div className="flex min-h-11 items-center justify-between gap-3 border-b border-border px-3 py-1.5">
              <h2 className="font-sans text-sm font-medium">Test text</h2>
              <p role="status" data-testid="match-count" className="text-sm text-muted-foreground tabular-nums">
                {!active || status === "timeout"
                  ? ""
                  : result
                    ? `${result.more ? "More than " : ""}${matches.length.toLocaleString("en-US")} ${matches.length === 1 ? "match" : "matches"}`
                    : "Searching"}
              </p>
            </div>
            <HighlightedText
              value={text}
              onValueChange={setText}
              matches={active && !tooLong ? matches : NO_MATCHES}
              current={current}
              textareaRef={area}
            />
            <div className="space-y-3 border-t border-border p-4">
              <ToggleRow className="justify-start" label="Replace" checked={replacing} onCheckedChange={setReplacing} />
              {replacing && (
                <>
                  <Input
                    aria-label="Replace with"
                    placeholder="Leave empty to delete the matches"
                    className="font-mono"
                    spellCheck={false}
                    autoComplete="off"
                    value={replacement}
                    onChange={(event) => setReplacement(event.target.value)}
                  />
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {REPLACEMENT_CODES.map(({ token, meaning }) => (
                      <span key={token}>
                        <code className="text-foreground">{token}</code> {meaning.toLowerCase()}
                      </span>
                    ))}
                  </p>
                  {active && result?.replaced != null && (
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium">Result</h3>
                        <CopyButton size="sm" variant="ghost" text={result.replaced} />
                      </div>
                      <pre
                        data-testid="replaced"
                        className="mt-1 max-h-56 overflow-y-auto rounded-lg bg-muted/60 p-3 font-mono text-sm leading-6 break-words whitespace-pre-wrap"
                      >
                        {result.replaced.slice(0, 50_000)}
                        {result.replaced.length > 50_000 && "…"}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="min-w-0 border-t border-border lg:border-t-0 lg:border-l">
            <div className="flex min-h-11 items-center border-b border-border px-3 py-1.5">
              <Segmented
                label="Details"
                value={panel}
                onValueChange={setPanel}
                options={[
                  { value: "matches", label: "Matches" },
                  { value: "explain", label: "Explanation" },
                  { value: "cheat", label: "Cheat sheet" },
                ]}
              />
            </div>
            <div className="max-h-[34rem] overflow-y-auto">
              {panel === "matches" &&
                (active && matches.length > 0 ? (
                  <>
                    <ol data-testid="matches" className="divide-y divide-border">
                      {matches.slice(0, listed).map((match, i) => (
                        <li key={i}>
                          <button
                            type="button"
                            onClick={() => pick(i)}
                            aria-current={i === current || undefined}
                            className={cn(
                              "w-full px-4 py-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
                              i === current && "bg-marigold/15",
                            )}
                          >
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="min-w-0 font-mono text-sm font-medium break-all">
                                <Shown text={match.value} />
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                {match.start} to {match.end}
                              </span>
                            </span>
                            {match.groups.length > 0 && (
                              <span className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">
                                {match.groups.map((group) => (
                                  <span key={group.name} className="contents">
                                    <span className="text-brand">
                                      {/^\d+$/.test(group.name) ? `Group ${group.name}` : group.name}
                                    </span>
                                    <span className="font-mono break-all">
                                      {group.value === null ? (
                                        <span className="font-sans text-muted-foreground italic">not used</span>
                                      ) : (
                                        <Shown text={group.value} />
                                      )}
                                    </span>
                                  </span>
                                ))}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ol>
                    {matches.length > listed && (
                      <div className="p-3 text-center">
                        <Button type="button" variant="outline" size="sm" onClick={() => setListed(listed + LIST_PAGE * 5)}>
                          Show more
                        </Button>
                      </div>
                    )}
                    {result?.more && (
                      <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
                        Only the first {MAX_MATCHES.toLocaleString("en-US")} matches are listed and marked.
                      </p>
                    )}
                  </>
                ) : (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {pattern === ""
                      ? "Enter a pattern to see its matches."
                      : active && status === "done"
                        ? "Nothing in the text matches."
                        : "No matches to show."}
                  </p>
                ))}

              {panel === "explain" &&
                (explanation.length > 0 ? (
                  <ol data-testid="explanation" className="divide-y divide-border">
                    {explanation.map((item, i) => (
                      <li
                        key={i}
                        className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2 pr-4 text-sm"
                        style={{ paddingLeft: `${1 + Math.min(item.depth, 8) * 0.9}rem` }}
                      >
                        <code className="max-w-full rounded bg-muted px-1.5 py-0.5 font-mono font-medium break-all whitespace-pre-wrap">
                          {item.token}
                        </code>
                        <span className="min-w-40 flex-1 text-muted-foreground">{item.text}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {pattern ? "Fix the pattern to see it explained." : "Enter a pattern to see it explained."}
                  </p>
                ))}

              {panel === "cheat" && (
                <div className="space-y-5 p-4">
                  {CHEAT_SHEET.map((section) => (
                    <section key={section.title}>
                      <h3 className="text-sm font-semibold">{section.title}</h3>
                      <ul className="mt-1.5">
                        {section.items.map(({ token, meaning }) => (
                          <li key={token}>
                            <button
                              type="button"
                              title="Put this in the pattern"
                              onClick={() => insert(token)}
                              className="grid w-full grid-cols-[7.5rem_minmax(0,1fr)] gap-3 rounded-md px-1.5 py-1 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              <code className="font-mono font-medium text-brand">{token}</code>
                              <span className="text-muted-foreground">{meaning}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
