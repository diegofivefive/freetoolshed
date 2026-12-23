"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { CaseSensitive, Download, Eraser, Pilcrow, Sparkles, Undo2 } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Stat, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadText } from "@/lib/download";
import { loremIpsum } from "@/lib/word-counter/lorem";
import {
  countForX,
  formatDuration,
  getKeywords,
  getStats,
  LIMITS,
  listWords,
  READING_WPM,
  SPEAKING_WPM,
  type LimitId,
} from "@/lib/word-counter/stats";
import { CASES, CLEANUPS } from "@/lib/word-counter/transform";
import { cn } from "@/lib/utils";
import { CodeArea } from "../../_text/code-area";
import { OpenFileButton } from "../../_text/open-file-button";
import { Picker } from "../../_text/picker";
import { readTextFile } from "../../_text/text-file";
import { replaceRange, undoTextarea } from "../../_text/textarea-edit";
import { ToggleRow } from "../../_text/toggle-row";
import { useDraft } from "../../_text/use-draft";

const DRAFT_KEY = "word-counter-draft";
const number = (value: number) => value.toLocaleString("en-US");

const GUIDE: ToolGuideSection[] = [
  {
    title: "Count part of a text",
    content: "Select some words in the box. The panel switches to the selection until you click elsewhere.",
  },
  {
    title: "Change case and clean up",
    content:
      "The Case and Clean up menus change your selection, or everything when nothing is selected. Undo, or Ctrl+Z (Cmd+Z on a Mac), brings the old text back.",
  },
  {
    title: "Join broken lines",
    content:
      "Text copied from a PDF or an email often has a line break at the end of every line. Join broken lines puts each paragraph back together and keeps the blank lines between paragraphs.",
  },
  {
    title: "Frequent words",
    content:
      "The list leaves out common words such as \"the\" and \"and\". Switch to two or three words to find phrases you repeat.",
  },
];

export function WordCounter() {
  const { value: text, setValue: setText, saved } = useDraft(DRAFT_KEY);
  const area = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState("");
  const [limitId, setLimitId] = useState<LimitId>("none");
  const [customMax, setCustomMax] = useState("500");
  const [customUnit, setCustomUnit] = useState<"words" | "characters">("words");
  const [phrase, setPhrase] = useState<"1" | "2" | "3">("1");
  const [skipCommon, setSkipCommon] = useState(true);
  const [changed, setChanged] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const shown = useDeferredValue(selection || text);
  const words = useMemo(() => listWords(shown), [shown]);
  const stats = useMemo(() => getStats(shown, words), [shown, words]);
  const keywords = useMemo(
    () => getKeywords(words, { size: Number(phrase), skipCommon }),
    [words, phrase, skipCommon],
  );

  const preset = LIMITS.find((limit) => limit.value === limitId) ?? LIMITS[0];
  const custom = limitId === "custom";
  const max = custom ? Math.max(0, Math.floor(Number(customMax)) || 0) : preset.max;
  const unit = custom ? customUnit : preset.unit;
  const forX = limitId === "x";
  const xLength = useMemo(() => (forX ? countForX(shown) : 0), [forX, shown]);
  const used = forX ? xLength : unit === "words" ? stats.words : stats.characters;
  const over = max > 0 && used > max;

  const apply = (change: (text: string) => string) => {
    const box = area.current;
    if (!box) return;
    const whole = box.selectionStart === box.selectionEnd;
    const start = whole ? 0 : box.selectionStart;
    const end = whole ? box.value.length : box.selectionEnd;
    const before = box.value.slice(start, end);
    const after = change(before);
    if (after === before) return;
    replaceRange(box, start, end, after, whole ? undefined : [start, start + after.length]);
    setChanged(true);
  };

  const insert = (added: string) => {
    const box = area.current;
    if (!box) return;
    replaceRange(box, box.selectionStart, box.selectionEnd, added);
    setChanged(true);
  };

  const open = async (file: File) => {
    try {
      const content = (await readTextFile(file)).replace(/\r\n?/g, "\n");
      setProblem(null);
      if (area.current) replaceRange(area.current, 0, area.current.value.length, content);
      setChanged(true);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That file couldn't be opened.");
    }
  };

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <OpenFileButton accept=".txt,.md,.csv,.log,.srt,text/*" inputLabel="Open a text file" onFile={open} />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button type="button" variant="outline" disabled={!text} />}>
              <CaseSensitive aria-hidden="true" />
              Case
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto min-w-48">
              {CASES.map((item) => (
                <DropdownMenuItem key={item.id} onClick={() => apply(item.apply)}>
                  {item.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button type="button" variant="outline" disabled={!text} />}>
              <Sparkles aria-hidden="true" />
              Clean up
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto min-w-56">
              {CLEANUPS.map((item) => (
                <DropdownMenuItem key={item.id} onClick={() => apply(item.apply)}>
                  <span>
                    {item.label}
                    {"hint" in item && <span className="block text-xs text-muted-foreground">{item.hint}</span>}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button type="button" variant="outline" />}>
              <Pilcrow aria-hidden="true" />
              Lorem ipsum
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto min-w-48">
              {[1, 3, 5, 10].map((count) => (
                <DropdownMenuItem key={count} onClick={() => insert(loremIpsum(count))}>
                  Insert {count} {count === 1 ? "paragraph" : "paragraphs"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant="ghost"
            disabled={!changed}
            onClick={() => area.current && undoTextarea(area.current)}
          >
            <Undo2 aria-hidden="true" />
            Undo
          </Button>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <CopyButton text={text} disabled={!text} />
            <Button
              type="button"
              variant="outline"
              disabled={!text}
              onClick={() => downloadText(text, "text.txt")}
            >
              <Download aria-hidden="true" />
              Save
            </Button>
            <ConfirmButton
              variant="ghost"
              disabled={!text}
              title="Erase this text?"
              description="This empties the box and removes the draft kept in this browser. It can't be undone."
              confirmLabel="Erase text"
              onConfirm={() => {
                setText("");
                setSelection("");
                setChanged(false);
                setProblem(null);
              }}
            >
              <Eraser aria-hidden="true" />
              Erase
            </ConfirmButton>
          </div>
        </WorkspaceBar>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="flex min-w-0 flex-col">
            {problem && (
              <div className="p-3">
                <Notice tone="error">{problem}</Notice>
              </div>
            )}
            <CodeArea
              label="Your text"
              placeholder="Type or paste your text here, or drop a text file."
              value={text}
              onValueChange={(next) => {
                setText(next);
                setSelection("");
              }}
              onSelect={(event) => {
                const box = event.currentTarget;
                setSelection(box.value.slice(box.selectionStart, box.selectionEnd));
              }}
              onFile={open}
              textareaRef={area}
              spellCheck
              boxClassName="h-80 lg:h-auto lg:min-h-[34rem] lg:flex-1"
              className="p-4 font-sans text-base leading-relaxed md:text-base sm:p-5"
            />
            <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground sm:px-5">
              {saved
                ? "Your draft is kept in this browser until you erase it. It isn't uploaded."
                : "This browser won't store the draft. Copy or save it before you leave."}
            </p>
          </div>

          <div className="space-y-6 border-t border-border p-4 sm:p-5 lg:border-t-0 lg:border-l">
            <div>
              <p className="mb-3 text-sm font-medium" aria-live="polite">
                {selection ? "Selected text" : "Whole text"}
              </p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-4" data-testid="stats">
                <Stat label="Words" value={number(stats.words)} emphasis />
                <Stat label="Characters" value={number(stats.characters)} emphasis />
                <Stat label="Without spaces" value={number(stats.charactersNoSpaces)} />
                <Stat label="Sentences" value={number(stats.sentences)} />
                <Stat label="Paragraphs" value={number(stats.paragraphs)} />
                <Stat label="Lines" value={number(stats.lines)} />
                <Stat label="Reading time" value={formatDuration(stats.words, READING_WPM)} />
                <Stat label="Speaking time" value={formatDuration(stats.words, SPEAKING_WPM)} />
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <Field label="Limit" htmlFor="wc-limit">
                <Picker id="wc-limit" label="Limit" value={limitId} options={LIMITS} onValueChange={setLimitId} />
              </Field>
              {custom && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    aria-label="Your limit"
                    value={customMax}
                    onChange={(event) => setCustomMax(event.target.value)}
                  />
                  <Segmented
                    label="Limit counts"
                    value={customUnit}
                    onValueChange={setCustomUnit}
                    options={[
                      { value: "words", label: "Words" },
                      { value: "characters", label: "Characters" },
                    ]}
                    className="shrink-0 flex-nowrap"
                  />
                </div>
              )}
              {max > 0 && (
                <div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                    <div
                      className={cn("h-full rounded-full", over ? "bg-pink-500" : used > max * 0.9 ? "bg-amber-500" : "bg-brand")}
                      style={{ width: `${Math.min(100, (used / max) * 100)}%` }}
                    />
                  </div>
                  <p
                    role="status"
                    className={cn("mt-1.5 text-sm tabular-nums", over ? "text-pink-600 dark:text-pink-400" : "text-muted-foreground")}
                  >
                    {number(used)} of {number(max)}, {number(Math.abs(max - used))} {over ? "over" : "left"}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-sans text-sm font-medium">Frequent words</h2>
                <Segmented
                  label="Words in a phrase"
                  value={phrase}
                  onValueChange={setPhrase}
                  options={[
                    { value: "1", label: "1", title: "Single words" },
                    { value: "2", label: "2", title: "Two-word phrases" },
                    { value: "3", label: "3", title: "Three-word phrases" },
                  ]}
                />
              </div>
              {keywords.length > 0 ? (
                <ol className="space-y-1 text-sm" data-testid="keywords">
                  {keywords.map((keyword) => (
                    <li key={keyword.text} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">{keyword.text}</span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        {number(keyword.count)} ({(keyword.share * 100).toFixed(1)}%)
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {words.length === 0
                    ? "Your most used words will show here."
                    : phrase === "1"
                      ? "Only common words so far."
                      : "No phrase appears twice."}
                </p>
              )}
              <ToggleRow label="Leave out common words" checked={skipCommon} onCheckedChange={setSkipCommon} />
            </div>
          </div>
        </div>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
