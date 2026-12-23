import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { AudioConverterLoader } from "./_components/audio-converter-loader";

const toolConfig = {
  name: "Audio Converter",
  description:
    "Convert audio files between MP3, M4A, WAV, OGG, and FLAC. Single file or batch mode, with configurable bitrate.",
  slug: "media-toolkit/audio-converter",
  paidAlternative: "Adobe Audition",
};

export const metadata = generateToolMetadata(toolConfig);

export default function AudioConverterPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Convert Audio Files",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this audio converter really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No hidden fees, no watermarks, no file size limits, and no sign-up required. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "What audio formats are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Input: MP3, M4A/AAC, WAV, OGG, FLAC, WebM, and any format your browser can decode. Output: MP3, M4A (AAC), WAV, OGG (Vorbis), and FLAC.",
        },
      },
      {
        "@type": "Question",
        name: "Can I convert multiple files at once?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Add multiple files and they'll be converted sequentially to your chosen format. Each file gets its own progress bar and download button.",
        },
      },
      {
        "@type": "Question",
        name: "Do my files get uploaded to a server?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. Everything runs client-side using ffmpeg.wasm (WebAssembly). Your files never leave your device — no uploads, no servers, no accounts.",
        },
      },
      {
        "@type": "Question",
        name: "What's the difference between lossy and lossless formats?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Lossy formats (MP3, M4A, OGG) compress audio by discarding data the human ear is less likely to notice, producing smaller files. Lossless formats (WAV, FLAC) preserve the original audio perfectly but produce larger files. FLAC compresses losslessly (smaller than WAV), while WAV is uncompressed.",
        },
      },
      {
        "@type": "Question",
        name: "What bitrate should I use?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "For speech (podcasts, audiobooks), 64-128 kbps is sufficient. For music, 192-320 kbps provides good quality. 320 kbps is the maximum for MP3 and is virtually indistinguishable from lossless for most listeners. Lossless formats (WAV, FLAC) ignore the bitrate setting.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/audio-converter"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Audio Converter" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Audio Converter — MP3, M4A, WAV, OGG, FLAC
        </>
      }
      intro={
        <>
          Convert audio files between formats — a free alternative to Adobe
          Audition. No sign-up required.
        </>
      }
      tool={<AudioConverterLoader />}
      summary={
        <>
          Convert audio files between MP3, M4A, WAV, OGG, FLAC, and AAC formats
          with configurable quality and bitrate — single file or batch, all in
          your browser via ffmpeg.wasm. No upload, no account, no per-file fee. A
          free alternative to dBpoweramp and Fre:ac for format conversion without
          installing a desktop transcoder.
        </>
      }
      features={[
        {
          title: <>5 Output Formats</>,
          body: (
            <>
              Convert to MP3, M4A (AAC), WAV, OGG (Vorbis), or FLAC with
              configurable bitrate from 64 to 320 kbps.
            </>
          ),
        },
        {
          title: <>Batch Conversion</>,
          body: (
            <>
              Add multiple files and convert them all to the same format. Each
              file converts independently with its own progress and download.
            </>
          ),
        },
        {
          title: <>Lossy & Lossless</>,
          body: (
            <>
              Choose lossy (MP3, M4A, OGG) for smaller files or lossless (WAV,
              FLAC) for perfect quality. FLAC compresses without losing data.
            </>
          ),
        },
        {
          title: <>100% Private</>,
          body: (
            <>
              All processing happens in your browser using WebAssembly. Your
              files never leave your device — no uploads, no servers.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
