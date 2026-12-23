"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import {
  ClipboardPaste,
  Copy,
  Crop,
  FolderOpen,
  Maximize2,
  Mic,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  Scissors,
  SkipBack,
  Square,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { MicMeter } from "@/app/tools/screen-recorder/_components/mic-meter";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide } from "@/components/shared/tool-guide";
import { Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { clipDuration, fromAudioBuffer, resampleClip, silenceRegion, sliceClip, spliceClip } from "@/lib/audio/clip";
import { IMPORT_ACCEPT, MAX_FILE_MB } from "@/lib/audio/constants";
import { docReducer } from "@/lib/audio/document";
import { applyEffect, type Effect } from "@/lib/audio/effects";
import { Player, playRange } from "@/lib/audio/player";
import { loadPrefs, savePrefs } from "@/lib/audio/storage";
import type { AudioPrefs, Clip, Region } from "@/lib/audio/types";
import { clampView, followView, formatTime, viewRegion, zoomView, type View } from "@/lib/audio/view";
import { GUIDE_SECTIONS, SHORTCUTS } from "./content";
import { EffectsPanel } from "./effects-panel";
import { ExportPanel } from "./export-panel";
import { TimeField } from "./time-field";
import { useMicRecorder } from "./use-mic-recorder";
import { Waveform } from "./waveform";

export function AudioEditor() {
  const [doc, dispatch] = useReducer(docReducer, null);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [player] = useState(() => new Player());
  const [view, setView] = useState<View>({ start: 0, span: 1 });
  const [playing, setPlaying] = useState<"no" | "track" | "preview">("no");
  const [playhead, setPlayhead] = useState(0);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = useState(100);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<Clip | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const openCount = useRef(0);
  const [docKey, setDocKey] = useState(0);

  const duration = doc ? clipDuration(doc.clip) : 0;
  const selection = doc?.selection ?? null;
  const position = playing === "track" ? playhead : (doc?.cursor ?? 0);

  useEffect(() => () => player.dispose(), [player]);

  useEffect(() => {
    if (!doc?.dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [doc?.dirty]);

  // Move the playhead while the track plays, and keep it in view.
  useEffect(() => {
    if (playing !== "track") return;
    let frame = 0;
    const tick = () => {
      const at = player.position();
      if (at !== null) {
        setPlayhead(at);
        setView((now) => followView(now, at, duration));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, player, duration]);

  /* ---------- playback ---------- */

  const playFrom = (from: number, region: Region, looped = loop) => {
    if (!doc) return;
    setPlayhead(from);
    setPlaying("track");
    player.play(doc.clip, region, from, looped, () => {
      setPlaying("no");
      dispatch({ type: "cursor", time: region.start });
    });
  };

  const halt = (keepPosition = true) => {
    const at = player.position();
    if (playing === "track" && keepPosition && at !== null) dispatch({ type: "cursor", time: at });
    player.stop();
    setPlaying("no");
  };

  const togglePlay = () => {
    if (!doc) return;
    if (playing === "track") {
      halt();
      return;
    }
    const range = playRange(doc.clip, selection, doc.cursor);
    playFrom(range.from, range.region);
  };

  const seek = (time: number) => {
    dispatch({ type: "cursor", time });
    if (playing === "track") playFrom(time, { start: 0, end: duration });
  };

  const goToStart = () => {
    halt(false);
    dispatch({ type: "cursor", time: 0 });
    setView((now) => clampView({ ...now, start: 0 }, duration));
  };

  const toggleLoop = () => {
    setLoop(!loop);
    if (playing === "track") {
      const at = player.position() ?? 0;
      const region = selection ?? { start: 0, end: duration };
      playFrom(at >= region.start && at < region.end ? at : region.start, region, !loop);
    }
  };

  /* ---------- opening and adding ---------- */

  const decode = async (file: Blob): Promise<Clip> =>
    fromAudioBuffer(await player.getContext().decodeAudioData(await file.arrayBuffer()));

  const open = async (file: Blob, name: string) => {
    halt(false);
    setError(null);
    setBusy(`Opening ${name}`);
    const turn = ++openCount.current;
    try {
      const clip = await decode(file);
      if (turn !== openCount.current) return;
      dispatch({ type: "open", name, clip });
      setDocKey(turn);
      setView({ start: 0, span: clipDuration(clip) });
    } catch {
      setError(
        `${name} couldn't be opened. The browser can read MP3, WAV, M4A, OGG, FLAC and WebM; if it's another kind, convert it first, or check that the file plays elsewhere.`,
      );
    } finally {
      setBusy(null);
    }
  };

  const commit = (clip: Clip, label: string, nextSelection: Region | null, cursor: number) => {
    halt(false);
    dispatch({ type: "edit", clip, label, selection: nextSelection, cursor });
    const next = clipDuration(clip);
    // Stay zoomed in where possible, but show everything if everything was showing.
    setView((now) => (now.span >= duration * 0.999 ? { start: 0, span: next } : clampView(now, next)));
  };

  const append = async (file: Blob, name: string) => {
    if (!doc) return;
    setError(null);
    setBusy(`Adding ${name}`);
    try {
      const added = await resampleClip(await decode(file), doc.clip.sampleRate);
      const region = { start: duration, end: duration + clipDuration(added) };
      commit(spliceClip(doc.clip, { start: duration, end: duration }, added), `Add ${name}`, region, duration);
    } catch {
      setError(`${name} couldn't be added. Check that the file plays elsewhere, or convert it to MP3 or WAV first.`);
    } finally {
      setBusy(null);
    }
  };

  const mic = useMicRecorder((blob) => {
    if (doc) void append(blob, "recording");
    else void open(blob, "Recording");
  });

  const startMic = async () => {
    halt();
    setError(null);
    try {
      await mic.start();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The microphone couldn't be opened.");
    }
  };

  /* ---------- editing ---------- */

  const locked = busy !== null || mic.recording !== null;

  const keepSelection = () => {
    if (doc && selection) {
      commit(sliceClip(doc.clip, selection), "Trim", null, 0);
      setView({ start: 0, span: selection.end - selection.start });
    }
  };
  const cannotRemove = () => {
    if (!selection || selection.end - selection.start < duration - 0.001) return false;
    setError("That would remove the whole track. Select a smaller part, or open another file.");
    return true;
  };
  const remove = (label = "Delete") => {
    if (doc && selection && !cannotRemove()) commit(spliceClip(doc.clip, selection, null), label, null, selection.start);
  };
  const silence = () => {
    if (doc && selection) commit(silenceRegion(doc.clip, selection), "Silence", selection, selection.start);
  };
  const copy = () => {
    if (doc && selection) setClipboard(sliceClip(doc.clip, selection));
  };
  const cut = () => {
    if (!selection || cannotRemove()) return;
    copy();
    remove("Cut");
  };
  const paste = async () => {
    if (!doc || !clipboard) return;
    const at = selection ?? { start: position, end: position };
    const added = await resampleClip(clipboard, doc.clip.sampleRate);
    commit(spliceClip(doc.clip, at, added), "Paste", { start: at.start, end: at.start + clipDuration(added) }, at.start);
  };
  const step = (type: "undo" | "redo") => {
    if (!doc || (type === "undo" ? doc.undo : doc.redo).length === 0) return;
    halt(false);
    dispatch({ type });
    const entry = (type === "undo" ? doc.undo : doc.redo).at(-1);
    if (entry) setView({ start: 0, span: clipDuration(entry.clip) });
  };

  const withEffect = async (effect: Effect, deliver: (clip: Clip, region: Region) => void) => {
    if (!doc) return;
    halt(false);
    setError(null);
    setBusy("Working on the effect");
    // Let the progress bar appear before the heavy work starts.
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const result = await applyEffect(doc.clip, selection, effect);
      deliver(result.clip, result.region);
    } catch {
      setError("The effect couldn't be applied, probably because the track is too long for this browser's memory. Select a shorter part and try again.");
    } finally {
      setBusy(null);
    }
  };
  const preview = (effect: Effect) =>
    void withEffect(effect, (clip, region) => {
      setPlaying("preview");
      player.play(clip, region, region.start, false, () => setPlaying("no"));
    });
  const apply = (effect: Effect, label: string) =>
    void withEffect(effect, (clip, region) => commit(clip, label, selection ? region : null, region.start));

  const zoom = (factor: number) => {
    const visible = position >= view.start && position <= view.start + view.span;
    const anchor = selection ? (selection.start + selection.end) / 2 : visible ? position : view.start + view.span / 2;
    setView(zoomView(view, factor, anchor, duration));
  };
  const select = (next: Region | null) => {
    if (playing === "track") halt();
    dispatch({ type: "select", selection: next });
    if (next) dispatch({ type: "cursor", time: next.start });
  };

  /* ---------- keyboard ---------- */

  const keysRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    keysRef.current = (event) => {
      if (!doc || locked) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable], [role=dialog], [role=listbox]")) return;
      const command = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      // Space and Enter belong to a focused button.
      if (!command && (key === " " || key === "enter") && target?.closest("button, a, summary, [role=switch]")) return;
      if (command && key === "c" && window.getSelection()?.toString()) return;

      const actions: Record<string, () => void> = command
        ? {
            z: () => step(event.shiftKey ? "redo" : "undo"),
            y: () => step("redo"),
            x: cut,
            c: copy,
            v: () => void paste(),
            a: () => select({ start: 0, end: duration }),
          }
        : {
            " ": togglePlay,
            t: keepSelection,
            delete: () => remove(),
            backspace: () => remove(),
            s: silence,
            l: toggleLoop,
            "+": () => zoom(1.5),
            "=": () => zoom(1.5),
            "-": () => zoom(1 / 1.5),
            "0": () => setView({ start: 0, span: duration }),
            home: goToStart,
            escape: () => select(null),
            arrowleft: () => seek(position - (event.shiftKey ? 1 : 0.1)),
            arrowright: () => seek(position + (event.shiftKey ? 1 : 0.1)),
          };
      if (event.altKey || !Object.hasOwn(actions, key)) return;
      event.preventDefault();
      actions[key]();
    };
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keysRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updatePrefs = (next: AudioPrefs) => {
    setPrefs(next);
    savePrefs(next);
  };

  const micPanel = mic.recording && (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-pink-500/40 bg-pink-500/10 p-3">
      <span className="font-heading text-xl font-semibold tabular-nums" role="timer">
        {formatTime(mic.seconds, 1)}
      </span>
      <div className="min-w-32 flex-1">
        <MicMeter stream={mic.recording.stream} />
      </div>
      <Button variant="outline" onClick={mic.cancel}>
        Discard
      </Button>
      <Button onClick={mic.stop}>
        <Square className="fill-current" /> Finish recording
      </Button>
    </div>
  );
  const messages = (error || busy || mic.recording) && (
    <div className="space-y-3">
      {error && <Notice tone="error">{error}</Notice>}
      {busy && <ProgressBar label={busy} />}
      {micPanel}
    </div>
  );

  if (!doc) {
    return (
      <>
        <Workspace className="space-y-4 p-4 sm:p-5">
          {messages}
          <FileUpload
            accept={IMPORT_ACCEPT}
            maxSizeMB={MAX_FILE_MB}
            title="Drop an audio file here, or click to choose"
            hint={`MP3, WAV, M4A, OGG, FLAC or WebM, up to ${MAX_FILE_MB} MB`}
            onFiles={([file]) => void open(file, file.name)}
          />
          {!mic.recording && (
            <div className="text-center">
              <Button variant="outline" disabled={locked} onClick={() => void startMic()}>
                <Mic /> Record from the microphone
              </Button>
            </div>
          )}
        </Workspace>
        <ToolGuide sections={GUIDE_SECTIONS} />
      </>
    );
  }

  const undoLabel = doc.undo.at(-1)?.label;
  const redoLabel = doc.redo.at(-1)?.label;
  const need = "Drag over the waveform first";

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <p className="mr-auto min-w-0 truncate text-sm font-medium" title={doc.name}>
            {doc.name}
            <span className="ml-2 font-normal text-muted-foreground">
              {doc.clip.channels.length === 1 ? "Mono" : "Stereo"}, {doc.clip.sampleRate / 1000} kHz
            </span>
          </p>
          <Button
            variant="outline"
            size="icon"
            aria-label={undoLabel ? `Undo ${undoLabel}` : "Undo"}
            title={undoLabel ? `Undo: ${undoLabel}` : "Undo"}
            disabled={!undoLabel || locked}
            onClick={() => step("undo")}
          >
            <Undo2 />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={redoLabel ? `Redo ${redoLabel}` : "Redo"}
            title={redoLabel ? `Redo: ${redoLabel}` : "Redo"}
            disabled={!redoLabel || locked}
            onClick={() => step("redo")}
          >
            <Redo2 />
          </Button>
          <Button variant="outline" disabled={locked} onClick={() => addInputRef.current?.click()} title="Join another file to the end">
            <Plus /> Add audio
          </Button>
          <input
            ref={addInputRef}
            type="file"
            accept={IMPORT_ACCEPT}
            aria-label="Audio file to add"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void append(file, file.name);
            }}
          />
          <Button variant="outline" disabled={locked} onClick={() => void startMic()} title="Record and join to the end">
            <Mic /> Record
          </Button>
          <ConfirmButton
            variant="ghost"
            disabled={locked}
            when={doc.dirty}
            title="Close this track?"
            description="Changes you haven't downloaded will be lost."
            confirmLabel="Close track"
            onConfirm={() => {
              halt(false);
              setError(null);
              dispatch({ type: "close" });
            }}
          >
            <FolderOpen /> Open another
          </ConfirmButton>
        </WorkspaceBar>
        <WorkspaceSplit
          aside={
            <>
              <ExportPanel
                key={docKey}
                clip={doc.clip}
                selection={selection}
                name={doc.name}
                prefs={prefs}
                onPrefs={updatePrefs}
                onSaved={() => dispatch({ type: "saved" })}
              />
              <details className="border-t border-border pt-4 text-sm" open>
                <summary className="cursor-pointer font-medium marker:text-brand">Keyboard shortcuts</summary>
                <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-muted-foreground">
                  {SHORTCUTS.map(([keys, action]) => (
                    <div key={keys} className="contents">
                      <dt>{action}</dt>
                      <dd>
                        <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-xs text-foreground">{keys}</kbd>
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            </>
          }
        >
          <div className="space-y-4">
            {messages}
            <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Edit">
              <Button variant={selection ? "default" : "outline"} disabled={!selection || locked} title={selection ? "Keep only the selection (T)" : need} onClick={keepSelection}>
                <Crop /> Trim to selection
              </Button>
              <Button variant="outline" disabled={!selection || locked} title={selection ? "Delete the selection (Delete)" : need} onClick={() => remove()}>
                <Trash2 /> Delete
              </Button>
              <Button variant="outline" disabled={!selection || locked} title={selection ? "Silence the selection (S)" : need} onClick={silence}>
                <VolumeX /> Silence
              </Button>
              <Button variant="ghost" size="icon" aria-label="Cut" title="Cut" disabled={!selection || locked} onClick={cut}>
                <Scissors />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Copy" title="Copy" disabled={!selection || locked} onClick={copy}>
                <Copy />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Paste" title="Paste at the playhead" disabled={!clipboard || locked} onClick={() => void paste()}>
                <ClipboardPaste />
              </Button>
              <span className="ml-auto flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Zoom out" title="Zoom out (-)" onClick={() => zoom(1 / 1.5)}>
                  <ZoomOut />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Zoom in" title="Zoom in (+)" onClick={() => zoom(1.5)}>
                  <ZoomIn />
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setView(selection && view.span >= duration * 0.999 ? viewRegion(selection, duration) : { start: 0, span: duration })}
                  title="Show everything (0)"
                >
                  <Maximize2 /> {selection && view.span >= duration * 0.999 ? "Zoom to selection" : "Fit"}
                </Button>
              </span>
            </div>

            <Waveform
              clip={doc.clip}
              view={view}
              selection={selection}
              playhead={position}
              onView={setView}
              onSelect={select}
              onSeek={seek}
            />

            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Go to start" title="Go to start (Home)" onClick={goToStart}>
                  <SkipBack />
                </Button>
                <Button size="lg" variant="secondary" className="min-w-24" onClick={togglePlay} disabled={locked}>
                  {playing === "track" ? <Pause /> : <Play />}
                  {playing === "track" ? "Pause" : "Play"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Loop"
                  title="Loop (L)"
                  aria-pressed={loop}
                  onClick={toggleLoop}
                  className={loop ? "bg-brand/12 text-brand" : ""}
                >
                  <Repeat />
                </Button>
              </div>
              <span className="text-sm tabular-nums" data-testid="time">
                {formatTime(position)} <span className="text-muted-foreground">of {formatTime(duration)}</span>
              </span>
              <span className="flex w-32 items-center gap-2" title="Listening volume. Doesn't change the file.">
                <Volume2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <Slider
                  aria-label="Listening volume"
                  min={0}
                  max={100}
                  value={volume}
                  onValueChange={(value) => {
                    setVolume(value);
                    player.setVolume((value / 100) ** 2);
                  }}
                />
              </span>
              <span className="flex flex-wrap items-center gap-3 sm:ml-auto">
                {selection ? (
                  <>
                    <TimeField
                      label="From"
                      value={selection.start}
                      onChange={(start) => select({ start: Math.min(start, selection.end - 0.01), end: selection.end })}
                    />
                    <TimeField
                      label="to"
                      value={selection.end}
                      onChange={(end) => select({ start: selection.start, end: Math.max(end, selection.start + 0.01) })}
                    />
                    <span className="text-sm text-muted-foreground tabular-nums">{formatTime(selection.end - selection.start)} long</span>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">Drag over the waveform to select a part.</span>
                )}
              </span>
            </div>

            <EffectsPanel
              target={selection ? "the selection" : "the whole track"}
              busy={locked}
              previewing={playing === "preview"}
              onPreview={preview}
              onStopPreview={() => {
                if (playing === "preview") halt(false);
              }}
              onApply={apply}
            />
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE_SECTIONS} />
    </>
  );
}
