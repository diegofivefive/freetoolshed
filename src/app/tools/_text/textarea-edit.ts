/** The browser's undoable insert gets very slow past these sizes, enough to freeze the page. */
const MAX_NATIVE_LENGTH = 50_000;
const MAX_NATIVE_LINES = 1_000;

function isLarge(text: string): boolean {
  if (text.length > MAX_NATIVE_LENGTH) return true;
  let lines = 0;
  for (let at = text.indexOf("\n"); at !== -1; at = text.indexOf("\n", at + 1)) {
    if (++lines > MAX_NATIVE_LINES) return true;
  }
  return false;
}

/** The last large edit in each textarea, which the browser itself can't undo. */
const largeEdits = new WeakMap<HTMLTextAreaElement, { before: string; after: string }>();
const watched = new WeakSet<HTMLTextAreaElement>();

function setText(area: HTMLTextAreaElement, text: string, start: number, end: number): void {
  area.setRangeText(text, start, end, "end");
  area.dispatchEvent(new Event("input", { bubbles: true }));
}

function undoLargeEdit(area: HTMLTextAreaElement): boolean {
  const edit = largeEdits.get(area);
  if (!edit || edit.after !== area.value) return false;
  largeEdits.delete(area);
  setText(area, edit.before, 0, area.value.length);
  return true;
}

/**
 * Replace part of a textarea so that Ctrl+Z brings the old text back and
 * React's onChange fires.
 */
export function replaceRange(
  area: HTMLTextAreaElement,
  start: number,
  end: number,
  text: string,
  select?: [number, number],
): void {
  area.focus();
  area.setSelectionRange(start, end);
  const before = area.value;
  const done =
    !isLarge(before) &&
    !isLarge(text) &&
    (text === ""
      ? start === end || document.execCommand("delete")
      : document.execCommand("insertText", false, text));
  if (!done) {
    setText(area, text, start, end);
    largeEdits.set(area, { before, after: area.value });
    if (!watched.has(area)) {
      watched.add(area);
      area.addEventListener("keydown", (event) => {
        const undo = (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z";
        if (undo && undoLargeEdit(area)) event.preventDefault();
      });
    }
  }
  if (select) area.setSelectionRange(select[0], select[1]);
}

export function undoTextarea(area: HTMLTextAreaElement): void {
  area.focus();
  if (!undoLargeEdit(area)) document.execCommand("undo");
}
