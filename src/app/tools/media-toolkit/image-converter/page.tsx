import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { ImageConverterLoader } from "./_components/image-converter-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function ImageConverterPage() {
  return <MediaToolPage content={CONTENT} tool={<ImageConverterLoader />} />;
}
