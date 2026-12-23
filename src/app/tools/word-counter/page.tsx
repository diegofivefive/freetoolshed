import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { WordCounterLoader } from "./_components/word-counter-loader";

export const metadata = textToolMetadata(CONTENT);

export default function WordCounterPage() {
  return <TextToolPage content={CONTENT} tool={<WordCounterLoader />} />;
}
