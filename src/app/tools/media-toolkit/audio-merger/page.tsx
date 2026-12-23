import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { AudioMergerLoader } from "./_components/audio-merger-loader";

const toolConfig = {
  name: "Audio Merger",
  description:
    "Combine multiple MP3, M4A, WAV, OGG, or FLAC files into a single audio file with chapter markers. Perfect for audiobooks.",
  slug: "media-toolkit/audio-merger",
  paidAlternative: "Adobe Audition",
};

export const metadata = generateToolMetadata(toolConfig);

export default function AudioMergerPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Merge Audio Files",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this audio merger really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No hidden fees, no premium tiers, no watermarks, and no sign-up required. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "How many files can I merge at once?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "There's no hard file count limit. We've tested with 300+ audiobook chapters successfully. The practical limit is your browser's available memory — for most desktop browsers, that's around 1-2 GB of total input file size.",
        },
      },
      {
        "@type": "Question",
        name: "Can I combine MP3 files into a single M4A?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. You can combine files of any supported format (MP3, M4A, WAV, OGG, FLAC, AAC, WebM) and output to M4A (AAC), MP3, or OGG. The audio is decoded and re-encoded to your chosen format using ffmpeg running locally in your browser.",
        },
      },
      {
        "@type": "Question",
        name: "Does it add chapter markers for audiobooks?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Enable the Chapter Markers toggle and each input file becomes a chapter in the output M4A. Chapter titles are derived from filenames. This makes it easy to navigate between chapters in your audiobook player.",
        },
      },
      {
        "@type": "Question",
        name: "Do my files get uploaded to a server?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. Everything runs client-side using WebAssembly (ffmpeg.wasm). Your files never leave your device. The processing happens entirely in your browser tab — close the tab and the data is gone.",
        },
      },
      {
        "@type": "Question",
        name: "Why is the first merge slow?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The first merge lazy-loads ffmpeg.wasm — about 30 MB of WebAssembly code served from a CDN and cached by your browser. Subsequent merges skip the download and start immediately.",
        },
      },
      {
        "@type": "Question",
        name: "Can I reorder the files before merging?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Drag and drop files in the queue to reorder them, or use the Natural Sort button to automatically sort by filename with proper numeric ordering (Chapter 1, Chapter 2, ... Chapter 10, not Chapter 1, Chapter 10, Chapter 2).",
        },
      },
      {
        "@type": "Question",
        name: "What's the difference between this and the Audio Editor?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The Audio Editor is a single-track DAW for editing one audio file (trim, effects, waveform editing). The Audio Merger is built for batch operations — combining hundreds of files into one with drag-to-reorder and chapter markers. Use the editor for precision work, the merger for bulk operations.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/audio-merger"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Audio Merger" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Audio Merger — Combine MP3s Into One File
        </>
      }
      intro={
        <>
          Merge hundreds of audio files into a single M4A, MP3, or OGG — a free
          alternative to Adobe Audition. No sign-up required.
        </>
      }
      tool={<AudioMergerLoader />}
      summary={
        <>
          Combine MP3, M4A, WAV, OGG, or FLAC files into a single audio file with
          optional chapter markers, all in your browser via ffmpeg.wasm. Built for
          audiobook compilation, podcast stitching, and DJ-set assembly — no
          upload, no account, no track-count limit beyond your browser&apos;s
          memory. A free alternative to Adobe Audition&apos;s batch merge and
          desktop tools like Audacity for one-shot concatenation.
        </>
      }
      features={[
        {
          title: <>Merge 300+ Files</>,
          body: (
            <>
              Drag and drop hundreds of audiobook chapters, podcast episodes, or
              music tracks. Reorder by dragging or auto-sort by filename.
            </>
          ),
        },
        {
          title: <>Chapter Markers</>,
          body: (
            <>
              Each input file becomes a chapter in the output M4A. Navigate your
              audiobook by chapter in any player that supports M4A chapters.
            </>
          ),
        },
        {
          title: <>Multiple Output Formats</>,
          body: (
            <>
              Export as M4A (AAC), MP3, or OGG with configurable bitrate from
              64 kbps to 320 kbps. Mix and match input formats freely.
            </>
          ),
        },
        {
          title: <>100% Private</>,
          body: (
            <>
              All processing happens in your browser using WebAssembly. Your
              files never leave your device — no uploads, no servers, no accounts.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
