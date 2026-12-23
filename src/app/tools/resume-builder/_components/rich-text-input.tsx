"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Bold, Check, Italic, Link, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cleanRichText, richToPlain, safeLink } from "@/lib/resume/rich-text";
import { cn } from "@/lib/utils";

interface RichTextInputProps {
  id: string;
  /** Read out by screen readers. */
  label: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** Enter starts a new line. Otherwise it calls onEnter. */
  multiline?: boolean;
  onEnter?: () => void;
  /** Backspace in an empty field. */
  onEmptyBackspace?: () => void;
}

const run = (command: string, value?: string) => {
  // Without this some browsers write styles instead of <b> and <i>.
  document.execCommand("styleWithCSS", false, "false");
  document.execCommand(command, false, value);
};

const selectedLink = (): HTMLAnchorElement | null => {
  const node = window.getSelection()?.anchorNode;
  return (node instanceof Element ? node : node?.parentElement)?.closest("a") ?? null;
};

/** Text with bold, italic and links. */
export function RichTextInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  onEnter,
  onEmptyBackspace,
}: RichTextInputProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | null>(null);
  const range = useRef<Range | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [urlInvalid, setUrlInvalid] = useState(false);

  // Write into the page only when the text changed somewhere else, so the cursor stays put.
  useEffect(() => {
    if (!editorRef.current || emitted.current === value) return;
    editorRef.current.innerHTML = cleanRichText(value);
    emitted.current = value;
  }, [value]);

  const emit = () => {
    if (!editorRef.current) return;
    let html = cleanRichText(editorRef.current.innerHTML);
    if (!multiline) html = html.replace(/<br>/g, " ");
    emitted.current = html;
    onChange(html);
  };
  const format = (command: "bold" | "italic") => {
    editorRef.current?.focus();
    run(command);
    emit();
  };

  const openLink = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !editorRef.current?.contains(selection.anchorNode)) return;
    const anchor = selectedLink();
    if (anchor) selection.selectAllChildren(anchor);
    range.current = selection.getRangeAt(0).cloneRange();
    setUrlInvalid(false);
    setUrl(anchor?.getAttribute("href") ?? "");
  };
  const closeLink = (apply?: () => void) => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    setUrl(null);
    if (!editor || !selection || !range.current) return;
    editor.focus();
    selection.removeAllRanges();
    selection.addRange(range.current);
    if (!apply) return;
    apply();
    emit();
  };
  const applyLink = () => {
    const link = safeLink(url ?? "");
    if (!link) {
      setUrlInvalid(true);
      return;
    }
    closeLink(() => {
      // With nothing selected the address itself becomes the text.
      if (window.getSelection()?.isCollapsed) run("insertText", (url ?? "").trim());
      else run("createLink", link);
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !multiline) {
      event.preventDefault();
      onEnter?.();
    } else if (event.key === "Backspace" && onEmptyBackspace && !richToPlain(value)) {
      event.preventDefault();
      onEmptyBackspace();
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openLink();
    }
  };

  return (
    <div
      className="group/rich relative min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setUrl(null);
      }}
    >
      <div
        // Keep the text selected while a button is pressed.
        onMouseDown={(event) => {
          if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
        }}
        className={cn(
          "absolute right-0 bottom-full z-10 mb-1 hidden items-center gap-0.5 rounded-lg border border-border bg-popover p-0.5 shadow-md group-focus-within/rich:flex",
          url !== null && "w-full max-w-sm",
        )}
      >
        {url === null ? (
          <>
            <Button type="button" tabIndex={-1} variant="ghost" size="icon-sm" aria-label="Bold" title="Bold (Ctrl or ⌘ B)" onClick={() => format("bold")}>
              <Bold />
            </Button>
            <Button type="button" tabIndex={-1} variant="ghost" size="icon-sm" aria-label="Italic" title="Italic (Ctrl or ⌘ I)" onClick={() => format("italic")}>
              <Italic />
            </Button>
            <Button type="button" tabIndex={-1} variant="ghost" size="icon-sm" aria-label="Link" title="Link (Ctrl or ⌘ K)" onClick={openLink}>
              <Link />
            </Button>
          </>
        ) : (
          <>
            <Input
              autoFocus
              aria-label="Web or email address"
              aria-invalid={urlInvalid || undefined}
              title={urlInvalid ? "Enter a web or email address, such as example.com" : undefined}
              placeholder="example.com/portfolio"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setUrlInvalid(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyLink();
                } else if (event.key === "Escape") {
                  event.stopPropagation();
                  closeLink();
                }
              }}
              className="h-7 min-w-0 flex-1"
            />
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Apply link" title="Apply" onClick={applyLink}>
              <Check />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove link" title="Remove link" onClick={() => closeLink(() => run("unlink"))}>
              <Unlink />
            </Button>
          </>
        )}
      </div>
      <div
        id={id}
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={label}
        aria-multiline={multiline}
        data-placeholder={placeholder}
        data-empty={richToPlain(value) === "" || undefined}
        onInput={emit}
        onKeyDown={onKeyDown}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain").trim();
          run("insertText", multiline ? text : text.replace(/\s+/g, " "));
        }}
        className={cn(
          "min-h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm leading-5 break-words outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30",
          "data-empty:before:pointer-events-none data-empty:before:float-left data-empty:before:h-0 data-empty:before:text-muted-foreground data-empty:before:content-[attr(data-placeholder)]",
          "[&_a]:text-brand [&_a]:underline",
          multiline && "min-h-20",
        )}
      />
    </div>
  );
}
