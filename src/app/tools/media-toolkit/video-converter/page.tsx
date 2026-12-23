import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { VideoConverterLoader } from "./_components/video-converter-loader";

const toolConfig = {
  name: "Video Converter",
  description:
    "Convert videos between MP4, WebM, MOV, AVI, and GIF. Browser-based, no uploads, no sign-up.",
  slug: "media-toolkit/video-converter",
  paidAlternative: "Adobe Media Encoder",
};

export const metadata = generateToolMetadata(toolConfig);

export default function VideoConverterPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Convert Video Files",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this video converter really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No watermarks, no file size limits, no sign-up required. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "What video formats can I convert between?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Input: MP4, WebM, MOV, AVI, MKV, and most formats ffmpeg supports. Output: MP4 (H.264), WebM (VP8), AVI (MPEG-4), and GIF. Output is always re-encoded to the target format's native codec.",
        },
      },
      {
        "@type": "Question",
        name: "Can I convert a video to GIF?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Select GIF as the output format. GIFs are capped at 12 fps and 720p width for reasonable file sizes. The palette is optimized per-frame for the best quality. For longer videos, expect large GIF files — GIF is best for short clips.",
        },
      },
      {
        "@type": "Question",
        name: "Do my videos get uploaded?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. Everything runs client-side using ffmpeg.wasm (WebAssembly). Your video never leaves your device — no uploads, no servers, no cloud processing.",
        },
      },
      {
        "@type": "Question",
        name: "Why is conversion slow?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Video transcoding runs in single-threaded WebAssembly, which is slower than native desktop software. A 1-minute video typically takes 2-5 minutes. The trade-off is complete privacy — your video stays on your device.",
        },
      },
      {
        "@type": "Question",
        name: "What's the difference between this and the Video Compressor?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "The Video Compressor reduces file size while keeping the MP4 format, with fine-tuned CRF and resolution controls. The Video Converter changes the container format (MP4 to WebM, to GIF, etc.). Use the compressor to shrink MP4s, the converter to change formats.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/video-converter"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Video Converter" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Video Converter — MP4, WebM, AVI, GIF
        </>
      }
      intro={
        <>
          Convert videos between formats right in your browser — a free
          alternative to Adobe Media Encoder. No sign-up, no uploads.
        </>
      }
      tool={<VideoConverterLoader />}
      summary={
        <>
          Convert video between MP4, WebM, MOV, AVI, MKV, and GIF — with
          configurable container, codec, and quality. Runs entirely in your
          browser via ffmpeg.wasm with no upload, no account, no time cap. A free
          alternative to HandBrake and CloudConvert for format conversion without
          a desktop install or third-party server.
        </>
      }
      features={[
        {
          title: <>4 Output Formats</>,
          body: (
            <>
              Convert to MP4 (H.264), WebM (VP8), AVI (MPEG-4), or GIF.
              Each format uses its optimal codec automatically.
            </>
          ),
        },
        {
          title: <>Video to GIF</>,
          body: (
            <>
              Convert video clips to optimized GIFs with palette generation.
              Capped at 12 fps and 720p for reasonable file sizes.
            </>
          ),
        },
        {
          title: <>Batch Conversion</>,
          body: (
            <>
              Add multiple videos and convert them all to the same format.
              Each file converts independently with its own download.
            </>
          ),
        },
        {
          title: <>100% Private</>,
          body: (
            <>
              All processing happens in your browser using WebAssembly. Your
              videos never leave your device — no uploads, no servers.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
