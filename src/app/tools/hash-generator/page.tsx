import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { HashGeneratorLoader } from "./_components/hash-generator-loader";

export const metadata = textToolMetadata(CONTENT);

export default function HashGeneratorPage() {
  return <TextToolPage content={CONTENT} tool={<HashGeneratorLoader />} />;
}
