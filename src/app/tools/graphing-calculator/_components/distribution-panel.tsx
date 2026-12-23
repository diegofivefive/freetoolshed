"use client";

import { useState } from "react";
import { CopyButton } from "@/components/shared/copy-button";
import { Field, Notice, Stat, WorkspaceSplit } from "@/components/shared/workspace";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { evaluateExpression } from "@/lib/graphing-calculator/engine";
import { DISTRIBUTIONS, runDistribution, type DistributionId, type Region } from "@/lib/graphing-calculator/distribution-runs";
import { formatExact } from "@/lib/graphing-calculator/view";

const REGIONS: Record<Region, string> = {
  between: "Between",
  below: "At most",
  above: "At least",
  exactly: "Exactly",
  inverse: "Inverse",
};

export function DistributionPanel() {
  const [id, setId] = useState<DistributionId>("normal");
  const [region, setRegion] = useState<Region>("between");
  const [fields, setFields] = useState<Record<string, string>>({
    mean: "0", sd: "1", df: "10", n: "10", p: "0.5", lambda: "4", low: "-1", high: "1", area: "0.95",
  });
  const distribution = DISTRIBUTIONS[id];
  const activeRegion = distribution.regions.includes(region) ? region : distribution.regions[0];
  const values = Object.fromEntries(Object.entries(fields).map(([key, text]) => [key, evaluateExpression(text)]));
  const result = runDistribution(id, activeRegion, values);

  const input = (key: string, label: string, hint?: string) => (
    <Field key={key} label={label} htmlFor={`dist-${key}`} hint={hint}>
      <Input
        id={`dist-${key}`}
        value={fields[key]}
        aria-invalid={!Number.isFinite(values[key])}
        onChange={(event) => setFields({ ...fields, [key]: event.target.value })}
        className="font-mono"
      />
    </Field>
  );

  return (
    <WorkspaceSplit
      className="-m-4 sm:-m-5"
      aside={
        <>
          {distribution.parameters.map((parameter) => input(parameter.key, parameter.label, parameter.hint))}
          {(activeRegion === "between" || activeRegion === "above") && input("low", activeRegion === "above" ? "x" : "From")}
          {(activeRegion === "between" || activeRegion === "below") && input("high", activeRegion === "below" ? "x" : "To")}
          {activeRegion === "exactly" && input("low", "x")}
          {activeRegion === "inverse" && input("area", "Area to the left", "Between 0 and 1. For a 95% two-sided interval, use 0.975.")}
        </>
      }
    >
      <div className="space-y-5">
        <Segmented
          label="Distribution"
          value={id}
          onValueChange={setId}
          options={(Object.keys(DISTRIBUTIONS) as DistributionId[]).map((value) => ({ value, label: DISTRIBUTIONS[value].name }))}
        />
        <div>
          <Segmented
            label="What to find"
            value={activeRegion}
            onValueChange={setRegion}
            options={distribution.regions.map((value) => ({ value, label: REGIONS[value] }))}
          />
        </div>
        {"error" in result ? (
          <Notice tone="error">{result.error}</Notice>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
              <Stat emphasis label={result.label} value={formatExact(result.value)} />
              {result.percent && <Stat label="As a percentage" value={`${formatExact(Number((result.value * 100).toPrecision(6)))}%`} />}
              <CopyButton text={String(result.value)} label="Copy value" />
            </div>
            <DistributionPlot points={result.points} discrete={distribution.discrete} />
            <p className="text-sm text-muted-foreground">On a TI-84: <span className="font-mono">{result.ti}</span></p>
          </>
        )}
      </div>
    </WorkspaceSplit>
  );
}

function DistributionPlot({
  points,
  discrete,
}: {
  points: { x: number; y: number; inside: boolean }[];
  discrete: boolean;
}) {
  const width = 640;
  const height = 260;
  const base = height - 26;
  const xMin = points[0].x;
  const xMax = points[points.length - 1].x;
  const top = Math.max(...points.map((point) => point.y)) || 1;
  const px = (x: number) => 16 + ((x - xMin) / (xMax - xMin || 1)) * (width - 32);
  const py = (y: number) => base - (y / top) * (base - 12);
  const inside = points.filter((point) => point.inside);
  const path = (list: typeof points) => list.map((point) => `${px(point.x).toFixed(1)},${py(point.y).toFixed(1)}`).join("L");
  const labels = [0, 1, 2, 3, 4].map((i) => {
    const x = xMin + ((xMax - xMin) * i) / 4;
    return discrete ? Math.round(x) : x;
  });
  const bar = Math.max(1, ((width - 32) / points.length) * 0.75);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-3xl" role="img" aria-label="The distribution with the chosen area shaded">
      {discrete ? (
        points.map((point) => (
          <rect
            key={point.x}
            x={px(point.x) - bar / 2}
            y={py(point.y)}
            width={bar}
            height={base - py(point.y)}
            fill={point.inside ? "var(--chart-1)" : "var(--border)"}
          />
        ))
      ) : (
        <>
          {inside.length > 1 && (
            <path
              d={`M${px(inside[0].x)},${base}L${path(inside)}L${px(inside[inside.length - 1].x)},${base}Z`}
              fill="var(--chart-1)"
              opacity={0.3}
            />
          )}
          <path d={`M${path(points)}`} fill="none" stroke="var(--chart-1)" strokeWidth={2.5} strokeLinejoin="round" />
        </>
      )}
      <line x1={0} x2={width} y1={base} y2={base} stroke="var(--muted-foreground)" />
      {[...new Set(labels)].map((x) => (
        <text key={x} x={px(x)} y={height - 6} textAnchor="middle" fontSize={13} fill="var(--muted-foreground)">
          {formatExact(Number(x.toPrecision(3)))}
        </text>
      ))}
    </svg>
  );
}
