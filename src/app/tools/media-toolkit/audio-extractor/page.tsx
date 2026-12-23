import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { AudioExtractorLoader } from "./_components/audio-extractor-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function AudioExtractorPage() {
  return <MediaToolPage content={CONTENT} tool={<AudioExtractorLoader />} />;
}
