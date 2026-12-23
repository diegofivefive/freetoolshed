import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { VideoCompressorLoader } from "./_components/video-compressor-loader";

const toolConfig = {
  name: "Video Compressor",
  description:
    "Reduce video file size with quality presets or custom CRF. H.264 encoding in your browser — no uploads.",
  slug: "media-toolkit/video-compressor",
  paidAlternative: "HandBrake",
};

export const metadata = generateToolMetadata(toolConfig);

export default function VideoCompressorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Compress a Video",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this video compressor really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No watermarks, no file size limits, no sign-up required. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "Do my videos get uploaded to a server?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. Everything runs client-side using ffmpeg.wasm (WebAssembly). Your video never leaves your device — no uploads, no servers, no cloud processing.",
        },
      },
      {
        "@type": "Question",
        name: "Why is compression slow?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Video encoding runs in single-threaded WebAssembly, which is slower than native desktop software. A 1-minute 1080p video typically takes 2-5 minutes to compress. Longer or higher-resolution videos take proportionally longer. The trade-off is privacy — your video never leaves your browser.",
        },
      },
      {
        "@type": "Question",
        name: "What is CRF?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "CRF (Constant Rate Factor) controls the quality-to-size trade-off. Lower values mean higher quality and larger files. 18 is visually lossless, 23 is the ffmpeg default (good balance), and 28+ gives aggressive compression with noticeable quality loss.",
        },
      },
      {
        "@type": "Question",
        name: "What video formats are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Input: MP4, WebM, MOV, AVI, MKV, and most formats ffmpeg can decode. Output is always MP4 (H.264 + AAC) for maximum compatibility across devices and platforms.",
        },
      },
      {
        "@type": "Question",
        name: "Can I also reduce the resolution?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Choose a maximum height (1080p, 720p, 480p, 360p) to downscale the video while maintaining aspect ratio. Downscaling combined with CRF compression can dramatically reduce file size.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="media-toolkit/video-compressor"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Video Compressor" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Video Compressor — Reduce File Size Online
        </>
      }
      intro={
        <>
          Compress videos with H.264 encoding right in your browser — a free
          alternative to HandBrake. No sign-up, no uploads.
        </>
      }
      tool={<VideoCompressorLoader />}
      summary={
        <>
          Shrink video file size with quality presets — small, medium, large, or
          custom CRF — while preserving visible quality. Works on MP4, MOV, MKV,
          WebM, and AVI inputs, all in your browser via ffmpeg.wasm. No upload, no
          account, no watermark. A free alternative to HandBrake when you
          don&apos;t want a desktop install, and to Adobe Media Encoder for casual
          compression.
        </>
      }
      features={[
        {
          title: <>Quality Presets</>,
          body: (
            <>
              Choose Small File, Balanced, or High Quality — or set a custom CRF
              value for precise control over the quality/size trade-off.
            </>
          ),
        },
        {
          title: <>Resolution Control</>,
          body: (
            <>
              Optionally downscale to 1080p, 720p, 480p, or 360p while
              maintaining aspect ratio. Great for cutting file size further.
            </>
          ),
        },
        {
          title: <>H.264 + AAC Output</>,
          body: (
            <>
              Output is MP4 with H.264 video and AAC audio — the most
              universally compatible format for web, mobile, and social media.
            </>
          ),
        },
        {
          title: <>100% Private</>,
          body: (
            <>
              All processing happens in your browser using WebAssembly. Your
              video never leaves your device — no uploads, no servers.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
