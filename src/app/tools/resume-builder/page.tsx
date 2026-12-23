import {
  DocumentToolPage,
  documentToolMetadata,
} from "@/components/shared/document/document-tool-page";
import { CONTENT } from "./_components/content";
import { ResumeBuilderLoader } from "./_components/resume-builder-loader";

export const metadata = documentToolMetadata(CONTENT);

export default function ResumeBuilderPage() {
  return <DocumentToolPage content={CONTENT} tool={<ResumeBuilderLoader />} />;
}
