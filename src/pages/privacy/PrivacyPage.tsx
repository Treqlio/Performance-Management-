import { MarketingLayout } from "@/components/layout/marketing-layout";
import { privacyPolicy } from "@/content/legal";
import { LegalDocumentView } from "@/components/marketing/legal-document";

function PrivacyPage() {
  return (
    <MarketingLayout>
      <LegalDocumentView document={privacyPolicy} />
    </MarketingLayout>
  );
}

export default PrivacyPage;
