import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { AudioExtractorLoader } from "./_components/audio-extractor-loader";

const toolConfig = {
  name: "Audio Extractor",
  description:
    "Extract audio tracks from video files. Convert to MP3, M4A, WAV, OGG, or FLAC — or keep the original codec.",
  slug: "media-toolkit/audio-extractor",
  paidAlternative: "Adobe Premiere Pro",
};

export const metadata = generateToolMetadata(toolConfig);

export default function AudioExtractorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Extract Audio from a Video",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this audio extractor free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No watermarks, no sign-up, no file limits. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "What video formats are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "MP4, WebM, MOV, AVI, and MKV video files are all supported. The tool works with any video that contains an audio track.",
        },
      },
      {
        "@type": "Question",
        name: "What audio formats can I extract to?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "You can extract to MP3, M4A (AAC), WAV, OGG (Vorbis), or FLAC. You can also keep the original audio codec with stream copy for instant extraction.",
        },
      },
      {
        "@type": "Question",
        name: "Does 'Original' format preserve quality?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Original mode uses stream copy (-c:a copy), which copies the audio data without re-encoding. This is the fastest option and preserves the exact original quality.",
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
      slug="media-toolkit/audio-extractor"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Audio Extractor" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Audio Extractor — Rip Audio from Video
        </>
      }
      intro={
        <>
          Extract audio tracks from any video file — a free alternative to Adobe
          Premiere Pro. No sign-up, no watermarks, no limits.
        </>
      }
      tool={<AudioExtractorLoader />}
      summary={
        <>
          Extract the audio track from any video file — MP4, MOV, MKV, WebM, AVI
          — and save it as MP3, M4A, WAV, OGG, or FLAC. Runs entirely in your
          browser via ffmpeg.wasm with no upload, no account, and no length limit
          beyond browser memory. A free alternative to VLC&apos;s convert/save and
          Adobe Audition&apos;s import-from-video for ripping audio out of a video.
        </>
      }
      features={[
        {
          title: <>Multiple Output Formats</>,
          body: (
            <>
              Extract to MP3, M4A, WAV, OGG, or FLAC. Or keep the original
              codec with zero-loss stream copy.
            </>
          ),
        },
        {
          title: <>Instant Stream Copy</>,
          body: (
            <>
              Original mode copies the audio track without re-encoding —
              near-instant extraction with zero quality loss.
            </>
          ),
        },
        {
          title: <>Quality Control</>,
          body: (
            <>
              Choose bitrate from 64 kbps to 320 kbps for lossy formats.
              Lossless formats (WAV, FLAC) preserve full quality.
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
