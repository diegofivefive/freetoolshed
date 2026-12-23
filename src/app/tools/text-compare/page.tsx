import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { TextCompareLoader } from "./_components/text-compare-loader";

export const metadata = textToolMetadata(CONTENT);

export default function TextComparePage() {
  return <TextToolPage content={CONTENT} tool={<TextCompareLoader />} />;
}
