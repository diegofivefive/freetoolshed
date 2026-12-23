"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Download, Eraser, X } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { CopyButton } from "@/components/shared/copy-button";
import { FileUpload } from "@/components/shared/file-upload";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, ProgressBar, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadText, formatBytes } from "@/lib/download";
import { base64ToBytes, hexToBytes } from "@/lib/encoder-decoder/codecs";
import { checkDigest, formatDigest, parseChecksum, type HashFormat } from "@/lib/hash-generator/format";
import { createHasher, createHmac, HASH_NAMES, type HashName } from "@/lib/hash-generator/hashes";
import { cn } from "@/lib/utils";
import { CodeArea } from "../../_text/code-area";
import { Picker } from "../../_text/picker";
import { ToggleRow } from "../../_text/toggle-row";
import { useHashes, type HashJob, type HashStatus } from "./use-hashes";

type Mode = "text" | "files";
type KeyFormat = "text" | "hex" | "base64";

interface FileJob extends HashJob {
  source: File;
}

const FORMATS: { value: HashFormat; label: string }[] = [
  { value: "hex", label: "Hex, lowercase" },
  { value: "HEX", label: "Hex, uppercase" },
  { value: "base64", label: "Base64" },
];

const KEY_FORMATS: { value: KeyFormat; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "hex", label: "Hex" },
  { value: "base64", label: "Base64" },
];

const GUIDE: ToolGuideSection[] = [
  {
    title: "Check a download",
    content:
      "Switch to Files, add the file and paste the checksum from the publisher's page. The matching hash is marked in green. If nothing matches, download the file again.",
  },
  {
    title: "Choose hashes",
    content: "All five are on at first. For very large files, leave on only the one you need.",
  },
  {
    title: "Save a checksum list",
    content:
      "With files loaded, Save checksums writes one line per file. In the same folder, run \"sha256sum -c checksums-sha256.txt\", or \"shasum -a 256 -c\" on a Mac, to check them later.",
  },
  {
    title: "HMAC",
    content:
      "Turn on HMAC and enter the secret key in the form you were given. Webhook secrets are often plain text, even when they look like hex.",
  },
];

let nextId = 0;

function Digest({
  name,
  bytes,
  format,
  matched,
}: {
  name: string;
  bytes: Uint8Array | undefined;
  format: HashFormat;
  matched: boolean;
}) {
  const text = bytes ? formatDigest(bytes, format) : "";
  return (
    <div className={cn("flex items-start gap-3 py-1.5 pr-1.5 pl-3", matched && "bg-emerald-500/10")}>
      <dt className="w-20 shrink-0 pt-1 text-sm font-medium">{name}</dt>
      <dd className="min-w-0 flex-1 pt-1 font-mono text-xs leading-5 break-all" data-hash={name}>
        {text}
      </dd>
      <CopyButton iconOnly variant="ghost" size="icon-sm" label={`Copy ${name}`} text={text} disabled={!text} />
    </div>
  );
}

export function HashGenerator() {
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<FileJob[]>([]);
  const [enabled, setEnabled] = useState<HashName[]>(HASH_NAMES);
  const [format, setFormat] = useState<HashFormat>("hex");
  const [expected, setExpected] = useState("");
  const [useKey, setUseKey] = useState(false);
  const [keyText, setKeyText] = useState("");
  const [keyFormat, setKeyFormat] = useState<KeyFormat>("text");

  const key = useMemo((): { bytes: Uint8Array | null; error?: string } => {
    if (!useKey) return { bytes: null };
    if (!keyText) return { bytes: null, error: "Enter the secret key." };
    try {
      const bytes =
        keyFormat === "text"
          ? new TextEncoder().encode(keyText)
          : keyFormat === "hex"
            ? hexToBytes(keyText)
            : base64ToBytes(keyText);
      return { bytes };
    } catch (error) {
      return { bytes: null, error: error instanceof Error ? error.message : "This key can't be read." };
    }
  }, [useKey, keyText, keyFormat]);

  const shownText = useDeferredValue(text);
  // Text is short enough to hash here, which avoids a flicker on every key press.
  const textStatus = useMemo((): HashStatus => {
    const bytes = new TextEncoder().encode(shownText);
    const digests = Object.fromEntries(
      enabled.map((name) => [
        name,
        (key.bytes ? createHmac(name, key.bytes) : createHasher(name)).update(bytes).digest(),
      ]),
    );
    return { state: "done", digests };
  }, [shownText, enabled, key]);
  const noFiles = useMemo<FileJob[]>(() => [], []);
  const jobs = key.error || mode === "text" ? noFiles : files;
  const statusOf = useHashes(jobs, enabled, key.bytes);

  const checksum = parseChecksum(expected);
  const wrongFormat = expected.trim() !== "" && !checksum;
  const notComputed = checksum !== null && !enabled.includes(checksum.name);
  const label = (name: HashName) => (useKey ? `HMAC ${name}` : name);

  const verdict = (status: HashStatus) => {
    if (!checksum || status.state !== "done") return null;
    const result = checkDigest(status.digests, expected);
    return result.state === "unknown" ? null : result;
  };
  const verdictNotice = (status: HashStatus, what: string) => {
    const result = verdict(status);
    if (!result) return null;
    return result.state === "match" ? (
      <Notice tone="success">
        Match. The {label(result.name)} of {what} is the one you expected.
      </Notice>
    ) : (
      <Notice tone="error">
        No match. The {label(result.name)} of {what} is different from the one you expected.
        {mode === "files" && " Download the file again and check that the checksum is for this version."}
      </Notice>
    );
  };

  const digests = (status: HashStatus) => {
    const result = verdict(status);
    return (
      <dl className="divide-y divide-border rounded-lg border border-border">
        {HASH_NAMES.filter((name) => enabled.includes(name)).map((name) => (
          <Digest
            key={name}
            name={name}
            bytes={status.state === "done" ? status.digests[name] : undefined}
            format={format}
            matched={result?.state === "match" && result.name === name}
          />
        ))}
      </dl>
    );
  };

  const listName = enabled.includes("SHA-256") ? "SHA-256" : enabled[0];
  const allDone = files.length > 0 && files.every((file) => statusOf(file.id).state === "done");
  const saveList = () => {
    const lines = files.map((file) => {
      const status = statusOf(file.id);
      const bytes = status.state === "done" ? status.digests[listName] : undefined;
      return bytes ? `${formatDigest(bytes, "hex")}  ${file.source.name}\n` : "";
    });
    downloadText(lines.join(""), `checksums-${listName.toLowerCase().replace("-", "")}.txt`);
  };

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented
            label="What to hash"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "text", label: "Text" },
              { value: "files", label: "Files" },
            ]}
          />
          <div className="ml-auto flex flex-wrap gap-2">
            {mode === "files" && files.length > 0 && !useKey && (
              <Button type="button" variant="outline" disabled={!allDone || !listName} onClick={saveList}>
                <Download aria-hidden="true" />
                Save checksums
              </Button>
            )}
            <ConfirmButton
              variant="ghost"
              disabled={mode === "text" ? !text : files.length === 0}
              title={mode === "text" ? "Clear the text?" : "Remove all files?"}
              description={
                mode === "text"
                  ? "The text is removed from this page."
                  : "The files are taken off this list. Nothing on your device is deleted."
              }
              confirmLabel={mode === "text" ? "Clear text" : "Remove files"}
              onConfirm={() => (mode === "text" ? setText("") : setFiles([]))}
            >
              <Eraser aria-hidden="true" />
              Clear
            </ConfirmButton>
          </div>
        </WorkspaceBar>

        <WorkspaceSplit
          aside={
            <>
              <Field
                label="Expected checksum"
                htmlFor="hash-expected"
                hint={checksum ? `Recognized as ${checksum.name}.` : "Paste one to compare it with the result."}
              >
                <Input
                  id="hash-expected"
                  className="font-mono"
                  spellCheck={false}
                  autoComplete="off"
                  aria-invalid={wrongFormat}
                  value={expected}
                  onChange={(event) => setExpected(event.target.value)}
                />
              </Field>
              {wrongFormat && (
                <Notice tone="error">
                  This isn&apos;t an MD5, SHA-1, SHA-256, SHA-384 or SHA-512 checksum. Check that you copied all of it.
                </Notice>
              )}
              {notComputed && checksum && (
                <Notice
                  tone="warning"
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEnabled(HASH_NAMES.filter((name) => name === checksum.name || enabled.includes(name)))}
                    >
                      Turn on
                    </Button>
                  }
                >
                  {checksum.name} is off.
                </Notice>
              )}

              <fieldset className="space-y-3 border-t border-border pt-5">
                <legend className="sr-only">Hashes</legend>
                {HASH_NAMES.map((name) => (
                  <ToggleRow
                    key={name}
                    label={name}
                    hint={name === "MD5" || name === "SHA-1" ? "Not for security" : undefined}
                    checked={enabled.includes(name)}
                    onCheckedChange={(on) =>
                      setEnabled(HASH_NAMES.filter((other) => (other === name ? on : enabled.includes(other))))
                    }
                  />
                ))}
              </fieldset>

              <Field label="Show as" htmlFor="hash-format">
                <Picker id="hash-format" label="Show as" value={format} options={FORMATS} onValueChange={setFormat} />
              </Field>

              <div className="space-y-3 border-t border-border pt-5">
                <ToggleRow
                  label="HMAC"
                  hint="Mix in a secret key."
                  checked={useKey}
                  onCheckedChange={setUseKey}
                />
                {useKey && (
                  <>
                    <Field label="Secret key" htmlFor="hash-key">
                      <Input
                        id="hash-key"
                        className="font-mono"
                        spellCheck={false}
                        autoComplete="off"
                        value={keyText}
                        onChange={(event) => setKeyText(event.target.value)}
                      />
                    </Field>
                    <Segmented label="Key format" className="flex" value={keyFormat} onValueChange={setKeyFormat} options={KEY_FORMATS} />
                  </>
                )}
              </div>
            </>
          }
        >
          <div className="space-y-4">
            {mode === "text" ? (
              <div className="rounded-lg border border-input">
                <CodeArea
                  label="Text to hash"
                  placeholder="Type or paste text. The hashes update as you type."
                  value={text}
                  onValueChange={setText}
                  boxClassName="h-40 rounded-lg"
                />
              </div>
            ) : (
              <FileUpload
                multiple
                compact={files.length > 0}
                maxSizeMB={1024 * 1024}
                title={files.length > 0 ? "Add more files" : "Drop files here, or click to choose"}
                hint="Any type and size. They stay on your device."
                onFiles={(added) =>
                  setFiles([...files, ...added.map((source) => ({ id: `file-${nextId++}`, source }))])
                }
              />
            )}

            {enabled.length === 0 && <Notice tone="error">Turn on at least one hash.</Notice>}
            {key.error && <Notice tone={keyText ? "error" : "info"}>{key.error}</Notice>}

            {enabled.length > 0 && !key.error && mode === "text" && (
              <div className="space-y-3">
                {verdictNotice(textStatus, "this text")}
                {digests(textStatus)}
                {text === "" && (
                  <p className="text-xs text-muted-foreground">
                    These are the hashes of an empty text. They are well known and always the same.
                  </p>
                )}
              </div>
            )}

            {enabled.length > 0 &&
              !key.error &&
              mode === "files" &&
              files.map((file) => {
                const status = statusOf(file.id);
                return (
                  <section key={file.id} aria-label={file.source.name} className="space-y-3 border-t border-border pt-4">
                    <div className="flex items-start gap-2">
                      <h2 className="min-w-0 flex-1 font-sans text-sm font-semibold break-words">
                        {file.source.name}{" "}
                        <span className="font-normal text-muted-foreground">{formatBytes(file.source.size)}</span>
                      </h2>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${file.source.name}`}
                        onClick={() => setFiles(files.filter((other) => other.id !== file.id))}
                      >
                        <X />
                      </Button>
                    </div>
                    {status.state === "working" && <ProgressBar label="Reading the file" value={status.progress} />}
                    {status.state === "waiting" && <p className="text-sm text-muted-foreground">Waiting its turn</p>}
                    {status.state === "failed" && <Notice tone="error">{status.message}</Notice>}
                    {status.state === "done" && (
                      <>
                        {verdictNotice(status, "this file")}
                        {digests(status)}
                      </>
                    )}
                  </section>
                );
              })}
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
