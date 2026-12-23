import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { VideoConverterLoader } from "./_components/video-converter-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function VideoConverterPage() {
  return <MediaToolPage content={CONTENT} tool={<VideoConverterLoader />} />;
}
