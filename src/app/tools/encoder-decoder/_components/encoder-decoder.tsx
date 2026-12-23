"use client";

import { useEffect, useMemo, useState } from "react";
import { Eraser } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ToolGuide, type ToolGuideSection } from "@/components/shared/tool-guide";
import { Workspace, WorkspaceBar } from "@/components/shared/workspace";
import { Segmented } from "@/components/ui/segmented";
import {
  decodeHtml,
  decodeUrl,
  encodeHtml,
  encodeUrl,
  hexToText,
  textToHex,
  type HexSeparator,
  type HtmlMode,
  type UrlMode,
} from "@/lib/encoder-decoder/codecs";
import { Picker } from "../../_text/picker";
import { ToggleRow } from "../../_text/toggle-row";
import { Base64Panel } from "./base64-panel";
import { JwtPanel } from "./jwt-panel";
import { TimestampPanel } from "./timestamp-panel";
import { convert, EMPTY_STATE, TwoWay, type TwoWayState } from "./two-way";

type Tab = "base64" | "url" | "html" | "hex" | "jwt" | "time";

const TABS: { value: Tab; label: string }[] = [
  { value: "base64", label: "Base64" },
  { value: "url", label: "URL" },
  { value: "html", label: "HTML entities" },
  { value: "hex", label: "Hex" },
  { value: "jwt", label: "JWT" },
  { value: "time", label: "Timestamp" },
];

const SEPARATORS: { value: HexSeparator; label: string }[] = [
  { value: "space", label: "Spaces" },
  { value: "none", label: "No separator" },
  { value: "colon", label: "Colons" },
  { value: "0x", label: "0x and commas" },
];

const GUIDE: ToolGuideSection[] = [
  {
    title: "Encode and decode",
    content:
      "In Base64, URL, HTML and Hex, type in the Text box to encode or in the other box to decode. Whichever box you edit, the other one updates.",
  },
  {
    title: "Files",
    content:
      "Under Base64 you can encode any file. When Base64 you paste turns out to be a file, the message offers to save it.",
  },
  {
    title: "Tokens",
    content:
      "The JWT tab shows what a token says and its dates in your time zone. It doesn't check the signature, so it can't tell you if the token is genuine.",
  },
  {
    title: "Timestamps",
    content:
      "Choose a time zone first. It applies to both sides. Use now fills in the current moment.",
  },
];

/** The browser knows all named entities. A textarea never runs or loads what is put in it. */
function lookUpEntity(entity: string): string {
  const box = document.createElement("textarea");
  box.innerHTML = entity;
  return box.value;
}

function UrlPanel({ state, onChange }: { state: TwoWayState; onChange: (state: TwoWayState) => void }) {
  const [mode, setMode] = useState<UrlMode>("component");
  const converted = useMemo(
    () => convert(() => (state.side === "plain" ? encodeUrl(state.text, mode) : decodeUrl(state.text, mode))),
    [state, mode],
  );
  return (
    <TwoWay
      state={state}
      onChange={onChange}
      converted={converted}
      codedLabel="URL-encoded"
      placeholder="Paste encoded text, such as caf%C3%A9."
      options={
        <Segmented
          label="What to encode"
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "component", label: "One value", title: "Encodes everything with a meaning in links" },
            { value: "address", label: "Whole address", title: "Keeps : / ? & = # as they are" },
            { value: "form", label: "Form", title: "Like one value, with + for spaces" },
          ]}
        />
      }
    />
  );
}

function HtmlPanel({ state, onChange }: { state: TwoWayState; onChange: (state: TwoWayState) => void }) {
  const [mode, setMode] = useState<HtmlMode>("special");
  const converted = useMemo(
    () => convert(() => (state.side === "plain" ? encodeHtml(state.text, mode) : decodeHtml(state.text, lookUpEntity))),
    [state, mode],
  );
  return (
    <TwoWay
      state={state}
      onChange={onChange}
      converted={converted}
      codedLabel="HTML"
      placeholder="Paste HTML text, such as &amp; or &eacute;."
      options={
        <ToggleRow
          className="items-center"
          label="Encode accents and symbols too"
          checked={mode === "all"}
          onCheckedChange={(all) => setMode(all ? "all" : "special")}
        />
      }
    />
  );
}

function HexPanel({ state, onChange }: { state: TwoWayState; onChange: (state: TwoWayState) => void }) {
  const [separator, setSeparator] = useState<HexSeparator>("space");
  const [upper, setUpper] = useState(false);
  const converted = useMemo(
    () => convert(() => (state.side === "plain" ? textToHex(state.text, separator, upper) : hexToText(state.text))),
    [state, separator, upper],
  );
  return (
    <TwoWay
      state={state}
      onChange={onChange}
      converted={converted}
      codedLabel="Hex (UTF-8 bytes)"
      placeholder="Paste hex, such as 48 65 6c 6c 6f."
      options={
        <>
          <Picker label="Between bytes" className="w-40" value={separator} options={SEPARATORS} onValueChange={setSeparator} />
          <ToggleRow className="items-center" label="Uppercase" checked={upper} onCheckedChange={setUpper} />
        </>
      }
    />
  );
}

export function EncoderDecoder() {
  const [tab, setTab] = useState<Tab>("base64");
  const [states, setStates] = useState<Record<"base64" | "url" | "html" | "hex", TwoWayState>>({
    base64: EMPTY_STATE,
    url: EMPTY_STATE,
    html: EMPTY_STATE,
    hex: EMPTY_STATE,
  });
  const [token, setToken] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const panel = (key: keyof typeof states) => ({
    state: states[key],
    onChange: (state: TwoWayState) => setStates((all) => ({ ...all, [key]: state })),
  });
  const current = tab === "jwt" ? token : tab === "time" ? "" : states[tab].text;

  return (
    <>
      <Workspace>
        <WorkspaceBar>
          <Segmented label="Format" value={tab} onValueChange={setTab} options={TABS} />
          {tab !== "time" && (
            <ConfirmButton
              variant="ghost"
              className="ml-auto"
              disabled={!current}
              when={current.length > 200}
              title="Clear this text?"
              description="Both boxes on this tab are emptied. The other tabs keep their text."
              confirmLabel="Clear text"
              onConfirm={() => (tab === "jwt" ? setToken("") : panel(tab).onChange(EMPTY_STATE))}
            >
              <Eraser aria-hidden="true" />
              Clear
            </ConfirmButton>
          )}
        </WorkspaceBar>
        {tab === "base64" && <Base64Panel {...panel("base64")} />}
        {tab === "url" && <UrlPanel {...panel("url")} />}
        {tab === "html" && <HtmlPanel {...panel("html")} />}
        {tab === "hex" && <HexPanel {...panel("hex")} />}
        {tab === "jwt" && <JwtPanel token={token} onChange={setToken} now={now} />}
        {tab === "time" && <TimestampPanel now={now} />}
      </Workspace>
      <ToolGuide sections={GUIDE} />
    </>
  );
}
