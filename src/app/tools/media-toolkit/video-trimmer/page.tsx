import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { VideoTrimmerLoader } from "./_components/video-trimmer-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function VideoTrimmerPage() {
  return <MediaToolPage content={CONTENT} tool={<VideoTrimmerLoader />} />;
}
