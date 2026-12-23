import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { AudioTrimmerLoader } from "./_components/audio-trimmer-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function AudioTrimmerPage() {
  return <MediaToolPage content={CONTENT} tool={<AudioTrimmerLoader />} />;
}
