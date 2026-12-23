"use client";

import { useMemo } from "react";
import { CopyButton } from "@/components/shared/copy-button";
import { Notice } from "@/components/shared/workspace";
import { decodeJwt, type Jwt } from "@/lib/encoder-decoder/jwt";
import { relativeTime } from "@/lib/encoder-decoder/timestamp";
import { CodeArea } from "../../_text/code-area";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "long" });

function formatTime(time: number): string {
  return Math.abs(time) <= 8.64e15 ? dateFormat.format(time) : "a date out of range";
}

function status(jwt: Jwt, now: number): { tone: "warning" | "info"; text: string } | null {
  const at = (claim: string) => jwt.times.find((entry) => entry.claim === claim)?.time;
  const expires = at("exp");
  const starts = at("nbf");
  if (expires !== undefined && expires <= now) return { tone: "warning", text: `This token expired ${relativeTime(expires, now)}.` };
  if (starts !== undefined && starts > now) return { tone: "warning", text: `This token isn't valid yet. It starts ${relativeTime(starts, now)}.` };
  if (expires !== undefined) return { tone: "info", text: `This token expires ${relativeTime(expires, now)}.` };
  return { tone: "info", text: "This token has no expiry time." };
}

export function JwtPanel({
  token,
  onChange,
  now,
}: {
  token: string;
  onChange: (token: string) => void;
  now: number;
}) {
  const result = useMemo((): { jwt?: Jwt; error?: string } => {
    if (!token.trim()) return {};
    try {
      return { jwt: decodeJwt(token) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "This token couldn't be read." };
    }
  }, [token]);
  const { jwt, error } = result;
  const state = jwt && status(jwt, now);

  const part = (label: string, text: string) => (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-sans text-sm font-medium">{label}</h2>
        <CopyButton size="sm" variant="ghost" text={text} />
      </div>
      <pre
        data-testid={`jwt-${label.toLowerCase()}`}
        className="mt-1 max-h-80 overflow-auto rounded-lg bg-muted/60 p-3 font-mono text-xs leading-5"
      >
        {text}
      </pre>
    </section>
  );

  return (
    <>
      <CodeArea
        label="JSON Web Token"
        placeholder="Paste a JWT, with or without Bearer in front."
        value={token}
        onValueChange={onChange}
        aria-invalid={error !== undefined}
        boxClassName="h-32 border-b border-border"
        className="break-all"
      />
      <div className="space-y-4 p-4">
        {error && <Notice tone="error">{error}</Notice>}
        <Notice tone="warning">
          The signature is not verified. Anyone can write a token with any contents, so don&apos;t trust what you read
          here until your server has checked it with the key.
        </Notice>
        {jwt && state && (
          <>
            <Notice tone={state.tone}>{state.text}</Notice>
            <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              {part("Header", jwt.header)}
              {part("Payload", jwt.payload)}
            </div>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Algorithm</dt>
                <dd className="font-medium">
                  {jwt.algorithm === null
                    ? "Not stated"
                    : jwt.algorithm.toLowerCase() === "none"
                      ? "none (unsigned)"
                      : jwt.algorithm}
                </dd>
              </div>
              {jwt.times.map(({ claim, label, time }) => (
                <div key={claim}>
                  <dt className="text-muted-foreground">
                    {label} ({claim})
                  </dt>
                  <dd className="font-medium">{formatTime(time)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </>
  );
}
