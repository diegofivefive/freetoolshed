"use client";

import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Field, Notice, Workspace, WorkspaceBar, WorkspaceSplit } from "@/components/shared/workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { downloadText } from "@/lib/download";
import {
  characterSets,
  DEFAULT_SYMBOLS,
  generatePassphrase,
  generatePassword,
  generatePin,
  generateUuidsV7,
  generateUuidV4,
  passphraseEntropy,
  passwordEntropy,
  pinEntropy,
  type PassphraseOptions,
  type PasswordOptions,
  type PinOptions,
} from "@/lib/password-generator/generate";
import { guessTime, rateStrength } from "@/lib/password-generator/strength";
import { cn } from "@/lib/utils";
import { Picker } from "../../_text/picker";
import { ToggleRow } from "../../_text/toggle-row";

type Kind = "password" | "passphrase" | "pin" | "uuid";

interface Settings {
  kind: Kind;
  count: number;
  password: PasswordOptions;
  passphrase: PassphraseOptions;
  pin: PinOptions;
  uuid: "v4" | "v7";
}

const START: Settings = {
  kind: "password",
  count: 1,
  password: {
    length: 20,
    lower: true,
    upper: true,
    digits: true,
    symbols: true,
    symbolSet: DEFAULT_SYMBOLS,
    excludeLookalikes: false,
  },
  passphrase: { words: 6, separator: "-", capitalize: false, addNumber: true },
  pin: { length: 6, skipObvious: true },
  uuid: "v4",
};

const KINDS: { value: Kind; label: string }[] = [
  { value: "password", label: "Password" },
  { value: "passphrase", label: "Passphrase" },
  { value: "pin", label: "PIN" },
  { value: "uuid", label: "UUID" },
];

const SEPARATORS: { value: PassphraseOptions["separator"] | "none"; label: string }[] = [
  { value: "-", label: "Hyphen (-)" },
  { value: " ", label: "Space" },
  { value: ".", label: "Period (.)" },
  { value: "_", label: "Underscore (_)" },
  { value: "none", label: "None" },
];

const MAX_COUNT = 500;

const GUIDE: ToolGuideSection[] = [
  {
    title: "Which kind to use",
    content:
      "Use a password for anything a password manager fills in for you. Use a passphrase for the few you type by hand. PINs are for devices and cards that lock after wrong tries.",
  },
  {
    title: "When a site refuses it",
    content:
      "Some sites limit length or symbols. Shorten the password to their maximum, or edit the symbol list to only the ones they accept.",
  },
  {
    title: "Making many",
    content:
      "Set how many you need, up to 500. Copy takes the whole list, one per line, and Save makes a text file. Delete that file when you're done with it.",
  },
];

function make(settings: Settings): string[] {
  const { kind, count } = settings;
  if (kind === "uuid" && settings.uuid === "v7") return generateUuidsV7(count);
  const one = {
    password: () => generatePassword(settings.password),
    passphrase: () => generatePassphrase(settings.passphrase),
    pin: () => generatePin(settings.pin),
    uuid: () => generateUuidV4(),
  }[kind];
  return Array.from({ length: count }, one);
}

function entropy(settings: Settings): number | null {
  switch (settings.kind) {
    case "password":
      return passwordEntropy(settings.password);
    case "passphrase":
      return passphraseEntropy(settings.passphrase);
    case "pin":
      return pinEntropy(settings.pin);
    case "uuid":
      return null;
  }
}

/** Digits and symbols get their own color, so 0 and O are easy to tell apart. */
function Colored({ text }: { text: string }) {
  return text.match(/[a-zA-Z]+|\d+|[^a-zA-Z\d]+/g)?.map((run, i) => (
    <span
      key={i}
      className={
        /\d/.test(run)
          ? "text-brand"
          : /[a-zA-Z]/.test(run)
            ? undefined
            : "text-amber-700 dark:text-amber-400"
      }
    >
      {run}
    </span>
  ));
}

export function PasswordGenerator() {
  const [settings, setSettings] = useState<Settings>(START);
  const [results, setResults] = useState<string[]>(() => make(START));
  const [countText, setCountText] = useState("1");

  const update = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setResults(make(next));
  };
  const { kind, password, passphrase, pin } = settings;
  const setPassword = (patch: Partial<PasswordOptions>) => update({ password: { ...password, ...patch } });
  const setPassphrase = (patch: Partial<PassphraseOptions>) =>
    update({ passphrase: { ...passphrase, ...patch } });

  const bits = entropy(settings);
  const strength = bits === null ? null : rateStrength(bits);
  const empty = kind === "password" && characterSets(password).length === 0;
  const single = results.length === 1;
  const plural = { password: "passwords", passphrase: "passphrases", pin: "PINs", uuid: "UUIDs" }[kind];

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented label="What to generate" value={kind} onValueChange={(next) => update({ kind: next })} options={KINDS} />
        </WorkspaceBar>
        <WorkspaceSplit
          aside={
            <>
              {kind === "password" && (
                <>
                  <Field label="Length" value={password.length}>
                    <Slider
                      aria-label="Password length"
                      min={4}
                      max={128}
                      value={password.length}
                      onValueChange={(length) => setPassword({ length })}
                    />
                  </Field>
                  <ToggleRow label="Lowercase (a-z)" checked={password.lower} onCheckedChange={(lower) => setPassword({ lower })} />
                  <ToggleRow label="Capitals (A-Z)" checked={password.upper} onCheckedChange={(upper) => setPassword({ upper })} />
                  <ToggleRow label="Digits (0-9)" checked={password.digits} onCheckedChange={(digits) => setPassword({ digits })} />
                  <ToggleRow label="Symbols" checked={password.symbols} onCheckedChange={(symbols) => setPassword({ symbols })} />
                  {password.symbols && (
                    <Field
                      label="Symbols to use"
                      htmlFor="pw-symbols"
                      hint="Edit this when a site allows only some symbols."
                    >
                      <Input
                        id="pw-symbols"
                        className="font-mono"
                        spellCheck={false}
                        autoComplete="off"
                        value={password.symbolSet}
                        onChange={(e) => setPassword({ symbolSet: e.target.value })}
                      />
                    </Field>
                  )}
                  <ToggleRow
                    label="Leave out look-alikes"
                    hint="Skips I, l, 1, |, O, 0 and o."
                    checked={password.excludeLookalikes}
                    onCheckedChange={(excludeLookalikes) => setPassword({ excludeLookalikes })}
                  />
                </>
              )}
              {kind === "passphrase" && (
                <>
                  <Field label="Words" value={passphrase.words}>
                    <Slider
                      aria-label="Number of words"
                      min={3}
                      max={10}
                      value={passphrase.words}
                      onValueChange={(words) => setPassphrase({ words })}
                    />
                  </Field>
                  <Field label="Between words" htmlFor="pw-separator">
                    <Picker
                      id="pw-separator"
                      label="Between words"
                      value={passphrase.separator || "none"}
                      options={SEPARATORS}
                      onValueChange={(value) => setPassphrase({ separator: value === "none" ? "" : value })}
                    />
                  </Field>
                  <ToggleRow
                    label="Capitalize each word"
                    hint={passphrase.separator === "" ? "Always on when nothing separates the words." : undefined}
                    checked={passphrase.capitalize || passphrase.separator === ""}
                    disabled={passphrase.separator === ""}
                    onCheckedChange={(capitalize) => setPassphrase({ capitalize })}
                  />
                  <ToggleRow
                    label="Add a digit"
                    hint="Goes after one of the words."
                    checked={passphrase.addNumber}
                    onCheckedChange={(addNumber) => setPassphrase({ addNumber })}
                  />
                </>
              )}
              {kind === "pin" && (
                <>
                  <Field label="Digits" value={pin.length}>
                    <Slider
                      aria-label="PIN length"
                      min={4}
                      max={12}
                      value={pin.length}
                      onValueChange={(length) => update({ pin: { ...pin, length } })}
                    />
                  </Field>
                  <ToggleRow
                    label="Skip obvious PINs"
                    hint="No repeated digit (0000) and no straight run (1234, 9876)."
                    checked={pin.skipObvious}
                    onCheckedChange={(skipObvious) => update({ pin: { ...pin, skipObvious } })}
                  />
                </>
              )}
              {kind === "uuid" && (
                <Field
                  label="Version"
                  hint={
                    settings.uuid === "v4"
                      ? "Random. The usual choice."
                      : "Starts with the current time, so new ones sort after old ones."
                  }
                >
                  <Segmented
                    label="UUID version"
                    className="flex"
                    value={settings.uuid}
                    onValueChange={(uuid) => update({ uuid })}
                    options={[
                      { value: "v4", label: "Version 4" },
                      { value: "v7", label: "Version 7" },
                    ]}
                  />
                </Field>
              )}
              <Field label="How many" htmlFor="pw-count" hint={`Up to ${MAX_COUNT}.`}>
                <Input
                  id="pw-count"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_COUNT}
                  value={countText}
                  onChange={(e) => {
                    setCountText(e.target.value);
                    const value = Math.floor(Number(e.target.value));
                    if (value >= 1) update({ count: Math.min(MAX_COUNT, value) });
                  }}
                  onBlur={() => setCountText(String(settings.count))}
                />
              </Field>
            </>
          }
        >
          <div className="flex min-h-full flex-col gap-5">
            {empty ? (
              <Notice tone="error">
                Turn on at least one kind of character{password.symbols ? ", or add a symbol to the list" : ""}.
              </Notice>
            ) : single ? (
              <output
                aria-label={`Generated ${kind}`}
                data-testid="result"
                className={cn(
                  "flex min-h-40 items-center justify-center rounded-xl bg-muted/60 p-5 text-center font-mono break-all",
                  results[0].length > 48 ? "text-lg" : "text-xl sm:text-2xl",
                  kind === "passphrase" && "break-words",
                )}
              >
                <span className="min-w-0">
                  <Colored text={results[0]} />
                </span>
              </output>
            ) : (
              <ol
                aria-label={`Generated ${plural}`}
                data-testid="result"
                className="max-h-96 divide-y divide-border overflow-y-auto rounded-xl border border-border font-mono text-sm"
              >
                {results.map((result, i) => (
                  <li key={i} className="flex items-center gap-2 py-1 pr-1 pl-3">
                    <span className="min-w-0 flex-1 break-all">
                      <Colored text={result} />
                    </span>
                    <CopyButton text={result} label={`Copy number ${i + 1}`} iconOnly variant="ghost" size="icon-sm" />
                  </li>
                ))}
              </ol>
            )}

            <div className="flex flex-wrap gap-2">
              <CopyButton
                variant="default"
                size="lg"
                disabled={empty}
                text={results.join("\n")}
                label={single ? "Copy" : "Copy all"}
              />
              <Button type="button" variant="outline" size="lg" disabled={empty} onClick={() => setResults(make(settings))}>
                <RefreshCw aria-hidden="true" />
                Generate again
              </Button>
              {!single && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={empty}
                  onClick={() => downloadText(`${results.join("\n")}\n`, `${plural.toLowerCase()}.txt`)}
                >
                  <Download aria-hidden="true" />
                  Save as text
                </Button>
              )}
            </div>

            {strength && bits !== null && !empty && (
              <div className="space-y-2 border-t border-border pt-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-heading text-lg font-semibold">{strength.label}</p>
                  <p className="text-sm text-muted-foreground tabular-nums">{Math.floor(bits)} bits</p>
                </div>
                <div className="grid grid-cols-5 gap-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((step) => (
                    <span
                      key={step}
                      className={cn(
                        "h-2 rounded-full",
                        step > strength.level
                          ? "bg-secondary"
                          : strength.level <= 2
                            ? "bg-pink-500"
                            : strength.level === 3
                              ? "bg-amber-500"
                              : "bg-emerald-500",
                      )}
                    />
                  ))}
                </div>
                <p className="text-sm text-muted-foreground">
                  {kind === "pin"
                    ? "PINs are easy for a computer to guess. Use one only where a few wrong tries lock the device or card."
                    : strength.advice}{" "}
                  {kind !== "pin" && `At 100 billion guesses a second, finding it would take ${guessTime(bits)} on average.`}
                </p>
              </div>
            )}
            {kind === "uuid" && (
              <p className="border-t border-border pt-5 text-sm text-muted-foreground">
                {settings.uuid === "v4"
                  ? "122 of the 128 bits are random, so two of these will practically never match."
                  : "The first 48 bits are the time in milliseconds. The rest is random, with a counter that keeps a batch in order."}{" "}
                Use UUIDs as identifiers, not as passwords.
              </p>
            )}
          </div>
        </WorkspaceSplit>
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
