import {
  DocumentToolPage,
  documentToolMetadata,
} from "@/components/shared/document/document-tool-page";
import { CONTENT } from "./_components/content";
import { PayStubGeneratorLoader } from "./_components/pay-stub-generator-loader";

export const metadata = documentToolMetadata(CONTENT);

export default function PayStubGeneratorPage() {
  return <DocumentToolPage content={CONTENT} tool={<PayStubGeneratorLoader />} />;
}
