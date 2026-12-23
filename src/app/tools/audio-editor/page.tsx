import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { AudioEditorLoader } from "./_components/audio-editor-loader";

const toolConfig = {
  name: "Audio Editor",
  description:
    "Trim, cut, and convert audio files online — no install, no sign-up. Works on any device with a browser.",
  slug: "audio-editor",
  paidAlternative: "Adobe Audition",
};

export const metadata = generateToolMetadata(toolConfig);

export default function AudioEditorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Trim Audio Online",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Why use this instead of Audacity?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Audacity is more powerful for advanced work, but it requires a desktop install. This tool is for quick jobs — trim an MP3, cut a clip, convert a format — right in your browser. No download, works on any device, takes under a minute.",
        },
      },
      {
        "@type": "Question",
        name: "How do I trim an MP3 online?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Drop your MP3 onto the editor, click and drag on the waveform to select the section you want, click Crop (or press T), then Download. Takes about 30 seconds.",
        },
      },
      {
        "@type": "Question",
        name: "Can I convert WAV to MP3 online?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Import any WAV file, choose MP3 from the export dropdown, select your bitrate (128–320 kbps), and click Download. The conversion happens in your browser — nothing is uploaded.",
        },
      },
      {
        "@type": "Question",
        name: "Is this audio editor really free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No hidden fees, no premium tiers, and no sign-up required. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "Do I need to install anything?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. It runs entirely in your browser. No 100 MB download, no plugins, no extensions. Open the page and start editing.",
        },
      },
      {
        "@type": "Question",
        name: "What audio formats are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Import: MP3, WAV, OGG, AAC, FLAC, and WebM. Export: WAV (lossless), MP3, or OGG with configurable bitrate.",
        },
      },
      {
        "@type": "Question",
        name: "Is my audio data private?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. All processing happens locally in your browser using the Web Audio API. Your files are never uploaded to any server.",
        },
      },
      {
        "@type": "Question",
        name: "Does it support effects like fade in and fade out?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. Apply fade in, fade out, normalize volume, reverse audio, amplify, and noise reduction — all processed locally in your browser.",
        },
      },
    ],
  };

  return (
    <ToolPage
      slug="audio-editor"
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Trim Audio Online — Free, No Install
        </>
      }
      intro={
        <>
          Need to trim an MP3, cut a WAV, or convert audio formats? Do it right
          here — no downloading Audacity, no Adobe subscription, no sign-up.
          Just drop your file and edit.
        </>
      }
      tool={<AudioEditorLoader />}
      summary={
        <>
          Trim, cut, fade, merge, and convert audio files directly in your browser
          with a visual waveform editor — no install, no upload. Supports MP3, WAV,
          OGG, FLAC, and M4A input; export as WAV, MP3, or OGG. Built for one-off
          edits — trimming a podcast clip, joining tracks, normalizing volume —
          without booting up Audacity or paying for a Creative Cloud subscription.
          A free alternative to Adobe Audition for desktop audio cleanup.
        </>
      }
      features={[
        {
          title: <>No Install, Any Device</>,
          body: (
            <>
              Runs entirely in your browser. Works on Windows, Mac, Linux, and
              Chromebooks — no 100 MB download for a 30-second trim.
            </>
          ),
        },
        {
          title: <>Trim, Cut & Export in Seconds</>,
          body: (
            <>
              Drop an MP3 or WAV, drag to select the part you want, hit trim,
              and download. Most edits take under a minute.
            </>
          ),
        },
        {
          title: <>Convert MP3, WAV, OGG & More</>,
          body: (
            <>
              Import MP3, WAV, OGG, AAC, FLAC, or WebM. Export as WAV
              (lossless), MP3, or OGG with configurable bitrate.
            </>
          ),
        },
        {
          title: <>Your Files Stay Private</>,
          body: (
            <>
              All processing happens locally using the Web Audio API. Nothing is
              uploaded — your audio never leaves your device.
            </>
          ),
        },
      ]}
    >
      <SeoContent />
    </ToolPage>
  );
}
