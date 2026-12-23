import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { VideoCompressorLoader } from "./_components/video-compressor-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function VideoCompressorPage() {
  return <MediaToolPage content={CONTENT} tool={<VideoCompressorLoader />} />;
}
