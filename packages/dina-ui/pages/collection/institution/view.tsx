import { DinaForm } from "common-ui";
import { ViewPageLayout } from "../../../components";
import { Institution } from "../../../types/collection-api";
import { InstitutionFormLayout } from "./edit";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function InstitutionDetailsPage() {
  return (
    <ViewPageLayout<Institution>
      form={(props) => (
        <DinaForm<Institution>
          {...props}
          initialValues={multilingualFieldsForForm(props.initialValues)}
        >
          <InstitutionFormLayout />
        </DinaForm>
      )}
      query={(id) => ({ path: `collection-api/institution/${id}` })}
      entityLink="/collection/institution"
      type="institution"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
