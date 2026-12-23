import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { JsonFormatterLoader } from "./_components/json-formatter-loader";

export const metadata = textToolMetadata(CONTENT);

export default function JsonFormatterPage() {
  return <TextToolPage content={CONTENT} tool={<JsonFormatterLoader />} />;
}
