"use client";

import { useDeferredValue, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Bold,
  Code,
  Download,
  FilePlus2,
  FileCode2,
  FileDown,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
  SquareCode,
  Strikethrough,
  Table as TableIcon,
} from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Notice, Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Segmented } from "@/components/ui/segmented";
import { downloadText, stripExtension } from "@/lib/download";
import { applyCommand, continueList, type Command, type Edit } from "@/lib/markdown-editor/edit";
import { MARKDOWN_CSS } from "@/lib/markdown-editor/html";
import { documentTitle, toFilename } from "@/lib/markdown-editor/render";
import { listWords } from "@/lib/word-counter/stats";
import { cn } from "@/lib/utils";
import { CodeArea } from "../../_text/code-area";
import { ConfirmDialog } from "../../_text/confirm-dialog";
import { OpenFileButton } from "../../_text/open-file-button";
import { readTextFile } from "../../_text/text-file";
import { replaceRange } from "../../_text/textarea-edit";
import { useDraft } from "../../_text/use-draft";
import { documentHtml, previewHtml, printDocument } from "./export-document";
import { useScrollSync } from "./use-scroll-sync";

type View = "write" | "split" | "preview";

const SAMPLE = `# Welcome

Write on the left and read on the right. Select some words and press **Bold**, or type the marks _yourself_.

## A few things to try

- [x] Open this page
- [ ] Change this text
- [ ] Export it as a PDF

| Mark | Result |
| --- | --- |
| \`**bold**\` | **bold** |
| \`[link](https://example.com)\` | [link](https://example.com) |

> Your draft is kept in this browser until you choose New.
`;

const TOOLS: { command: Command; label: string; icon: typeof Bold; keys?: string }[][] = [
  [
    { command: "h1", label: "Heading 1", icon: Heading1 },
    { command: "h2", label: "Heading 2", icon: Heading2 },
    { command: "h3", label: "Heading 3", icon: Heading3 },
  ],
  [
    { command: "bold", label: "Bold", icon: Bold, keys: "Ctrl/Cmd+B" },
    { command: "italic", label: "Italic", icon: Italic, keys: "Ctrl/Cmd+I" },
    { command: "strike", label: "Strikethrough", icon: Strikethrough },
    { command: "code", label: "Inline code", icon: Code },
  ],
  [
    { command: "bullets", label: "Bulleted list", icon: List },
    { command: "numbers", label: "Numbered list", icon: ListOrdered },
    { command: "tasks", label: "Task list", icon: ListTodo },
    { command: "quote", label: "Quote", icon: Quote },
  ],
  [
    { command: "link", label: "Link", icon: LinkIcon, keys: "Ctrl/Cmd+K" },
    { command: "image", label: "Image", icon: ImageIcon },
    { command: "table", label: "Table", icon: TableIcon },
    { command: "codeblock", label: "Code block", icon: SquareCode },
    { command: "rule", label: "Divider line", icon: Minus },
  ],
];

const SHORTCUTS: Record<string, Command> = { b: "bold", i: "italic", k: "link" };

const GUIDE: ToolGuideSection[] = [
  {
    title: "Format text",
    content:
      "Select words and press a toolbar button. Press it again to take the formatting off. List, heading and quote buttons work on whole lines.",
  },
  {
    title: "Keyboard",
    content:
      "Ctrl+B, Ctrl+I and Ctrl+K (Cmd on a Mac) make bold, italic and links while the editor has focus. Enter continues a list, and Enter on an empty item ends it. Ctrl+Z undoes toolbar changes too.",
  },
  {
    title: "Views",
    content: "Write shows only the editor, Both puts the panes side by side, and Preview shows the finished page.",
  },
  {
    title: "Export",
    content:
      "Markdown saves your text as it is. HTML is one file with its styles inside. PDF opens the print window, where you choose \"Save as PDF\".",
  },
  {
    title: "File names",
    content: "Exports are named after the first heading, or after the file you opened.",
  },
];

/** Maps the document styles to the site's theme. */
const PREVIEW_VARIABLES =
  "[--md-text:var(--foreground)] [--md-muted:var(--muted-foreground)] [--md-border:var(--border)] [--md-code:var(--muted)] [--md-link:var(--brand)]";

export function MarkdownEditor() {
  const { value: text, setValue: setText, saved } = useDraft("markdown-editor-draft", SAMPLE);
  const area = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(() =>
    window.matchMedia("(min-width: 768px)").matches ? "split" : "write",
  );
  const [openedName, setOpenedName] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<{ name: string; text: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { sync, lead } = useScrollSync(area, preview, view === "split");

  const shown = useDeferredValue(text);
  const html = useMemo(() => previewHtml(shown), [shown]);
  const wordCount = useMemo(() => listWords(shown).length, [shown]);
  const untouched = text === "" || text === SAMPLE;

  const title = () => openedName ?? documentTitle(text) ?? "Document";
  const filename = () => toFilename(title());

  const perform = (edit: Edit) => {
    if (area.current) replaceRange(area.current, edit.start, edit.end, edit.text, edit.select);
  };
  const command = (name: Command) => {
    const box = area.current;
    if (!box) return;
    perform(applyCommand(name, { value: box.value, start: box.selectionStart, end: box.selectionEnd }));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    lead("editor");
    if (event.nativeEvent.isComposing) return;
    const shortcut = SHORTCUTS[event.key.toLowerCase()];
    if (shortcut && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      command(shortcut);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const box = event.currentTarget;
      const edit = continueList({ value: box.value, start: box.selectionStart, end: box.selectionEnd });
      if (edit) {
        event.preventDefault();
        perform(edit);
      }
    }
  };

  const load = (file: { name: string; text: string }) => {
    setText(file.text);
    setOpenedName(stripExtension(file.name));
    setIncoming(null);
  };
  const open = async (file: File) => {
    try {
      const next = { name: file.name, text: (await readTextFile(file)).replace(/\r\n?/g, "\n") };
      setProblem(null);
      if (untouched) load(next);
      else setIncoming(next);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That file couldn't be opened.");
    }
  };

  const print = async () => {
    setProblem(null);
    try {
      await printDocument(title(), text);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The print window couldn't be opened.");
    }
  };

  return (
    <>
      <style>{MARKDOWN_CSS}</style>
      <Workspace>
        <WorkspaceBar>
          <ConfirmButton
            variant="outline"
            when={!untouched}
            title="Start a new document?"
            description="This empties the editor and removes the draft kept in this browser. Export it first if you want a copy."
            confirmLabel="Start new document"
            onConfirm={() => {
              setText("");
              setOpenedName(null);
              setProblem(null);
              if (view === "preview") setView("split");
            }}
          >
            <FilePlus2 aria-hidden="true" />
            New
          </ConfirmButton>
          <OpenFileButton accept=".md,.markdown,.mdown,.txt,text/markdown,text/plain" inputLabel="Open a Markdown file" onFile={open}>
            Open
          </OpenFileButton>
          <Segmented
            label="View"
            value={view}
            onValueChange={setView}
            options={[
              { value: "write", label: "Write" },
              { value: "split", label: "Both" },
              { value: "preview", label: "Preview" },
            ]}
          />
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <CopyButton text={text} label="Copy Markdown" disabled={!text} />
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button type="button" disabled={!text.trim()} />}>
                <Download aria-hidden="true" />
                Export
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-52">
                <DropdownMenuItem onClick={() => downloadText(text, `${filename()}.md`, "text/markdown")}>
                  <FileText aria-hidden="true" />
                  Markdown (.md)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => downloadText(documentHtml(title(), text), `${filename()}.html`, "text/html")}
                >
                  <FileCode2 aria-hidden="true" />
                  Web page (.html)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={print}>
                  <FileDown aria-hidden="true" />
                  PDF, through print
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </WorkspaceBar>

        {view !== "preview" && (
          <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-1.5">
            {TOOLS.map((group, i) => (
              <div key={i} className="flex">
                {group.map(({ command: name, label, icon: Icon, keys }) => (
                  <Button
                    key={name}
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    title={keys ? `${label} (${keys})` : label}
                    onClick={() => command(name)}
                  >
                    <Icon aria-hidden="true" />
                  </Button>
                ))}
              </div>
            ))}
          </div>
        )}

        {problem && (
          <div className="border-b border-border p-3">
            <Notice tone="error">{problem}</Notice>
          </div>
        )}

        <div className={cn("grid", view === "split" && "md:grid-cols-2")}>
          {view !== "preview" && (
            <CodeArea
              label="Markdown text"
              placeholder="Start writing, or drop a Markdown file here."
              value={text}
              onValueChange={setText}
              textareaRef={area}
              onFile={open}
              onKeyDown={onKeyDown}
              onPointerEnter={() => lead("editor")}
              onPointerDown={() => lead("editor")}
              onScroll={() => sync("editor")}
              spellCheck
              autoCapitalize="sentences"
              boxClassName={view === "split" ? "h-80 md:h-[36rem]" : "h-[30rem] md:h-[36rem]"}
              className="p-4 leading-relaxed sm:p-5"
            />
          )}
          {view !== "write" && (
            <div
              ref={preview}
              role="region"
              aria-label="Preview"
              tabIndex={0}
              onPointerEnter={() => lead("preview")}
              onPointerDown={() => lead("preview")}
              onFocus={() => lead("preview")}
              onScroll={() => sync("preview")}
              onClick={(event) => {
                // Links to headings scroll the preview, not the page.
                const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
                if (!link) return;
                event.preventDefault();
                const id = decodeURIComponent(link.getAttribute("href")?.slice(1) ?? "");
                const target = preview.current?.querySelector(`#${CSS.escape(`md-${id}`)}`);
                if (target && preview.current) {
                  preview.current.scrollTop +=
                    target.getBoundingClientRect().top - preview.current.getBoundingClientRect().top - 12;
                }
              }}
              className={cn(
                "relative overflow-y-auto p-4 outline-none contain-content focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset sm:p-5",
                view === "split"
                  ? "h-80 border-t border-border md:h-[36rem] md:border-t-0 md:border-l"
                  : "min-h-[30rem] sm:px-8 sm:py-7",
              )}
            >
              {html ? (
                <div
                  className={cn("md-body", PREVIEW_VARIABLES, view === "preview" && "mx-auto max-w-3xl")}
                  // Sanitized by DOMPurify in previewHtml.
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              ) : (
                <p className="text-sm text-muted-foreground">The preview shows here as you write.</p>
              )}
            </div>
          )}
        </div>

        <WorkspaceBar position="bottom" className="justify-between text-xs text-muted-foreground">
          <span>
            {saved
              ? "Draft kept in this browser"
              : "This browser won't store the draft. Export it before you leave."}
          </span>
          <span className="tabular-nums">
            {wordCount.toLocaleString("en-US")} {wordCount === 1 ? "word" : "words"}
          </span>
        </WorkspaceBar>
      </Workspace>

      <ConfirmDialog
        open={incoming !== null}
        title="Replace your document?"
        description={`Opening ${incoming?.name ?? "this file"} replaces what is in the editor. Export it first if you want a copy.`}
        confirmLabel="Open file"
        onConfirm={() => incoming && load(incoming)}
        onCancel={() => setIncoming(null)}
      />
      <ToolGuide sections={GUIDE} />
    </>
  );
}
