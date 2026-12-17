import Link from "next/link";
import { FaUpload } from "react-icons/fa";
import { ReportTemplateList } from "../../../components/export/ReportTemplateList";
import PageLayout from "../../../components/page/PageLayout";
import { DinaMessage } from "../../../intl/dina-ui-intl";

export default function ReportTemplateListPage() {
  return (
    <PageLayout
      titleId="reportTemplateListTitle"
      buttonBarContent={
        <div className="d-flex justify-content-end ms-auto">
          <Link
            href="/export/report-template/upload"
            className="btn btn-primary d-inline-flex align-items-center w-auto"
          >
            <FaUpload size={18} className="me-2" />
            <DinaMessage id="reportTemplateUpload" />
          </Link>
        </div>
      }
    >
      <ReportTemplateList />
    </PageLayout>
  );
}
