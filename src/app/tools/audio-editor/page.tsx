import Link from "next/link";
import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { generateFaqJsonLd, ToolContent } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { AudioEditorLoader } from "./_components/audio-editor-loader";
import { FAQS, HOW_TO_STEPS, LIMITS } from "./_components/content";

const toolConfig = {
  name: "Audio Editor",
  description:
    "Trim, join and clean up audio on a waveform, add fades and other effects, and save as MP3, WAV, M4A, OGG or FLAC.",
  slug: "audio-editor",
  paidAlternative: "Adobe Audition",
};

export const metadata = generateToolMetadata(toolConfig);

export default function AudioEditorPage() {
  return (
    <ToolPage
      slug={toolConfig.slug}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateFaqJsonLd(FAQS),
        generateHowToJsonLd({ name: "How to trim an audio file", slug: toolConfig.slug, steps: HOW_TO_STEPS }),
      ]}
      title="Free audio editor"
      intro="Trim, join, clean up and convert audio on a waveform. A free alternative to Adobe Audition for quick jobs."
      tool={<AudioEditorLoader />}
      summary="Open a file or record one, select a part, and trim, delete, fade or improve it. Effects can be heard before you apply them, and every step can be undone."
      features={[
        { title: "Exact cuts", body: "Zoom in to single milliseconds, drag the edges of a selection or type the times." },
        { title: "Effects you can preview", body: "Volume, normalize, fades, noise reduction, speed, equalizer, compressor and reverse." },
        { title: "Join and rearrange", body: "Add files or recordings to the end, then cut, copy and paste parts." },
        { title: "Five formats", body: "Save the whole track or just the selection as MP3, WAV, M4A, OGG or FLAC." },
      ]}
    >
      <ToolContent howToTitle="How to trim an audio file" steps={HOW_TO_STEPS} limits={LIMITS} faqs={FAQS}>
        <p className="max-w-3xl text-muted-foreground">
          Is the sound inside a video? Record or trim the picture with the{" "}
          <Link href="/tools/screen-recorder" className="text-brand underline underline-offset-4">
            screen recorder
          </Link>
          , or find more converters in the{" "}
          <Link href="/tools/media-toolkit" className="text-brand underline underline-offset-4">
            media toolkit
          </Link>
          .
        </p>
      </ToolContent>
    </ToolPage>
  );
}
