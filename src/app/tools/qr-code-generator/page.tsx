import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { QrCodeGeneratorLoader } from "./_components/qr-code-generator-loader";

export const metadata = textToolMetadata(CONTENT);

export default function QrCodeGeneratorPage() {
  return <TextToolPage content={CONTENT} tool={<QrCodeGeneratorLoader />} />;
}
