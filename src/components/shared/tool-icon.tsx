import type { ComponentType, CSSProperties } from "react";
import {
  ArrowLeftRight, Atom, AudioLines, Bike, Binary, Bot, Braces, Calculator, Clapperboard, Combine,
  Crop, Diff, Eclipse, FileArchive, FileImage, FilePen, FileStack, FileText, FileUser, Film, Fingerprint,
  GitBranch, Globe, Images, KeyRound, Landmark, LayoutGrid, LineChart, Merge, Minimize2, Music,
  NotebookPen, Orbit, Palette, Percent, QrCode, Radiation, Receipt, Regex, Ruler, Satellite, Scaling, ScanText,
  Scissors, ScissorsLineDashed, Split, Subtitles, Tags, Telescope, TextCursorInput, Timer, Video, Wrench,
} from "lucide-react";
import type { ToolCategoryId } from "@/types";
import { cn } from "@/lib/utils";

/** Lucide icons by the name stored on TOOLS, SIMULATORS and ADVENTURES entries. */
const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  ArrowLeftRight, Atom, AudioLines, Bike, Binary, Bot, Braces, Calculator, Clapperboard, Combine,
  Crop, Diff, Eclipse, FileArchive, FileImage, FilePen, FileStack, FileText, FileUser, Film, Fingerprint,
  GitBranch, Globe, Images, KeyRound, Landmark, LayoutGrid, LineChart, Merge, Minimize2, Music,
  NotebookPen, Orbit, Palette, Percent, QrCode, Radiation, Receipt, Regex, Ruler, Satellite, Scaling, ScanText,
  Scissors, ScissorsLineDashed, Split, Subtitles, Tags, Telescope, TextCursorInput, Timer, Video,
};

interface ToolIconProps {
  icon: string;
  /** Sets the tint. Without it the brand color is used. */
  category?: ToolCategoryId;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: "size-8 rounded-md [&>svg]:size-4",
  md: "size-10 rounded-lg [&>svg]:size-5",
  lg: "size-14 rounded-xl [&>svg]:size-7",
};

/** A tool's icon on a tile tinted with its category color. */
export function ToolIcon({ icon, category, size = "md", className }: ToolIconProps) {
  const Icon = ICONS[icon] ?? Wrench;
  const tint = { "--tint": category ? `var(--cat-${category})` : "var(--brand)" } as CSSProperties;
  return (
    <span
      aria-hidden="true"
      style={tint}
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-(--tint)/12 text-(--tint)",
        SIZES[size],
        className,
      )}
    >
      <Icon />
    </span>
  );
}
