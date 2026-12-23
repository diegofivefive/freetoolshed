import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { ToolPage } from "@/components/shared/tool-page";
import { SeoContent, HOW_TO_STEPS } from "./_components/seo-content";
import { MetadataEditorLoader } from "./_components/metadata-editor-loader";

const toolConfig = {
  name: "Metadata Editor",
  description:
    "View, edit, and strip metadata from audio and video files. Edit MP3 tags, remove personal data, and inspect file properties.",
  slug: "media-toolkit/metadata-editor",
  paidAlternative: "Mp3tag",
};

export const metadata = generateToolMetadata(toolConfig);

export default function MetadataEditorPage() {
  const jsonLd = generateToolJsonLd(toolConfig);
  const howToJsonLd = generateHowToJsonLd({
    name: "How to Edit Media Metadata",
    slug: toolConfig.slug,
    steps: HOW_TO_STEPS,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is this metadata editor free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, completely free. No sign-up, no file limits. There are no ads either.",
        },
      },
      {
        "@type": "Question",
        name: "What file types are supported?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Audio files (MP3, M4A, OGG, FLAC, WAV) and video files (MP4, WebM, MKV, MOV, AVI). Any media file that ffmpeg can read.",
        },
      },
      {
        "@type": "Question",
        name: "Can I edit MP3 ID3 tags?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. You can edit common tags like title, artist, album, year, genre, and track number. Changes are written using stream copy, so the audio is not re-encoded.",
        },
      },
      {
        "@type": "Question",
        name: "Can I strip all metadata from a file?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. The Strip All Metadata feature removes all metadata tags using ffmpeg's -map_metadata -1 flag. This is useful for privacy — removing personal info, location data, or software tags before sharing files.",
        },
      },
      {
        "@type": "Question",
        name: "Does editing metadata re-encode the file?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. Metadata editing uses stream copy (-c copy), so the audio and video data are not re-encoded. Only the container metadata is modified.",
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
      slug="media-toolkit/metadata-editor"
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Tools", href: "/tools" },
        { label: "Media Toolkit", href: "/tools/media-toolkit" },
        { label: "Metadata Editor" },
      ]}
      jsonLd={[jsonLd, faqJsonLd, howToJsonLd]}
      title={
        <>
          Free Metadata Editor — View & Edit Media Tags
        </>
      }
      intro={
        <>
          View, edit, and strip metadata from audio and video files — a free
          alternative to Mp3tag. No sign-up, no re-encoding.
        </>
      }
      tool={<MetadataEditorLoader />}
      summary={
        <>
          Edit ID3 tags on MP3 files and metadata on M4A, FLAC, OGG, and WAV —
          title, artist, album, year, genre, track number, embedded cover art —
          all in your browser. No upload, no account, no per-file fee. A free
          alternative to Mp3tag and MusicBrainz Picard for one-off metadata
          cleanup without installing a desktop tagger.
        </>
      }
      features={[
        {
          title: <>View File Info</>,
          body: (
            <>
              See format, duration, bitrate, streams, and all metadata tags at
              a glance. Works with audio and video files.
            </>
          ),
        },
        {
          title: <>Edit Tags</>,
          body: (
            <>
              Edit title, artist, album, year, genre, and more. Add custom
              metadata fields. Stream copy preserves quality.
            </>
          ),
        },
        {
          title: <>Strip Metadata</>,
          body: (
            <>
              Remove all metadata tags in one click. Great for privacy — strip
              personal info, location data, or software tags.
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
