import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { PasswordGeneratorLoader } from "./_components/password-generator-loader";

export const metadata = textToolMetadata(CONTENT);

export default function PasswordGeneratorPage() {
  return <TextToolPage content={CONTENT} tool={<PasswordGeneratorLoader />} />;
}
