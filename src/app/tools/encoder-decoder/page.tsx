import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { EncoderDecoderLoader } from "./_components/encoder-decoder-loader";

export const metadata = textToolMetadata(CONTENT);

export default function EncoderDecoderPage() {
  return <TextToolPage content={CONTENT} tool={<EncoderDecoderLoader />} />;
}
