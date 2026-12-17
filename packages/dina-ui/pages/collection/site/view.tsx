import { DinaForm } from "common-ui";
import { ViewPageLayout } from "packages/dina-ui/components";
import SiteFormLayout from "packages/dina-ui/components/collection/site/SiteFormLayout";
import { Site } from "packages/dina-ui/types/collection-api";
import { POLYGON_EDITOR_MODE } from "packages/dina-ui/types/geo/polygon-editor-mode.types";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function ViewPage() {
  return (
    <ViewPageLayout<Site>
      form={(props) => (
        <DinaForm<Site>
          {...props}
          initialValues={multilingualFieldsForForm(props.initialValues)}
        >
          <SiteFormLayout
            mode={POLYGON_EDITOR_MODE.VIEW}
            id={props.initialValues.id}
          />
        </DinaForm>
      )}
      query={(id) => ({
        path: `collection-api/site/${id}?include=attachment`
      })}
      entityLink="/collection/site"
      type="site"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
