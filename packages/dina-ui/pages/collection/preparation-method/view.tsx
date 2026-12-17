import { DinaForm } from "common-ui";
import { PreparationMethod } from "../../../types/collection-api/resources/PreparationMethod";
import { ViewPageLayout } from "../../../components";
import { PreparationMethodFormLayout } from "./edit";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function PreparationMethodDetailsPage() {
  return (
    <ViewPageLayout<PreparationMethod>
      form={(props) => (
        <DinaForm<PreparationMethod>
          {...props}
          initialValues={multilingualFieldsForForm(props.initialValues)}
        >
          <PreparationMethodFormLayout />
        </DinaForm>
      )}
      query={(id) => ({ path: `collection-api/preparation-method/${id}` })}
      entityLink="/collection/preparation-method"
      type="preparation-method"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
