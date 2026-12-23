import Link from "next/link";
import { generateToolMetadata, generateToolJsonLd, generateHowToJsonLd } from "@/lib/seo";
import { generateFaqJsonLd, ToolContent } from "@/components/shared/tool-content";
import { ToolPage } from "@/components/shared/tool-page";
import { FAQS, HOW_TO_STEPS, LIMITS } from "./_components/content";
import { ScreenRecorderLoader } from "./_components/screen-recorder-loader";

const toolConfig = {
  name: "Screen Recorder",
  description:
    "Record a tab, window or screen with your microphone and a webcam bubble, then trim it and save as MP4, WebM or GIF.",
  slug: "screen-recorder",
  paidAlternative: "Loom",
};

export const metadata = generateToolMetadata(toolConfig);

export default function ScreenRecorderPage() {
  return (
    <ToolPage
      slug={toolConfig.slug}
      jsonLd={[
        generateToolJsonLd(toolConfig),
        generateFaqJsonLd(FAQS),
        generateHowToJsonLd({ name: "How to record your screen", slug: toolConfig.slug, steps: HOW_TO_STEPS }),
      ]}
      title="Free screen recorder"
      intro="Record a tab, window or screen with your voice and webcam, trim it and download the file. A free alternative to Loom for recordings you want to keep yourself."
      tool={<ScreenRecorderLoader />}
      summary="Everything needed for a walkthrough, bug report or lesson: sound from your microphone and computer, a webcam bubble, pause, trim and export. The recording never leaves your computer."
      features={[
        { title: "Keeps recording in the background", body: "Switch to the tab or app you're showing. The timer stays visible in this tab's title." },
        { title: "Stop sharing without losing it", body: "Ending the share from the browser's own bar finishes the recording like the Stop button does." },
        { title: "Webcam bubble", body: "Any corner, three sizes, round or square. Move it while you record." },
        { title: "Trim and export", body: "Save the original straight away, or convert it to MP4, WebM or GIF on your computer." },
      ]}
    >
      <ToolContent
        howToTitle="How to record your screen"
        steps={HOW_TO_STEPS}
        limits={LIMITS}
        faqs={FAQS}
      >
        <p className="max-w-3xl text-muted-foreground">
          Need more than a trim? Send the downloaded file through the{" "}
          <Link href="/tools/media-toolkit/video-compressor" className="text-brand underline underline-offset-4">
            video compressor
          </Link>{" "}
          to make it smaller, or the{" "}
          <Link href="/tools/media-toolkit/video-trimmer" className="text-brand underline underline-offset-4">
            video trimmer
          </Link>{" "}
          to cut it again.
        </p>
      </ToolContent>
    </ToolPage>
  );
}
