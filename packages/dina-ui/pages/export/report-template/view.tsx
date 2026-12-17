import { DinaForm } from "common-ui";
import { ViewPageLayout } from "../../../components";
import { ReportTemplateFormLayout } from "./edit";
import { ReportTemplate } from "../../../types/dina-export-api";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function ReportTemplateDetailsPage() {
  return (
    <ViewPageLayout<ReportTemplate>
      form={(props) => (
        <DinaForm<ReportTemplate>
          {...props}
          initialValues={multilingualFieldsForForm(props.initialValues)}
        >
          <ReportTemplateFormLayout />
        </DinaForm>
      )}
      query={(id) => ({
        path: `dina-export-api/report-template/${id}`
      })}
      entityLink="/export/report-template"
      type="report-template"
      apiBaseUrl="/dina-export-api"
    />
  );
}
