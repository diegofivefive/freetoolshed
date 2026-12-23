import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { AudioTrimmerLoader } from "./_components/audio-trimmer-loader";

const toolConfig = {
  name: "Audio Trimmer",
  description:
    "Trim audio files to a specific time range or split them at multiple time markers. Stream copy for instant cuts.",
  slug: "media-toolkit/audio-trimmer",
  paidAlternative: "Adobe Audition",
};

export const metadata = generateToolMetadata(toolConfig);

export default function AudioTrimmerPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Trim Audio",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this audio trimmer free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No watermarks, no sign-up, no file limits. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "How is this different from the Audio Editor?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The Audio Editor is a full waveform-based editor with effects, undo/redo, and visual selection. The Audio Trimmer is for quick, precise cuts using time stamps — no waveform needed. It uses stream copy (no re-encoding) so cuts are instant.",
        },
      },
      {
        "@type": "Question",
        name: "Can I split an audio file into multiple parts?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Switch to Split mode, add time markers where you want to cut, and the file will be split into multiple segments. Each segment downloads separately.",
        },
      },
      {
        "@type": "Question",
        name: "Does trimming re-encode the audio?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. The trimmer uses ffmpeg's stream copy mode (-c copy), which cuts without re-encoding. This means trimming is nearly instant and preserves the original audio quality exactly. The only caveat is that cuts may not be frame-accurate on some compressed formats.",
        },
      },
      {
        "@type": "Question",
        name: "What time formats can I enter?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "You can enter time as seconds (90), minutes:seconds (1:30), or hours:minutes:seconds (1:02:30). Decimal seconds are also supported (90.5).",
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
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/audio-trimmer"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Audio Trimmer" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Audio Trimmer — Cut & Split Audio Files
        </>
      }
      intro={
        <>
          Trim audio to a time range or split into segments — a free alternative
          to Adobe Audition. No sign-up, no re-encoding.
        </>
      }
      tool={<AudioTrimmerLoader />}
      summary={
        <>
          Trim audio files to a specific range or split them at precise time
          markers — drag the in/out handles on a visual waveform and export the
          result. Works on MP3, M4A, WAV, OGG, and FLAC, all in your browser via
          ffmpeg.wasm. A free alternative to Audacity and Adobe Audition for
          one-off trims without a desktop install.
        </>
      }
      features={[
        {
          title: <>Instant Cuts</>,
          body: (
            <>
              Uses stream copy — no re-encoding means near-instant trimming
              with zero quality loss. Cut a 2-hour audiobook in seconds.
            </>
          ),
        },
        {
          title: <>Trim or Split</>,
          body: (
            <>
              Trim mode extracts a single segment. Split mode cuts at multiple
              time markers, producing separate files for each part.
            </>
          ),
        },
        {
          title: <>Flexible Time Input</>,
          body: (
            <>
              Enter time as seconds (90), MM:SS (1:30), or HH:MM:SS (1:02:30).
              Decimal seconds supported for precise cuts.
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
