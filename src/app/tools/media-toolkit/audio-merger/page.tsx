import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { AudioMergerLoader } from "./_components/audio-merger-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function AudioMergerPage() {
  return <MediaToolPage content={CONTENT} tool={<AudioMergerLoader />} />;
}
