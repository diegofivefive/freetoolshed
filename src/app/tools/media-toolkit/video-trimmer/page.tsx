import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { VideoTrimmerLoader } from "./_components/video-trimmer-loader";

const toolConfig = {
  name: "Video Trimmer",
  description:
    "Trim video files to a specific time range or split them at multiple time markers. Stream copy for instant cuts with zero quality loss.",
  slug: "media-toolkit/video-trimmer",
  paidAlternative: "Adobe Premiere Pro",
};

export const metadata = generateToolMetadata(toolConfig);

export default function VideoTrimmerPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Trim a Video",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this video trimmer free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No watermarks, no sign-up, no file limits. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "Does trimming re-encode the video?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. The trimmer uses ffmpeg's stream copy mode (-c copy), which cuts without re-encoding. This means trimming is nearly instant and preserves the original video and audio quality exactly.",
        },
      },
      {
        "@type": "Question",
        name: "Can I split a video into multiple parts?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Switch to Split mode, add time markers where you want to cut, and the video will be split into multiple segments. Each segment downloads separately.",
        },
      },
      {
        "@type": "Question",
        name: "What video formats are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "MP4, WebM, MOV, AVI, and MKV are all supported. The output format matches the input — no format conversion happens during trimming.",
        },
      },
      {
        "@type": "Question",
        name: "Why might the cut not be frame-exact?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Stream copy mode cuts at the nearest keyframe (I-frame), which may be slightly before your requested timestamp. For most videos with keyframes every 1-2 seconds, this is barely noticeable. For frame-exact cuts, re-encoding would be needed.",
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
      slug="media-toolkit/video-trimmer"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Video Trimmer" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Video Trimmer — Cut & Split Video Files
        </>
      }
      intro={
        <>
          Trim videos to a time range or split into segments — a free alternative
          to Adobe Premiere Pro. No sign-up, no re-encoding, no watermarks.
        </>
      }
      tool={<VideoTrimmerLoader />}
      summary={
        <>
          Trim a video to a specific range — drag the in/out handles on a
          thumbnail timeline and export. Works on MP4, MOV, MKV, WebM, and AVI
          inputs, all in your browser via ffmpeg.wasm. A free alternative to Adobe
          Premiere&apos;s bin-and-trim workflow for quick one-off cuts without a
          timeline-editor learning curve.
        </>
      }
      features={[
        {
          title: <>Instant Stream Copy</>,
          body: (
            <>
              No re-encoding means near-instant trimming with zero quality loss.
              Cut a 2-hour movie in seconds, not minutes.
            </>
          ),
        },
        {
          title: <>Trim or Split</>,
          body: (
            <>
              Trim mode extracts a single clip. Split mode cuts at multiple time
              markers, producing separate files for each segment.
            </>
          ),
        },
        {
          title: <>Video Preview</>,
          body: (
            <>
              Preview your video and scrub to the exact timestamp before cutting.
              Verify start and end points visually.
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
