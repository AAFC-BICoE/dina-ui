import { DinaForm } from "common-ui";
import { PreparationType } from "../../../types/collection-api/resources/PreparationType";
import { ViewPageLayout } from "../../../components";
import { PreparationTypeFormLayout } from "./edit";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function PreparationTypeDetailsPage() {
  return (
    <ViewPageLayout<PreparationType>
      form={(props) => (
        <DinaForm<PreparationType>
          {...props}
          initialValues={multilingualFieldsForForm(props.initialValues)}
        >
          <PreparationTypeFormLayout />
        </DinaForm>
      )}
      query={(id) => ({ path: `collection-api/preparation-type/${id}` })}
      entityLink="/collection/preparation-type"
      type="preparation-type"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
