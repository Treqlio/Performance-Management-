import { MarketingLayout } from "@/components/layout/marketing-layout";
import { termsOfService } from "@/content/legal";
import { LegalDocumentView } from "@/components/marketing/legal-document";

function TermsPage() {
  return (
    <MarketingLayout>
      <LegalDocumentView document={termsOfService} />
    </MarketingLayout>
  );
}

export default TermsPage;
