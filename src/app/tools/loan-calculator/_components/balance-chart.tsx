"use client";

import { useEffect, useRef, useState } from "react";
import { MONTH_NAMES, type Payment } from "@/lib/loan-calculator/loan";

interface BalanceChartProps {
  principal: number;
  payments: Payment[];
  /** The same loan without extra payments, or null. */
  plain: Payment[] | null;
  money: (value: number) => string;
}

const HEIGHT = 260;
const LEFT = 8;
const BASE = HEIGHT - 26;
const TOP = 14;

export function BalanceChart({ principal, payments, plain, money }: BalanceChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  // Drawn at its real width, so the labels keep their size on phones.
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(200, entry.contentRect.width)));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const longest = plain ?? payments;
  const months = longest.length;
  const px = (month: number) => LEFT + (month / months) * (width - LEFT * 2);
  const py = (value: number) => BASE - (value / principal) * (BASE - TOP);
  const line = (list: Payment[]) =>
    [{ number: 0, balance: principal }, ...list].map((p) => `${px(p.number).toFixed(1)},${py(p.balance).toFixed(1)}`).join("L");
  const balanceAt = (list: Payment[], month: number) => (month === 0 ? principal : (list[month - 1]?.balance ?? 0));

  // Year marks with room for their labels, on whole numbers of years from the first payment.
  const gap = [1, 2, 3, 5, 10].find((years) => (months / 12 / years) * 52 <= width) ?? 10;
  const marks = Array.from({ length: Math.floor(months / 12 / gap) + 1 }, (_, i) => i * gap * 12);
  const at = hover === null ? null : longest[Math.max(0, hover - 1)];

  return (
    <figure className="space-y-2">
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span className="font-semibold">Balance left</span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="h-0.5 w-5 bg-chart-1" /> {plain ? "With extra payments" : "Your loan"}
        </span>
        {plain && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="w-5 border-t-2 border-dashed border-muted-foreground" /> Without
          </span>
        )}
        <span className="ml-auto text-muted-foreground tabular-nums">
          {hover !== null && at
            ? `${hover === 0 ? "Start" : `${MONTH_NAMES[at.month]} ${at.year}`}: ${money(balanceAt(payments, hover))}${plain ? `, without ${money(balanceAt(plain, hover))}` : ""}`
            : ""}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        ref={svgRef}
        className="block w-full"
        style={{ height: HEIGHT }}
        role="img"
        aria-label={`The balance falls from ${money(principal)} to zero over ${payments.length} payments${plain ? `, compared with ${plain.length} without extra payments` : ""}.`}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - box.left) / box.width) * width;
          setHover(Math.min(months, Math.max(0, Math.round(((x - LEFT) / (width - LEFT * 2)) * months))));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {[1, 0.75, 0.5, 0.25].map((share) => (
          <g key={share}>
            <line x1={LEFT} x2={width - LEFT} y1={py(principal * share)} y2={py(principal * share)} stroke="var(--border)" />
            <text x={width - LEFT} y={py(principal * share) - 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
              {money(principal * share)}
            </text>
          </g>
        ))}
        <path d={`M${line(payments)}L${px(payments.length)},${BASE}L${LEFT},${BASE}Z`} fill="var(--chart-1)" opacity={0.12} />
        {plain && <path d={`M${line(plain)}`} fill="none" stroke="var(--muted-foreground)" strokeWidth={2} strokeDasharray="6 5" />}
        <path d={`M${line(payments)}`} fill="none" stroke="var(--chart-1)" strokeWidth={2.5} strokeLinejoin="round" />
        <line x1={LEFT} x2={width - LEFT} y1={BASE} y2={BASE} stroke="var(--muted-foreground)" />
        {marks.map((month) => (
          <text
            key={month}
            x={px(month)}
            y={HEIGHT - 8}
            textAnchor={month === 0 ? "start" : px(month) > width - 30 ? "end" : "middle"}
            fontSize={12}
            fill="var(--muted-foreground)"
          >
            {month === 0 ? "Start" : `${month / 12} yr`}
          </text>
        ))}
        {hover !== null && (
          <>
            <line x1={px(hover)} x2={px(hover)} y1={TOP} y2={BASE} stroke="var(--muted-foreground)" strokeDasharray="3 4" />
            <circle cx={px(hover)} cy={py(balanceAt(payments, hover))} r={5} fill="var(--chart-1)" stroke="var(--card)" strokeWidth={2} />
          </>
        )}
      </svg>
    </figure>
  );
}
