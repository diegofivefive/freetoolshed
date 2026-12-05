"use client";

import dynamic from "next/dynamic";

const AiAgentIncident = dynamic(
  () =>
    import("./ai-agent-hugging-face-incident").then((mod) => mod.AiAgentIncident),
  { ssr: false }
);

export function AiAgentIncidentLoader() {
  return <AiAgentIncident />;
}
