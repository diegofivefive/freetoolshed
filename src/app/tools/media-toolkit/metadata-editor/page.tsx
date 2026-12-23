import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { MetadataEditorLoader } from "./_components/metadata-editor-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function MetadataEditorPage() {
  return <MediaToolPage content={CONTENT} tool={<MetadataEditorLoader />} />;
}
