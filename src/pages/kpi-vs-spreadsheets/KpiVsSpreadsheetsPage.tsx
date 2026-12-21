import { ArticlePage } from "@/components/marketing/article-page";
import { kpiVsSpreadsheetsContent } from "@/content/kpi-vs-spreadsheets";

function KpiVsSpreadsheetsPage() {
  return (
    <ArticlePage
      content={kpiVsSpreadsheetsContent}
      location="kpi-management-vs-spreadsheets"
    />
  );
}

export default KpiVsSpreadsheetsPage;
