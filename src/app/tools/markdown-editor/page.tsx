import { TextToolPage, textToolMetadata } from "../_text/text-tool-page";
import { CONTENT } from "./_components/content";
import { MarkdownEditorLoader } from "./_components/markdown-editor-loader";

export const metadata = textToolMetadata(CONTENT);

export default function MarkdownEditorPage() {
  return <TextToolPage content={CONTENT} tool={<MarkdownEditorLoader />} />;
}
