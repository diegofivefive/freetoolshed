"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

/** Find where `at` falls in `from` and return the matching place in `to`. */
function interpolate(at: number, from: number[], to: number[]): number {
  let i = 0;
  while (i < from.length - 2 && from[i + 1] <= at) i++;
  const span = from[i + 1] - from[i];
  const share = span > 0 ? Math.min(1, Math.max(0, (at - from[i]) / span)) : 0;
  return to[i] + share * (to[i + 1] - to[i]);
}

/**
 * Keeps a textarea and its preview at the same block. The preview carries the
 * source offset of each block; a hidden copy of the textarea shows how far down
 * each of those offsets is, including wrapped lines.
 */
export function useScrollSync(
  area: RefObject<HTMLTextAreaElement | null>,
  preview: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const driver = useRef<"editor" | "preview">("editor");
  const mirror = useRef<HTMLDivElement | null>(null);
  const measured = useRef<{ text: string; width: number; key: string; tops: number[] } | null>(null);

  useEffect(
    () => () => {
      mirror.current?.remove();
      mirror.current = null;
    },
    [],
  );

  const positions = useCallback((): { editor: number[]; preview: number[] } | null => {
    const box = area.current;
    const pane = preview.current;
    if (!box || !pane) return null;
    const markers = Array.from(pane.querySelectorAll<HTMLElement>("[data-offset]"));
    if (markers.length === 0) return null;
    const offsets = markers.map((marker) => Number(marker.dataset.offset));
    const key = offsets.join();

    let cache = measured.current;
    if (!cache || cache.text !== box.value || cache.width !== box.clientWidth || cache.key !== key) {
      const copy = (mirror.current ??= document.body.appendChild(document.createElement("div")));
      const style = getComputedStyle(box);
      copy.setAttribute("aria-hidden", "true");
      copy.style.cssText = `position:absolute;top:0;left:-99999px;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;box-sizing:border-box;width:${box.clientWidth}px;padding:${style.padding};font:${style.font};letter-spacing:${style.letterSpacing};tab-size:${style.tabSize}`;
      const spans = offsets.map((offset, i) => {
        const span = document.createElement("span");
        span.textContent = box.value.slice(offset, offsets[i + 1]) || " ";
        return span;
      });
      copy.replaceChildren(box.value.slice(0, offsets[0]), ...spans);
      cache = { text: box.value, width: box.clientWidth, key, tops: spans.map((span) => span.offsetTop) };
      copy.replaceChildren();
      measured.current = cache;
    }

    const paneTop = pane.getBoundingClientRect().top - pane.scrollTop;
    const previewTops = markers.map(
      (marker) => (marker.nextElementSibling ?? marker).getBoundingClientRect().top - paneTop,
    );
    return {
      editor: [0, ...cache.tops, box.scrollHeight],
      preview: [0, ...previewTops, pane.scrollHeight],
    };
  }, [area, preview]);

  const sync = useCallback(
    (source: "editor" | "preview") => {
      if (!enabled || driver.current !== source) return;
      const box = area.current;
      const pane = preview.current;
      if (!box || !pane) return;
      const [from, to] = source === "editor" ? [box, pane] : [pane, box];
      // At either end both panes should be at that end.
      if (from.scrollTop <= 1) {
        to.scrollTop = 0;
      } else if (from.scrollTop + from.clientHeight >= from.scrollHeight - 2) {
        to.scrollTop = to.scrollHeight;
      } else {
        const tops = positions();
        if (!tops) return;
        to.scrollTop =
          source === "editor"
            ? interpolate(from.scrollTop, tops.editor, tops.preview)
            : interpolate(from.scrollTop, tops.preview, tops.editor);
      }
    },
    [area, preview, enabled, positions],
  );

  /** Say which pane the visitor is using, so the other one's scrolling isn't sent back. */
  const lead = useCallback((source: "editor" | "preview") => {
    driver.current = source;
  }, []);

  return { sync, lead };
}
