import { CONTENT } from "./_components/content";
import { DocumentToolPage, documentToolMetadata } from "@/components/shared/document/document-tool-page";
import { InvoiceGeneratorLoader } from "./_components/invoice-generator-loader";

export const metadata = documentToolMetadata(CONTENT);

export default function InvoiceGeneratorPage() {
  return <DocumentToolPage content={CONTENT} tool={<InvoiceGeneratorLoader />} />;
}
