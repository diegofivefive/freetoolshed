import { MediaToolPage, metadataFor } from "../_components/media-tool-page";
import { AudioConverterLoader } from "./_components/audio-converter-loader";
import { CONTENT } from "./_components/content";

export const metadata = metadataFor(CONTENT);

export default function AudioConverterPage() {
  return <MediaToolPage content={CONTENT} tool={<AudioConverterLoader />} />;
}
