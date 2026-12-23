import type { Tool, ToolCategory, ToolCategoryId } from "@/types";

/** Directory sections, in display order. Colors live in globals.css as --cat-<id>. */
export const TOOL_CATEGORIES: ToolCategory[] = [
  { id: "pdf", name: "PDF and scanning", blurb: "Join, split, shrink, reorder and sign PDFs, or turn a scan into text you can edit." },
  { id: "business", name: "Business and career", blurb: "Make the paperwork of running a business or finding a job, with a live preview as you type." },
  { id: "image", name: "Images", blurb: "Change the size, shape or format of photos, one at a time or in batches, and work with colors." },
  { id: "media", name: "Audio and video", blurb: "Record your screen, then cut, convert and compress sound and video on your own computer." },
  { id: "calculator", name: "Calculators", blurb: "Work out graphs, units, loan payments, percentages and dates without opening a spreadsheet." },
  { id: "text", name: "Text and developer", blurb: "Small jobs for writers and developers: format, compare, encode, count and generate." },
];

/**
 * Canonical list of tools. Single source of truth for the homepage, the /tools
 * directory, search, related tools and the sitemap: add an entry here and the
 * tool appears in all of them.
 */
export const TOOLS: Tool[] = [
  {
    name: "Merge PDF",
    slug: "merge-pdf",
    description:
      "Combine PDF files into one in the order you choose, with page previews and page ranges.",
    short: "Join files in any order",
    category: "pdf",
    icon: "Merge",
    paidAlternative: "Adobe Acrobat",
    keywords: ["combine pdf", "join pdf"],
  },
  {
    name: "Split PDF",
    slug: "split-pdf",
    description:
      "Split a PDF by page ranges, every few pages, or into single pages, and download the parts as a ZIP.",
    short: "Break one file into several",
    category: "pdf",
    icon: "Split",
    paidAlternative: "Adobe Acrobat",
    keywords: ["extract pages", "separate pdf"],
  },
  {
    name: "Organize PDF",
    slug: "organize-pdf",
    description:
      "Reorder, rotate, delete and duplicate PDF pages, and add page numbers or a watermark.",
    short: "Reorder, rotate, delete and number pages",
    category: "pdf",
    icon: "FileStack",
    paidAlternative: "Adobe Acrobat",
    keywords: ["rotate pdf", "delete pages", "page numbers", "watermark"],
  },
  {
    name: "Compress PDF",
    slug: "compress-pdf",
    description:
      "Reduce the size of a PDF for email and upload limits, with a before-and-after comparison.",
    short: "Get under an upload limit",
    category: "pdf",
    icon: "FileArchive",
    paidAlternative: "Adobe Acrobat",
    keywords: ["reduce pdf size", "shrink pdf"],
  },
  {
    name: "Sign PDF",
    slug: "sign-pdf",
    description:
      "Draw, type or upload a signature and place it on a PDF, along with text, dates and check marks.",
    short: "Add a signature, dates and text",
    category: "pdf",
    icon: "FilePen",
    paidAlternative: "DocuSign",
    keywords: ["esign", "signature", "fill pdf", "annotate"],
  },
  {
    name: "PDF to Image",
    slug: "pdf-to-image",
    description:
      "Turn PDF pages into PNG or JPG images at the resolution you need.",
    short: "Save pages as PNG or JPG",
    category: "pdf",
    icon: "FileImage",
    paidAlternative: "Adobe Acrobat",
    keywords: ["pdf to jpg", "pdf to png"],
  },
  {
    name: "Image to PDF",
    slug: "image-to-pdf",
    description:
      "Combine photos, scans and screenshots into one PDF with page size, margin and fit options.",
    short: "Put photos and scans in one PDF",
    category: "pdf",
    icon: "Images",
    paidAlternative: "Adobe Acrobat",
    keywords: ["jpg to pdf", "png to pdf", "scan"],
  },
  {
    name: "OCR Scanner",
    slug: "ocr-scanner",
    description:
      "Extract text from images and scanned PDFs with browser-based OCR. Export as .txt, .docx, or searchable PDF.",
    short: "Turn scans and photos into editable text",
    category: "pdf",
    icon: "ScanText",
    paidAlternative: "Adobe Acrobat",
    keywords: ["image to text", "scan", "pdf to text"],
  },
  {
    name: "Invoice Generator",
    slug: "invoice-generator",
    description:
      "Create invoices, quotes and receipts with your logo, tax and discounts, a live preview, and instant PDF download.",
    short: "Invoices, quotes and receipts as PDF",
    category: "business",
    icon: "FileText",
    paidAlternative: "FreshBooks",
    keywords: ["bill", "billing", "receipt", "quote"],
  },
  {
    name: "Pay Stub Generator",
    slug: "pay-stub-generator",
    description:
      "Make pay stubs from the hours, earnings and deductions you enter, with year-to-date totals and PDF export.",
    short: "Earnings, deductions and year-to-date totals",
    category: "business",
    icon: "Receipt",
    paidAlternative: "PayStubCreator",
    keywords: ["payslip", "payroll", "paycheck", "salary"],
  },
  {
    name: "Resume Builder",
    slug: "resume-builder",
    description:
      "Write a resume with a live preview, 12 templates, an ATS keyword check, and PDF, Word and text export.",
    short: "Templates, live preview and an ATS check",
    category: "business",
    icon: "FileUser",
    paidAlternative: "Resume.io",
    keywords: ["cv", "job", "curriculum vitae"],
  },
  {
    name: "Flowchart Maker",
    slug: "flowchart-maker",
    description:
      "Create flowcharts, process diagrams, and decision trees with smart connection routing. Export as SVG, PNG, or PDF.",
    short: "Draw process diagrams and decision trees",
    category: "business",
    icon: "GitBranch",
    paidAlternative: "Lucidchart",
    keywords: ["diagram", "process", "org chart", "visio"],
  },
  {
    name: "Image Converter",
    slug: "media-toolkit/image-converter",
    description:
      "Bulk convert images to PNG, JPG or WebP, with quality and resize controls.",
    short: "Convert batches to PNG, JPG or WebP",
    category: "image",
    icon: "Images",
    paidAlternative: "Photoshop",
    keywords: ["png to jpg", "webp", "avif", "photo"],
  },
  {
    name: "Image Resizer",
    slug: "image-resizer",
    description:
      "Resize and compress images in batches by pixels, percentage or target file size.",
    short: "Resize or compress a whole batch",
    category: "image",
    icon: "Scaling",
    paidAlternative: "Photoshop",
    keywords: ["compress image", "shrink photo", "reduce image size"],
  },
  {
    name: "Image Cropper",
    slug: "image-cropper",
    description:
      "Crop, rotate and flip images freehand or to social media, passport and print ratios.",
    short: "Crop, rotate and flip to any ratio",
    category: "image",
    icon: "Crop",
    paidAlternative: "Photoshop",
    keywords: ["crop photo", "rotate", "circle crop", "passport photo"],
  },
  {
    name: "Color Picker and Contrast Checker",
    slug: "color-tools",
    description:
      "Pick colors from an image or by hand, convert between HEX, RGB, HSL and OKLCH, build palettes and check WCAG contrast.",
    short: "Pick, convert and check color contrast",
    category: "image",
    icon: "Palette",
    paidAlternative: "Adobe Color",
    keywords: ["hex", "rgb", "hsl", "palette", "wcag", "accessibility"],
  },
  {
    name: "Screen Recorder",
    slug: "screen-recorder",
    description:
      "Record your screen, window, or tab with a webcam picture-in-picture overlay. Trim and export as WebM, MP4, or GIF.",
    short: "Capture your screen with a webcam bubble",
    category: "media",
    icon: "Video",
    paidAlternative: "Loom",
    keywords: ["capture", "webcam", "gif", "screencast"],
  },
  {
    name: "Audio Editor",
    slug: "audio-editor",
    description:
      "Edit, trim, merge, and convert audio files with a visual waveform editor. Export as MP3, WAV, M4A, OGG, or FLAC.",
    short: "Cut, fade and add effects on a waveform",
    category: "media",
    icon: "AudioLines",
    paidAlternative: "Adobe Audition",
    keywords: ["sound", "waveform", "audacity", "mp3", "record"],
  },
  {
    name: "Video Compressor",
    slug: "media-toolkit/video-compressor",
    description:
      "Reduce video file size to a target such as 10 MB or 25 MB, or by quality. H.264 encoding right in your browser.",
    short: "Make a video small enough to send",
    category: "media",
    icon: "Minimize2",
    paidAlternative: "Adobe Media Encoder",
    keywords: ["reduce", "shrink", "mp4", "handbrake"],
  },
  {
    name: "Video Converter",
    slug: "media-toolkit/video-converter",
    description:
      "Convert between MP4, WebM, MOV, MKV, AVI, and GIF. No uploads, no watermarks.",
    short: "Switch between MP4, WebM, MOV, AVI and GIF",
    category: "media",
    icon: "Film",
    paidAlternative: "Adobe Media Encoder",
    keywords: ["mov to mp4", "video to gif", "webm"],
  },
  {
    name: "Video Trimmer",
    slug: "media-toolkit/video-trimmer",
    description:
      "Quick-cut video clips without re-encoding the entire file. Fast stream copy mode.",
    short: "Cut a clip without losing quality",
    category: "media",
    icon: "ScissorsLineDashed",
    paidAlternative: "Adobe Premiere Pro",
    keywords: ["cut video", "clip", "shorten"],
  },
  {
    name: "Audio Converter",
    slug: "media-toolkit/audio-converter",
    description:
      "Convert between MP3, M4A, WAV, OGG, FLAC, and more. Single file or batch mode.",
    short: "MP3, M4A, WAV, OGG and FLAC, in batches",
    category: "media",
    icon: "ArrowLeftRight",
    paidAlternative: "Adobe Media Encoder",
    keywords: ["wav to mp3", "m4a to mp3", "flac"],
  },
  {
    name: "Audio Trimmer",
    slug: "media-toolkit/audio-trimmer",
    description:
      "Trim audio files or split them by time markers. Quick and precise cuts.",
    short: "Trim one clip or split at markers",
    category: "media",
    icon: "Scissors",
    paidAlternative: "Adobe Audition",
    keywords: ["cut audio", "ringtone", "split audio"],
  },
  {
    name: "Audio Merger",
    slug: "media-toolkit/audio-merger",
    description:
      "Combine multiple audio files into a single file. Perfect for audiobooks, podcast compilations, and music playlists.",
    short: "Join files into one, with chapters",
    category: "media",
    icon: "Combine",
    paidAlternative: "Adobe Audition",
    keywords: ["join audio", "audiobook", "m4b", "chapters"],
  },
  {
    name: "Audio Extractor",
    slug: "media-toolkit/audio-extractor",
    description:
      "Extract audio tracks from video files. Convert to MP3, M4A, WAV, OGG, or FLAC.",
    short: "Pull the soundtrack out of a video",
    category: "media",
    icon: "Music",
    paidAlternative: "Adobe Media Encoder",
    keywords: ["video to mp3", "mp4 to mp3", "soundtrack"],
  },
  {
    name: "Subtitle Extractor",
    slug: "media-toolkit/subtitle-extractor",
    description:
      "Pull embedded subtitle tracks from MKV, MP4, and other video containers.",
    short: "Save embedded subtitles as SRT or VTT",
    category: "media",
    icon: "Subtitles",
    keywords: ["srt", "captions", "mkv", "vtt"],
  },
  {
    name: "Metadata Editor",
    slug: "media-toolkit/metadata-editor",
    description:
      "View, edit, and strip metadata tags from audio and video files.",
    short: "Edit or strip tags on audio and video",
    category: "media",
    icon: "Tags",
    keywords: ["id3", "mp3 tags", "cover art", "remove metadata"],
  },
  {
    name: "Graphing Calculator",
    slug: "graphing-calculator",
    description:
      "Plot functions, run statistics, solve matrices, and compute distributions, with an optional keypad laid out like a TI-84.",
    short: "Plots, statistics and matrices, TI-84 style",
    category: "calculator",
    icon: "LineChart",
    paidAlternative: "TI-84 Plus",
    keywords: ["ti-84", "plot", "math", "statistics", "matrix"],
  },
  {
    name: "Unit Converter",
    slug: "unit-converter",
    description:
      "Convert between 250 units in 24 categories: length, weight and temperature, plus engineering units like viscosity, torque and thermal conductivity.",
    short: "Everyday and engineering units, 24 categories",
    category: "calculator",
    icon: "Ruler",
    paidAlternative: "Wolfram Alpha",
    keywords: ["metric", "imperial", "cm to inches", "kg to lbs", "measurement"],
  },
  {
    name: "Loan Calculator",
    slug: "loan-calculator",
    description:
      "Work out mortgage, car and personal loan payments with extra payments and a full payoff schedule.",
    short: "Payments, interest and payoff schedule",
    category: "calculator",
    icon: "Landmark",
    keywords: ["mortgage", "car loan", "amortization", "interest"],
  },
  {
    name: "Percentage Calculator",
    slug: "percentage-calculator",
    description:
      "Solve percent-of, percent change, discount, tip, markup and margin problems with the steps shown.",
    short: "Discounts, tips, change and margin",
    category: "calculator",
    icon: "Percent",
    keywords: ["percent", "discount", "tip", "markup", "margin"],
  },
  {
    name: "Date Calculator",
    slug: "date-calculator",
    description:
      "Count days between dates, add or subtract time, count business days and work out an exact age.",
    short: "Days between dates, deadlines and age",
    category: "calculator",
    icon: "Timer",
    keywords: ["days between", "age calculator", "business days", "countdown"],
  },
  {
    name: "QR Code Generator",
    slug: "qr-code-generator",
    description:
      "Create QR codes for links, Wi-Fi, contacts and more, with colors and a logo. Download as PNG or SVG.",
    short: "Links, Wi-Fi and contacts, as PNG or SVG",
    category: "text",
    icon: "QrCode",
    paidAlternative: "QR Code Generator Pro",
    keywords: ["qr", "barcode", "wifi"],
  },
  {
    name: "Password Generator",
    slug: "password-generator",
    description:
      "Generate strong random passwords, passphrases, PINs and UUIDs using your browser's secure random source.",
    short: "Passwords, passphrases, PINs and UUIDs",
    category: "text",
    icon: "KeyRound",
    paidAlternative: "1Password",
    keywords: ["passphrase", "random", "pin", "uuid", "guid"],
  },
  {
    name: "Word Counter",
    slug: "word-counter",
    description:
      "Count words, characters, sentences and reading time, check keyword use, and clean up or change the case of text.",
    short: "Counts, reading time and case changes",
    category: "text",
    icon: "TextCursorInput",
    keywords: ["character count", "case converter", "reading time", "lorem ipsum"],
  },
  {
    name: "Markdown Editor",
    slug: "markdown-editor",
    description:
      "Write Markdown with a live preview, then export as Markdown, HTML or PDF.",
    short: "Write with a live preview and export",
    category: "text",
    icon: "NotebookPen",
    paidAlternative: "Typora",
    keywords: ["md", "notes", "readme", "html"],
  },
  {
    name: "Text Compare",
    slug: "text-compare",
    description:
      "Compare two pieces of text or code and see every added, removed and changed word.",
    short: "See what changed between two versions",
    category: "text",
    icon: "Diff",
    paidAlternative: "Beyond Compare",
    keywords: ["diff", "difference", "compare files"],
  },
  {
    name: "JSON Formatter",
    slug: "json-formatter",
    description:
      "Format, validate, minify and explore JSON, and convert it to and from YAML and CSV.",
    short: "Format, validate and convert to YAML or CSV",
    category: "text",
    icon: "Braces",
    keywords: ["json validator", "csv to json", "yaml", "beautify"],
  },
  {
    name: "Encoder and Decoder",
    slug: "encoder-decoder",
    description:
      "Encode and decode Base64, URLs, HTML entities, hex and JWTs, and convert Unix timestamps.",
    short: "Base64, URL, HTML, JWT and timestamps",
    category: "text",
    icon: "Binary",
    keywords: ["base64", "url encode", "jwt", "unix timestamp", "epoch"],
  },
  {
    name: "Hash Generator",
    slug: "hash-generator",
    description:
      "Create and check MD5, SHA-1, SHA-256 and SHA-512 hashes of text and files, plus HMAC.",
    short: "MD5 and SHA checksums for text and files",
    category: "text",
    icon: "Fingerprint",
    keywords: ["md5", "sha256", "checksum", "hmac"],
  },
  {
    name: "Regex Tester",
    slug: "regex-tester",
    description:
      "Test JavaScript regular expressions with live highlighting, capture groups, replacement and a plain-English explanation.",
    short: "Live matches, groups and replacement",
    category: "text",
    icon: "Regex",
    paidAlternative: "RegexBuddy",
    keywords: ["regular expression", "regexp", "pattern"],
  },
];

export function getTool(slug: string): Tool | undefined {
  return TOOLS.find((tool) => tool.slug === slug);
}

export function getToolsByCategory(category: ToolCategoryId): Tool[] {
  return TOOLS.filter((tool) => tool.category === category);
}

/** Up to `count` other tools, same category first. */
export function getRelatedTools(slug: string, count = 6): Tool[] {
  const current = getTool(slug);
  const others = TOOLS.filter((tool) => tool.slug !== slug);
  if (!current) return others.slice(0, count);
  const index = TOOLS.indexOf(current);
  const rotate = (list: Tool[]) => {
    const start = list.findIndex((tool) => TOOLS.indexOf(tool) > index);
    return start > 0 ? [...list.slice(start), ...list.slice(0, start)] : list;
  };
  const same = rotate(others.filter((tool) => tool.category === current.category));
  const rest = rotate(others.filter((tool) => tool.category !== current.category));
  return [...same, ...rest].slice(0, count);
}
