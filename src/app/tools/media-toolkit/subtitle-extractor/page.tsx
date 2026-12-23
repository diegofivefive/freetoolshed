import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { SubtitleExtractorLoader } from "./_components/subtitle-extractor-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function SubtitleExtractorPage() {
  return <MediaToolPage content={CONTENT} tool={<SubtitleExtractorLoader />} />;
}
