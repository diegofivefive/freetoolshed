import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { SubtitleExtractorLoader } from "./_components/subtitle-extractor-loader";

const toolConfig = {
  name: "Subtitle Extractor",
  description:
    "Extract subtitle tracks from video files. Export to SRT, ASS, or VTT format. Supports multiple tracks and languages.",
  slug: "media-toolkit/subtitle-extractor",
  paidAlternative: "HandBrake",
};

export const metadata = generateToolMetadata(toolConfig);

export default function SubtitleExtractorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Extract Subtitles",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this subtitle extractor free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No sign-up, no file limits. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "What video formats are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "MP4, MKV, WebM, MOV, and AVI are supported. MKV files are the most common source for embedded subtitles.",
        },
      },
      {
        "@type": "Question",
        name: "What subtitle formats can I export to?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "SRT (SubRip), ASS (Advanced SubStation Alpha), and VTT (WebVTT). SRT is the most widely compatible format.",
        },
      },
      {
        "@type": "Question",
        name: "Can I extract multiple subtitle tracks at once?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. The tool probes the video for all embedded subtitle tracks and lets you extract individual tracks or all of them at once with a single click.",
        },
      },
      {
        "@type": "Question",
        name: "Do my files get uploaded?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. Everything runs client-side using ffmpeg.wasm. Your files never leave your device.",
        },
      },
      {
        "@type": "Question",
        name: "Why were no subtitles found in my video?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Not all videos have embedded subtitle tracks. MP4 files from streaming services often use separate subtitle files or burned-in (hardcoded) subtitles that cannot be extracted. MKV files are the most common format for embedded subtitles.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/subtitle-extractor"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Subtitle Extractor" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Subtitle Extractor — Pull Subtitles from Video
        </>
      }
      intro={
        <>
          Extract embedded subtitle tracks from MKV, MP4, and other video files —
          a free alternative to HandBrake. No sign-up required.
        </>
      }
      tool={<SubtitleExtractorLoader />}
      summary={
        <>
          Extract embedded subtitle tracks from MP4, MKV, MOV, and WebM video
          files — save as SRT, VTT, or ASS — directly in your browser via
          ffmpeg.wasm. Pulls all tracks (multi-language) so you can pick the one
          you need. No upload, no account. A free alternative to Subtitle
          Edit&apos;s import workflow and Premiere Pro&apos;s subtitle export.
        </>
      }
      features={[
        {
          title: <>Auto-Detect Tracks</>,
          body: (
            <>
              Automatically probes the video and lists all embedded subtitle
              tracks with language and codec info.
            </>
          ),
        },
        {
          title: <>3 Output Formats</>,
          body: (
            <>
              Export to SRT, ASS, or WebVTT. SRT is the most widely compatible.
              ASS preserves styling. VTT is for web players.
            </>
          ),
        },
        {
          title: <>Batch Extract</>,
          body: (
            <>
              Extract a single track or all tracks at once. Each track downloads
              as a separate file with language tags.
            </>
          ),
        },
        {
          title: <>100% Private</>,
          body: (
            <>
              All processing happens in your browser using WebAssembly. Your
              files never leave your device.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
