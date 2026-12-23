import type { ReactNode } from "react";
import Link from "next/link";

/**
 * The pegboard: real tools hung on hooks, each a link to its page. Drawings
 * use a 120 x 130 box with the hook at (60, 10), which is also where a tool
 * pivots when you point at it. `wide` tools join the board on large monitors.
 */

const INK = "#1c2547";
const GOLD = "#f9b233";
const PAPER = "#fdfdfb";
const STEEL = "#c3cde6";
const CORAL = "#ff7a6b";
const MINT = "#59d0b0";

const invoice = (
  <>
    <path d="M52 8h16v12H52z" fill={INK} />
    <rect x="24" y="16" width="72" height="100" rx="6" fill={GOLD} />
    <rect x="31" y="26" width="58" height="83" rx="2" fill={PAPER} />
    <path d="M38 38h26M38 48h40M38 58h40M38 68h30" stroke={STEEL} strokeWidth="5" strokeLinecap="round" />
    <path d="M58 90h22" stroke={CORAL} strokeWidth="8" strokeLinecap="round" />
  </>
);

const scissors = (
  <>
    <path d="M52 62 78 124l6-4-22-62z" fill={STEEL} />
    <path d="M68 62 42 124l-6-4 22-62z" fill={PAPER} />
    <circle cx="42" cy="34" r="17" fill="none" stroke={CORAL} strokeWidth="11" />
    <circle cx="78" cy="34" r="17" fill="none" stroke={CORAL} strokeWidth="11" />
    <circle cx="60" cy="65" r="5" fill={INK} />
  </>
);

const magnifier = (
  <>
    <rect x="53" y="12" width="14" height="46" rx="7" fill={GOLD} />
    <circle cx="60" cy="86" r="29" fill="#dff1ff" stroke={INK} strokeWidth="9" />
    <path d="M46 80h28M46 91h18" stroke={INK} strokeWidth="4.5" strokeLinecap="round" opacity="0.65" />
  </>
);

const ruler = (
  <>
    <rect x="42" y="6" width="36" height="118" rx="5" fill={GOLD} />
    <circle cx="60" cy="15" r="4.5" fill={INK} />
    <path
      d="M78 30H62M78 40H69M78 50H62M78 60H69M78 70H62M78 80H69M78 90H62M78 100H69M78 110H62"
      stroke={INK}
      strokeWidth="3.5"
    />
  </>
);

const headphones = (
  <>
    <path d="M24 84V52a36 36 0 0 1 72 0v32" fill="none" stroke={PAPER} strokeWidth="10" />
    <rect x="13" y="70" width="25" height="42" rx="10" fill={CORAL} />
    <rect x="82" y="70" width="25" height="42" rx="10" fill={CORAL} />
  </>
);

const camera = (
  <>
    <path d="M60 8v24" stroke={STEEL} strokeWidth="7" />
    <rect x="12" y="32" width="96" height="72" rx="12" fill={PAPER} />
    <rect x="12" y="32" width="96" height="18" rx="9" fill={MINT} />
    <circle cx="60" cy="74" r="22" fill={INK} />
    <circle cx="60" cy="74" r="11" fill="#6d8cff" />
    <circle cx="95" cy="59" r="4.5" fill={CORAL} />
  </>
);

const calculator = (
  <>
    <rect x="25" y="8" width="70" height="112" rx="10" fill={MINT} />
    <rect x="34" y="20" width="52" height="30" rx="4" fill={INK} />
    <path d="M38 43c10 0 10-17 20-17s12 14 24 8" fill="none" stroke={GOLD} strokeWidth="3.5" />
    {[62, 78, 94].map((y) =>
      [35, 53, 71].map((x) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="14" height="11" rx="3" fill={x === 71 ? GOLD : PAPER} />
      )),
    )}
  </>
);

const clapper = (
  <>
    <rect x="16" y="46" width="88" height="66" rx="7" fill={INK} />
    <path d="M16 24 100 12l3 18-84 13z" fill={PAPER} />
    <path d="m32 22 12-2 5 18-13 2zM58 18l12-2 5 18-13 2zM84 14l12-2 5 18-13 2z" fill={INK} />
    <path d="m51 64 24 14-24 14z" fill={GOLD} />
  </>
);

const badge = (
  <>
    <path d="M50 8h20l-4 24H54z" fill={CORAL} />
    <rect x="22" y="30" width="76" height="88" rx="8" fill={PAPER} />
    <circle cx="60" cy="58" r="13" fill="#6d8cff" />
    <path d="M38 88a22 16 0 0 1 44 0z" fill="#6d8cff" />
    <path d="M38 101h44" stroke={STEEL} strokeWidth="6" strokeLinecap="round" />
  </>
);

const paperclip = (
  <>
    <rect x="36" y="24" width="64" height="86" rx="4" fill={STEEL} transform="rotate(6 60 60)" />
    <rect x="26" y="24" width="64" height="88" rx="4" fill={PAPER} />
    <path d="M38 62h40M38 73h40M38 84h40M38 95h24" stroke={STEEL} strokeWidth="5" strokeLinecap="round" />
    <path d="M52 44V18a8 8 0 0 1 16 0v30a5 5 0 0 1-10 0V24" fill="none" stroke={CORAL} strokeWidth="5" strokeLinecap="round" />
  </>
);

const pen = (
  <>
    <rect x="47" y="8" width="26" height="58" rx="8" fill={INK} />
    <path d="M73 18h7v30" fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round" />
    <rect x="45" y="62" width="30" height="9" rx="2" fill={GOLD} />
    <path d="M47 71h26l-3 24-10 26-10-26z" fill={PAPER} />
    <path d="M60 119V97" stroke={INK} strokeWidth="3" />
    <circle cx="60" cy="94" r="4.5" fill={INK} />
  </>
);

const photo = (
  <>
    <path d="m34 36 26-24 26 24" fill="none" stroke={STEEL} strokeWidth="4" />
    <rect x="12" y="34" width="96" height="78" rx="6" fill={GOLD} />
    <rect x="21" y="43" width="78" height="60" rx="2" fill="#dff1ff" />
    <circle cx="80" cy="58" r="8" fill={CORAL} />
    <path d="m21 103 26-34 19 22 11-12 22 24z" fill={MINT} />
  </>
);

const paintbrush = (
  <>
    <rect x="52" y="8" width="16" height="50" rx="7" fill={GOLD} />
    <rect x="34" y="54" width="52" height="20" rx="4" fill={STEEL} />
    <path d="M36 74h48v38l-8 8-8-10-8 12-8-10-8 8-8-10z" fill={PAPER} />
    <path d="M36 94h48v18l-8 8-8-10-8 12-8-10-8 8-8-10z" fill={CORAL} />
  </>
);

const padlock = (
  <>
    <path d="M38 62V36a22 22 0 0 1 44 0v26" fill="none" stroke={STEEL} strokeWidth="11" />
    <rect x="22" y="56" width="76" height="60" rx="10" fill={GOLD} />
    <circle cx="60" cy="81" r="8" fill={INK} />
    <path d="M60 84v15" stroke={INK} strokeWidth="7" strokeLinecap="round" />
  </>
);

const qrTag = (
  <>
    <path d="M40 8h40l20 22v80a8 8 0 0 1-8 8H28a8 8 0 0 1-8-8V30z" fill={PAPER} />
    <circle cx="60" cy="20" r="5.5" fill={INK} />
    <g fill="none" stroke={INK} strokeWidth="6">
      <path d="M34 42h16v16H34zM70 42h16v16H70zM34 78h16v16H34z" />
    </g>
    <path d="M57 40h6v10h-6zM57 62h8v8h-8zM31 66h12v6H31zM71 68h18v7H71zM60 78h9v9h-9zM75 82h14v6H75zM62 93h10v7H62zM80 93h9v7h-9z" fill={INK} />
  </>
);

const BOARD: { href: string; label: string; art: ReactNode; wide?: boolean }[] = [
  { href: "/tools/invoice-generator", label: "Invoices", art: invoice },
  { href: "/tools/media-toolkit/audio-trimmer", label: "Trim audio", art: scissors },
  { href: "/tools/ocr-scanner", label: "Scan to text", art: magnifier },
  { href: "/tools/merge-pdf", label: "Merge PDFs", art: paperclip, wide: true },
  { href: "/tools/sign-pdf", label: "Sign PDFs", art: pen, wide: true },
  { href: "/tools/screen-recorder", label: "Record screen", art: camera },
  { href: "/tools/unit-converter", label: "Convert units", art: ruler },
  { href: "/tools/resume-builder", label: "Resumes", art: badge },
  { href: "/tools/image-resizer", label: "Resize photos", art: photo, wide: true },
  { href: "/tools/password-generator", label: "Passwords", art: padlock, wide: true },
  { href: "/tools/audio-editor", label: "Edit audio", art: headphones },
  { href: "/tools/graphing-calculator", label: "Graphs", art: calculator },
  { href: "/tools/media-toolkit/video-compressor", label: "Shrink video", art: clapper },
  { href: "/tools/color-tools", label: "Pick colors", art: paintbrush, wide: true },
  { href: "/tools/qr-code-generator", label: "QR codes", art: qrTag, wide: true },
];

export function Pegboard() {
  return (
    <div className="pegboard rounded-3xl p-4 shadow-lg sm:p-6">
      <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:gap-x-4 2xl:grid-cols-5">
        {BOARD.map(({ href, label, art, wide }) => (
          <li key={href} className={wide ? "hidden 2xl:block" : undefined}>
            <Link
              href={href}
              className="hook-tool flex flex-col items-center gap-1.5 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-marigold"
            >
              <svg viewBox="-6 -4 132 138" className="h-auto w-full max-w-32 overflow-visible" aria-hidden="true">
                <g className="tool-outline">{art}</g>
                <g className="tool-body">{art}</g>
                <path d="M60 2v7a4 4 0 0 0 8 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
              </svg>
              <span className="rounded bg-board px-2 text-center text-sm font-medium">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
