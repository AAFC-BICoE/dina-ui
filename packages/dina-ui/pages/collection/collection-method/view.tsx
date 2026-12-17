import { DinaForm } from "common-ui";
import { ViewPageLayout } from "../../../components";
import { CollectionMethod } from "../../../types/collection-api/resources/CollectionMethod";
import { CollectionMethodFormLayout } from "./edit";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function CollectionMethodDetailsPage() {
  return (
    <ViewPageLayout<CollectionMethod>
      form={(props) => (
        <DinaForm<CollectionMethod>
          {...props}
          initialValues={multilingualFieldsForForm(props.initialValues)}
        >
          <CollectionMethodFormLayout />
        </DinaForm>
      )}
      query={(id) => ({ path: `collection-api/collection-method/${id}` })}
      entityLink="/collection/collection-method"
      type="collection-method"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
