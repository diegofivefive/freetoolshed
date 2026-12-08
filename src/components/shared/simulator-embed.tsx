"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Maximize2, Minimize2, Play } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Safari before 16.4 has only the prefixed full screen API. */
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => void };
type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

interface SimulatorEmbedProps {
  /** Tool slug; the simulator is served from /embeds/<slug>.html. */
  slug: string;
  /** Accessible title for the iframe. */
  title: string;
  /** Short line shown in the toolbar. */
  note?: string;
  /**
   * For a large simulator: show a start screen and load nothing until the
   * visitor presses its button (or Full screen).
   */
  start?: {
    /** Button text, e.g. "Start the solar system". */
    label: string;
    /** Line under the button, e.g. the download size. */
    detail: string;
    /** Optional preview image from /public, shown behind the button. */
    image?: string;
  };
}

/**
 * Frame for a standalone HTML simulator built by scripts/build-sims.mjs from
 * src/app/tools/<slug>/_sim/. Adds a toolbar with full screen and new-tab
 * buttons. The frame fills the screen height below the site nav and toolbar.
 * On phones, a simulator whose layout is taller than that (it stacks its
 * panels) gets a frame as tall as its content, so the page scrolls instead of
 * the frame.
 *
 * Full screen uses the browser's full screen mode where it exists. iPhone
 * Safari has none for anything but video, so there the box instead covers the
 * whole page (fixed, above the site nav) with its toolbar kept as the way out.
 */
export function SimulatorEmbed({
  slug,
  title,
  note = "Runs entirely in your browser. Best on a desktop.",
  start,
}: SimulatorEmbedProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(!start);
  // Covering the page in place of the browser's full screen mode (iPhone).
  const [expanded, setExpanded] = useState(false);
  // In the browser's full screen mode (the frame or the whole box).
  const [nativeFull, setNativeFull] = useState(false);
  const src = `/embeds/${slug}.html`;
  const isFull = expanded || nativeFull;

  useEffect(() => {
    const doc = document as FullscreenDocument;
    const sync = () => {
      const el = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setNativeFull(!!el && !!boxRef.current?.contains(el));
    };
    doc.addEventListener("fullscreenchange", sync);
    doc.addEventListener("webkitfullscreenchange", sync);
    return () => {
      doc.removeEventListener("fullscreenchange", sync);
      doc.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  // While the box covers the page: stop the page behind it scrolling, and let
  // Escape close it as it would close real full screen.
  useEffect(() => {
    if (!expanded) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!started || !frame) return;
    const phone = window.matchMedia("(max-width: 767px)");
    let observer: ResizeObserver | null = null;

    // Height of the simulator's own content. Simulators that fill their frame
    // (fixed or 100%-high layouts) never measure taller than the frame, so they
    // keep the default height.
    const fit = () => {
      const doc = frame.contentDocument;
      if (!doc?.body) return;
      if (!phone.matches || expanded) {
        frame.style.height = "";
        frame.style.maxHeight = "";
        return;
      }
      const win = frame.contentWindow!;
      let bottom = 0;
      for (const el of Array.from(doc.body.children)) {
        if (win.getComputedStyle(el).position === "fixed") continue;
        bottom = Math.max(bottom, el.getBoundingClientRect().bottom + win.scrollY);
      }
      frame.style.height = "";
      frame.style.maxHeight = "";
      if (bottom > frame.clientHeight + 4) {
        frame.style.height = `${Math.ceil(bottom)}px`;
        frame.style.maxHeight = "none";
      }
    };

    const attach = () => {
      const doc = frame.contentDocument;
      const win = frame.contentWindow as (Window & typeof globalThis) | null;
      if (!doc?.body || !win) return;
      observer?.disconnect();
      observer = new win.ResizeObserver(fit);
      Array.from(doc.body.children).forEach((el) => observer!.observe(el));
      fit();
    };

    frame.addEventListener("load", attach);
    phone.addEventListener("change", fit);
    if (frame.contentDocument?.readyState === "complete") attach();
    return () => {
      frame.removeEventListener("load", attach);
      phone.removeEventListener("change", fit);
      observer?.disconnect();
    };
  }, [started, expanded]);

  const toggleFullscreen = () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    const doc = document as FullscreenDocument;
    if (nativeFull) {
      void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
      return;
    }
    // Before the simulator has started, full screen the box and start it there;
    // the iframe then fills the box. Once started, full screen the frame alone.
    const target = (started ? frameRef.current : boxRef.current) as FullscreenElement | null;
    setStarted(true);
    const request: ((this: Element) => Promise<void> | void) | undefined =
      target?.requestFullscreen ?? target?.webkitRequestFullscreen;
    const enabled = doc.fullscreenEnabled || doc.webkitFullscreenEnabled;
    if (!target || !request || !enabled) {
      setExpanded(true);
      return;
    }
    // Cover the page instead if the request is refused, or hasn't succeeded
    // after a second: the prefixed call returns nothing and can fail silently,
    // and a refused request can also be left unanswered.
    let entered = false;
    const fallBack = () => {
      if (!entered && !(doc.fullscreenElement ?? doc.webkitFullscreenElement)) setExpanded(true);
    };
    window.setTimeout(fallBack, 1000);
    try {
      const result = request.call(target);
      result?.then(() => {
        entered = true;
      }, fallBack);
    } catch {
      setExpanded(true);
    }
  };

  return (
    <div
      ref={boxRef}
      className={cn(
        "scroll-mt-16 overflow-hidden rounded-lg border border-border bg-black [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen>*:last-child]:h-auto [&:fullscreen>*:last-child]:min-h-0 [&:fullscreen>*:last-child]:flex-1 [&:fullscreen>*:last-child]:max-h-none",
        expanded &&
          "fixed inset-0 z-[100] flex flex-col rounded-none border-0 pb-[env(safe-area-inset-bottom)] [&>*:last-child]:h-auto [&>*:last-child]:min-h-0 [&>*:last-child]:flex-1 [&>*:last-child]:max-h-none",
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
        <p className="hidden text-sm text-muted-foreground sm:block">{note}</p>
        <div className="ml-auto flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={toggleFullscreen}>
            {isFull ? <Minimize2 /> : <Maximize2 />}
            {isFull ? "Exit full screen" : "Full screen"}
          </Button>
          <a
            href={src}
            target="_blank"
            rel="noopener"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink />
            Open in new tab
          </a>
        </div>
      </div>
      {started ? (
        <iframe
          ref={frameRef}
          src={src}
          title={title}
          allow="fullscreen"
          allowFullScreen
          className="block h-[calc(100dvh-7rem)] min-h-[520px] max-h-[1100px] w-full border-0"
        />
      ) : (
        <div className="relative flex h-[calc(100dvh-7rem)] min-h-[520px] max-h-[1100px] w-full items-center justify-center overflow-hidden">
          {start?.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={start.image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-60"
            />
          )}
          <div className="relative flex flex-col items-center gap-3 rounded-xl bg-black/60 px-8 py-6 text-center backdrop-blur-sm">
            <Button
              size="lg"
              className="h-11 px-5 text-base"
              onClick={() => {
                setStarted(true);
                boxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <Play />
              {start?.label}
            </Button>
            <p className="max-w-xs text-sm text-white/80">{start?.detail}</p>
          </div>
        </div>
      )}
    </div>
  );
}
