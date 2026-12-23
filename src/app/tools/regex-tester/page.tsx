import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { RegexTesterLoader } from "./_components/regex-tester-loader";

export const metadata = textToolMetadata(CONTENT);

export default function RegexTesterPage() {
  return <TextToolPage content={CONTENT} tool={<RegexTesterLoader />} />;
}
