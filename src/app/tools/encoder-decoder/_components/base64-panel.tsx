"use client";

import { useMemo, useState } from "react";
import { Download, X } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { FileUpload } from "@/components/shared/file-upload";
import { Notice } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import {
  base64ToText,
  bytesToBase64,
  NotTextError,
  sniffType,
  textToBase64,
} from "@/lib/encoder-decoder/codecs";
import { downloadBlob, downloadText, formatBytes, stripExtension } from "@/lib/download";
import { ToggleRow } from "../../_text/toggle-row";
import { convert, TwoWay, type TwoWayState } from "./two-way";

interface EncodedFile {
  name: string;
  size: number;
  type: string;
  bytes: Uint8Array;
}

/** Showing millions of characters makes the page slow; copy and save use all of them. */
const SHOWN = 2000;

export function Base64Panel({ state, onChange }: { state: TwoWayState; onChange: (state: TwoWayState) => void }) {
  const [urlSafe, setUrlSafe] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [asDataUrl, setAsDataUrl] = useState(false);
  const [file, setFile] = useState<EncodedFile | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const converted = useMemo(
    () =>
      convert(() =>
        state.side === "plain" ? textToBase64(state.text, { urlSafe, wrap }) : base64ToText(state.text),
      ),
    [state, urlSafe, wrap],
  );
  const binary = converted.error instanceof NotTextError ? converted.error.bytes : null;
  const kind = useMemo(() => (binary ? sniffType(state.text, binary) : null), [binary, state.text]);

  const encoded = useMemo(() => {
    if (!file) return "";
    // A data: URL always uses the ordinary alphabet on one line.
    return asDataUrl
      ? `data:${file.type || "application/octet-stream"};base64,${bytesToBase64(file.bytes, { urlSafe: false, wrap: false })}`
      : bytesToBase64(file.bytes, { urlSafe, wrap });
  }, [file, asDataUrl, urlSafe, wrap]);

  return (
    <>
      <TwoWay
        state={state}
        onChange={onChange}
        converted={converted}
        codedLabel="Base64"
        placeholder="Paste Base64 to decode."
        options={
          <>
            <ToggleRow className="items-center" label="URL-safe" checked={urlSafe} onCheckedChange={setUrlSafe} />
            <ToggleRow className="items-center" label="Break lines at 76" checked={wrap} onCheckedChange={setWrap} />
          </>
        }
        problemAction={
          binary &&
          kind && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => downloadBlob(new Blob([binary], { type: kind.mime }), `decoded.${kind.extension}`)}
            >
              <Download aria-hidden="true" />
              Save .{kind.extension} ({formatBytes(binary.length)})
            </Button>
          )
        }
      />
      <div className="space-y-3 border-t border-border p-4">
        <h2 className="font-sans text-sm font-medium">Encode a file</h2>
        {file ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 text-sm break-words">
                {file.name} <span className="text-muted-foreground">({formatBytes(file.size)})</span>
              </p>
              <ToggleRow className="items-center" label="As a data URL" checked={asDataUrl} onCheckedChange={setAsDataUrl} />
              <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setFile(null)}>
                <X aria-hidden="true" />
                Remove
              </Button>
            </div>
            <pre
              data-testid="file-base64"
              className="max-h-32 overflow-y-auto rounded-lg bg-muted/60 p-3 font-mono text-xs break-all whitespace-pre-wrap"
            >
              {encoded.slice(0, SHOWN)}
              {encoded.length > SHOWN && "…"}
            </pre>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton variant="default" text={encoded} label="Copy Base64" />
              <Button
                type="button"
                variant="outline"
                onClick={() => downloadText(encoded, `${stripExtension(file.name)}-base64.txt`)}
              >
                <Download aria-hidden="true" />
                Save as text
              </Button>
              <span className="text-xs text-muted-foreground">
                {encoded.length.toLocaleString("en-US")} characters
                {encoded.length > SHOWN && ". Only the start is shown."}
              </span>
            </div>
          </div>
        ) : (
          <FileUpload
            compact
            maxSizeMB={25}
            title="Drop any file here, or click to choose"
            onFiles={async ([chosen]) => {
              try {
                const bytes = new Uint8Array(await chosen.arrayBuffer());
                setFile({ name: chosen.name, size: chosen.size, type: chosen.type, bytes });
                setProblem(null);
              } catch {
                setProblem(`${chosen.name} couldn't be read. Check that it still exists and try again.`);
              }
            }}
          />
        )}
        {problem && <Notice tone="error">{problem}</Notice>}
      </div>
    </>
  );
}
