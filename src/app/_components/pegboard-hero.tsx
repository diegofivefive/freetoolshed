import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The tool wall: a joiner's hand tools on a stained pegboard, each a link to
 * its page. Upright tools use a 120 x 250 box, long ones 270 x 112, and two
 * long tools stack in the height of one upright one. `wide` slots join the
 * board on large monitors. Colors are materials, so they stay literal here.
 */

const LINE = "#1d120c";

/** Shading for each material: `-x` runs across an upright part, `-y` across a level one. */
const MATERIALS: Record<string, string[]> = {
  beech: ["#8d5f31", "#dcb072", "#c4925a", "#7d4f26"],
  rosewood: ["#35160f", "#8a4a33", "#64301f", "#2b110b"],
  steel: ["#7f878b", "#eceff0", "#b4babd", "#6d7478"],
  iron: ["#2b2f31", "#747b7f", "#45494c", "#222527"],
  brass: ["#85601f", "#f0d791", "#c49c4a", "#74531b"],
};
const STOPS = ["0", "0.3", "0.65", "1"];

function Materials() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {Object.entries(MATERIALS).flatMap(([name, colors]) =>
          (["x", "y"] as const).map((axis) => (
            <linearGradient key={name + axis} id={`${name}-${axis}`} x1="0" y1="0" x2={axis === "x" ? 1 : 0} y2={axis === "y" ? 1 : 0}>
              {colors.map((color, i) => (
                <stop key={color} offset={STOPS[i]} stopColor={color} />
              ))}
            </linearGradient>
          )),
        )}
        <linearGradient id="blade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9ced0" />
          <stop offset="0.45" stopColor="#f1f3f3" />
          <stop offset="0.55" stopColor="#b9bfc2" />
          <stop offset="1" stopColor="#8d9598" />
        </linearGradient>
        <radialGradient id="glass" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#f3f6f6" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#b9c6cb" stopOpacity="0.14" />
          <stop offset="1" stopColor="#8fa0a8" stopOpacity="0.3" />
        </radialGradient>
        <linearGradient id="bristle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c2019" />
          <stop offset="0.55" stopColor="#6a4c35" />
          <stop offset="0.72" stopColor="#7b2a22" />
          <stop offset="1" stopColor="#57160f" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const u = (name: string) => `url(#${name})`;
const grain = { fill: "none", stroke: "#5c3817", strokeOpacity: 0.35, strokeWidth: 1 };
const edge = { stroke: LINE, strokeWidth: 1, strokeOpacity: 0.55 };

function Screw({ x, y, r = 5 }: { x: number; y: number; r?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={u("brass-x")} {...edge} />
      <path d={`M${x - r * 0.65} ${y + r * 0.35}L${x + r * 0.65} ${y - r * 0.35}`} stroke="#4f3710" strokeWidth="1.2" />
    </>
  );
}

const backsaw = (
  <>
    <path d={`M10 34H190V84L${Array.from({ length: 44 }, (_, i) => `${188 - i * 4} 88 ${186 - i * 4} 84`).join(" ")}H10z`} fill={u("blade")} {...edge} />
    <rect x="8" y="26" width="184" height="11" rx="1.5" fill={u("brass-y")} {...edge} />
    <path
      fillRule="evenodd"
      d="M176 22C190 12 214 12 232 19c14 6 27 10 27 20 0 9-11 9-13 18-3 14 4 27 0 39-6 11-22 9-30 2-12-9-26-6-40-12zM206 45c-8 6-8 16-3 24 6 9 14 16 22 15 8-3 5-17 5-31 0-11-14-16-24-8z"
      fill={u("beech-y")}
      {...edge}
    />
    <path d="M184 26c16-8 34-4 50 2M186 84c12 0 22 6 32 11M238 36c-4 16-2 34 0 54" {...grain} />
    <Screw x={190} y={48} />
    <Screw x={190} y={70} />
  </>
);

const plane = (
  <>
    <path d="M186 84c12-18 9-28 6-42-3-13 6-19 17-18 9 1 15 5 12 10-7 8-7 14-6 21 1 12 8 20 16 29z" fill={u("rosewood-x")} {...edge} />
    <path d="M37 84c1-8 4-12 8-15-9-6-10-13-9-19 2-8 8-11 14-11s12 3 14 11c1 6 0 13-9 19 4 3 7 7 8 15z" fill={u("rosewood-x")} {...edge} />
    <path d="M106 82 164 15l15 11-52 60z" fill={u("steel-x")} {...edge} />
    <path d="m116 74 42-47 11 8-41 48z" fill={u("brass-x")} {...edge} />
    <circle cx="176" cy="62" r="9" fill={u("brass-x")} {...edge} />
    <path d="M14 102V87c26-2 48-1 68-8 18-7 30-25 60-24 32 2 38 24 64 27l50 5v15z" fill={u("iron-y")} {...edge} />
    <path d="M16 99.5H254" stroke="#b8bec1" strokeWidth="3" />
    <path d="M90 82c18-7 28-22 52-21 26 1 34 17 52 23" fill="none" stroke="#a3a9ac" strokeOpacity="0.5" strokeWidth="1.5" />
  </>
);

const mallet = (
  <>
    <path d="M50 78h20l4 158q-14 8-28 0z" fill={u("beech-x")} {...edge} />
    <path d="M55 92v136M63 90l2 140" {...grain} />
    <path d="M12 18h96l-7 70H19z" fill={u("beech-y")} {...edge} />
    <path d="M17 32c30-6 58 5 87-1M18 46c22 6 60-4 85 1M19 60c30-4 52 5 82 0M20 74c26 4 50-3 80 0" {...grain} />
    <path d="M12 18h9l5 70h-7zM108 18h-9l-5 70h7z" fill="#5c3817" fillOpacity="0.35" />
    <rect x="48" y="18" width="24" height="7" fill="#7d4f26" {...edge} />
  </>
);

const chisel = (
  <>
    <path d="M52 118h16l2 20 8 12v88H42v-88l8-12z" fill={u("steel-x")} {...edge} />
    <path d="M42 152l6 8v56h-6zM78 152l-6 8v56h6z" fill="#5f676b" fillOpacity="0.55" />
    <path d="M42 212h36v26H42z" fill="#dde2e3" {...edge} />
    <path d="M47 14q13-8 26 0c6 24 6 40 3 58-2 14-5 24-6 34H50c-1-10-4-20-6-34-3-18-3-34 3-58z" fill={u("rosewood-x")} {...edge} />
    <path d="M45 40q15 5 30 0M45 46q15 5 30 0" {...grain} stroke="#1f0b06" strokeOpacity="0.7" />
    <rect x="47" y="104" width="26" height="15" rx="2" fill={u("brass-x")} {...edge} />
    <path d="M47 109h26M47 114h26" stroke="#5a3f12" strokeOpacity="0.6" />
  </>
);

const trySquare = (
  <>
    <rect x="44" y="12" width="214" height="27" fill={u("blade")} {...edge} />
    <path d={Array.from({ length: 25 }, (_, i) => `M${58 + i * 8} 39v${i % 5 === 0 ? -12 : -6}`).join("")} stroke="#3a4144" strokeWidth="1.2" />
    <rect x="14" y="6" width="32" height="100" rx="2" fill={u("rosewood-x")} {...edge} />
    <rect x="42" y="6" width="5" height="100" fill={u("brass-x")} />
    <path d="M22 12c3 30-3 58 1 88M31 12c-3 26 3 60 0 88" {...grain} stroke="#1f0b06" />
    <Screw x={24} y={19} r={4} />
    <Screw x={35} y={26} r={4} />
    <Screw x={24} y={33} r={4} />
  </>
);

const hammer = (
  <>
    <path d="M46 48c50-2 80 5 118 1 34-4 66-6 90-2q6 10 0 20c-24 5-56 3-90 0-38-4-68 2-118 0z" fill={u("beech-y")} {...edge} />
    <path d="M62 54c50-2 90 4 190-2M64 61c60-2 110 3 186 0" {...grain} />
    <path d="M22 6h34v24l-5 8v38l-7 30h-9l-6-30V38l-7-8z" fill={u("iron-x")} {...edge} />
    <path d="M22 6h34v6H22z" fill="#c4cacc" />
    <path d="M36 104h8" stroke="#c4cacc" strokeWidth="3" />
    <rect x="29" y="49" width="6" height="18" fill={u("beech-y")} {...edge} />
  </>
);

const dividers = (
  <>
    <path d="M44 132q20-15 46-2" fill="none" stroke="#7c5a1f" strokeWidth="8" />
    <path d="M44 131q20-15 46-2" fill="none" stroke="#dcbb6c" strokeWidth="4" />
    <path d="M56 30 66 34 43 178 22 242 32 176z" fill={u("steel-x")} {...edge} />
    <path d="M64 30 54 34l23 144 21 64-10-66z" fill={u("steel-x")} {...edge} />
    <path d="M31 182l13-3M89 182l-13-3" stroke="#4f575b" strokeWidth="2" />
    <rect x="54" y="8" width="12" height="20" rx="4" fill={u("brass-x")} {...edge} />
    <circle cx="60" cy="36" r="14" fill={u("brass-x")} {...edge} />
    <circle cx="60" cy="36" r="5" fill={u("iron-x")} {...edge} />
    <Screw x={81} y={127} r={7} />
  </>
);

const RULE_PARTS = [
  { at: "translate(18 90) rotate(-33)", length: 104 },
  { at: "translate(105 33) rotate(38)", length: 96 },
  { at: "translate(181 92) rotate(-38)", length: 92 },
];
const foldingRule = (
  <>
    {RULE_PARTS.map(({ at, length }) => (
      <g key={at} transform={at}>
        <rect x="-8" y="-9.5" width={length + 16} height="19" rx="3" fill="#d9b46a" {...edge} />
        <path d="M-6-7.5H1000" stroke="#f3dca4" strokeWidth="1.5" strokeDasharray={`${length + 12} 2000`} />
        <path
          d={Array.from({ length: Math.floor((length - 24) / 5) }, (_, i) => `M${14 + i * 5} 9v${i % 4 === 0 ? -10 : -5}`).join("")}
          stroke="#3a2512"
          strokeWidth="1.1"
        />
        <rect x="-8" y="-9.5" width="14" height="19" rx="3" fill={u("brass-y")} {...edge} />
        <rect x={length - 6} y="-9.5" width="14" height="19" rx="3" fill={u("brass-y")} {...edge} />
      </g>
    ))}
    <Screw x={105} y={33} r={6} />
    <Screw x={181} y={92} r={6} />
  </>
);

const clamp = (
  <>
    <rect x="10" y="20" width="248" height="13" fill={u("steel-y")} {...edge} />
    <path d={Array.from({ length: 26 }, (_, i) => `M${52 + i * 7.5} 33v-4`).join("")} stroke="#4f575b" strokeWidth="1.2" />
    <path d="M8 10h22q6 0 6 8v46l10 6v24H28q-8-2-10-12L8 34z" fill={u("iron-x")} {...edge} />
    <path d="M150 10h30v30l-6 28v26h-22V68l-6-28z" fill={u("iron-x")} {...edge} />
    <rect x="118" y="77" width="78" height="9" fill={u("steel-y")} {...edge} />
    <path d="M124 77v9M129 77v9M134 77v9M139 77v9M144 77v9M180 77v9M185 77v9" stroke="#4f575b" strokeWidth="1.4" />
    <rect x="108" y="69" width="12" height="25" rx="2" fill={u("brass-x")} {...edge} />
    <path d="M196 74q28-10 58-2 6 10 0 20-30 8-58-2z" fill={u("rosewood-y")} {...edge} />
    <rect x="190" y="73" width="8" height="17" rx="1.5" fill={u("brass-y")} {...edge} />
  </>
);

const loupe = (
  <>
    <path d="M52 12q8-6 16 0c5 20 8 42 4 62-2 12-3 20-3 28H51c0-8-1-16-3-28-4-20-1-42 4-62z" fill={u("rosewood-x")} {...edge} />
    <path d="M50 100h20l3 26H47z" fill={u("brass-x")} {...edge} />
    <circle cx="60" cy="178" r="48" fill={u("glass")} />
    <circle cx="60" cy="178" r="49" fill="none" stroke="#6d4e19" strokeWidth="12" />
    <circle cx="60" cy="178" r="49" fill="none" stroke="#c9a251" strokeWidth="9" />
    <path d="M22 153a47 47 0 0 1 40-24" fill="none" stroke="#f6e6b5" strokeWidth="3" strokeLinecap="round" />
    <path d="M34 178a27 27 0 0 1 20-27" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="5" strokeLinecap="round" />
  </>
);

const brush = (
  <>
    <path d="M28 142h64l5 70q-4 14-14 18-10 8-23 8t-24-8q-9-4-13-18z" fill={u("bristle")} {...edge} />
    <path d="M38 146l-4 80M48 146l-3 86M58 146v90M68 146l2 88M78 146l5 82" fill="none" stroke="#1d0f0a" strokeOpacity="0.4" strokeWidth="1.2" />
    <path d="M51 12q9-7 18 0c6 24 4 44 1 60-2 16 6 28 21 40H29c15-12 23-24 21-40-3-16-5-36 1-60z" fill={u("beech-x")} {...edge} />
    <path d="M56 26c2 26-2 52-2 82M65 24c0 30 0 54 6 82" {...grain} />
    <rect x="25" y="110" width="70" height="34" rx="2" fill={u("brass-x")} {...edge} />
    <path d="M25 118h70M25 136h70" stroke="#5a3f12" strokeOpacity="0.6" />
    <circle cx="38" cy="127" r="2" fill="#5a3f12" />
    <circle cx="82" cy="127" r="2" fill="#5a3f12" />
  </>
);

const pencil = (
  <>
    <path d="M45 194h30l-9 34H54z" fill="#dcb072" {...edge} />
    <path d="M54 226h12l-3 14h-6z" fill="#26282a" />
    <path d="M45 10h30v184l-5 6-5-5-5 6-5-6-5 5-5-6z" fill="#7d1f1b" {...edge} />
    <path d="M45 10h8v187l-3 3-5-6z" fill="#51100e" />
    <path d="M67 10h8v184l-5 6-3-3z" fill="#a63a30" />
    <rect x="45" y="10" width="30" height="9" fill="#26282a" />
    <path d="M45 24h30M45 29h30" stroke="#dcbb6c" strokeWidth="2" />
    <path d="M60 52v84" stroke="#dcbb6c" strokeWidth="2.5" strokeDasharray="26 5 12 5" />
  </>
);

interface WallTool {
  href: string;
  label: string;
  art: ReactNode;
  /** Where the pegs hold it; one at the top when left out. */
  pegs?: [number, number][];
}
type Slot = { wide?: boolean } & ({ upright: WallTool } | { stack: [WallTool, WallTool] });

const WALL: Slot[] = [
  {
    stack: [
      { href: "/tools/media-toolkit/audio-trimmer", label: "Trim audio", art: backsaw, pegs: [[212, 48]] },
      { href: "/tools/audio-editor", label: "Edit audio", art: plane, pegs: [[52, 108], [214, 108]] },
    ],
  },
  { upright: { href: "/tools/invoice-generator", label: "Invoices", art: mallet, pegs: [[37, 93], [83, 93]] } },
  { upright: { href: "/tools/resume-builder", label: "Resumes", art: chisel } },
  {
    wide: true,
    stack: [
      { href: "/tools/image-cropper", label: "Crop images", art: trySquare, pegs: [[104, 45], [214, 45]] },
      { href: "/tools/merge-pdf", label: "Merge PDFs", art: hammer, pegs: [[96, 74], [206, 72]] },
    ],
  },
  { upright: { href: "/tools/graphing-calculator", label: "Graphs", art: dividers } },
  { upright: { href: "/tools/ocr-scanner", label: "Scan to text", art: loupe } },
  {
    stack: [
      { href: "/tools/unit-converter", label: "Convert units", art: foldingRule, pegs: [[105, 52]] },
      { href: "/tools/media-toolkit/video-compressor", label: "Shrink video", art: clamp, pegs: [[72, 39], [222, 39]] },
    ],
  },
  { wide: true, upright: { href: "/tools/color-tools", label: "Pick colors", art: brush } },
  { wide: true, upright: { href: "/tools/sign-pdf", label: "Sign PDFs", art: pencil } },
];

/** A brass peg seen end on. */
function Peg({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="4.5" fill={u("brass-x")} {...edge} />
      <circle cx={x - 1.2} cy={y - 1.4} r="1.3" fill="#fff3cf" />
    </>
  );
}

function Hung({ tool, upright = false }: { tool: WallTool; upright?: boolean }) {
  return (
    <Link
      href={tool.href}
      className="hook-tool flex flex-col items-center gap-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-brass"
    >
      <svg viewBox={upright ? "0 0 120 250" : "0 0 270 112"} className="h-auto w-full overflow-visible" aria-hidden="true">
        {tool.art !== loupe && <g className="tool-outline">{tool.art}</g>}
        <g className={cn("tool-body", !upright && "tool-body-long")}>{tool.art}</g>
        {(tool.pegs ?? [[60, 9]]).map(([x, y]) => (
          <Peg key={x} x={x} y={y} />
        ))}
      </svg>
      <span className="tool-label rounded-sm bg-board px-1.5 text-center text-xs font-medium sm:text-sm">{tool.label}</span>
    </Link>
  );
}

export function Pegboard() {
  return (
    <div className="pegboard relative p-3 sm:p-5">
      <Materials />
      <ul className="grid grid-cols-4 gap-x-3 gap-y-5 sm:gap-x-5 2xl:grid-cols-6">
        {WALL.map((slot) => {
          const tools = "stack" in slot ? slot.stack : [slot.upright];
          return (
            <li key={tools[0].href} className={cn("stack" in slot && "col-span-2", slot.wide && "hidden 2xl:block")}>
              {"stack" in slot ? (
                <div className="flex h-full flex-col justify-between gap-2">
                  {tools.map((tool) => (
                    <Hung key={tool.href} tool={tool} />
                  ))}
                </div>
              ) : (
                <Hung tool={slot.upright} upright />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
