import { DinaForm } from "common-ui";
import Link from "next/link";
import { ViewPageLayout } from "../../../components";
import { Collection } from "../../../types/collection-api";
import { CollectionFormFields } from "./edit";
import { DinaMessage } from "../../../intl/dina-ui-intl";
import CollectionMostRecentSample from "../../../components/collection/collection/CollectionMostRecentSample";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function CollectionDetailsPage() {
  const buildQueryTree = (name: string) => {
    return {
      c: "AND",
      p: [
        {
          f: "collection.name",
          o: "equals",
          v: name,
          t: "autoComplete"
        }
      ]
    };
  };

  return (
    <ViewPageLayout<Collection>
      form={(props) => (
        <DinaForm<Collection>
          {...props}
          initialValues={
            {
              ...multilingualFieldsForForm(props.initialValues),
              // Convert identifiers from map {key: uri} to array [{type, uri}]:
              identifiers: props.initialValues.identifiers
                ? Object.entries(props.initialValues.identifiers).map(
                    ([type, uri]) => ({ type, uri })
                  )
                : []
            } as any
          }
        >
          <CollectionFormFields />
          {props.initialValues.name && (
            <Link
              href={
                "/collection/material-sample/list?queryTree=" +
                JSON.stringify(buildQueryTree(props.initialValues.name))
              }
              passHref={true}
              className="btn btn-info"
            >
              <DinaMessage id="viewMaterialSamplesInCollection" />
            </Link>
          )}
          {props.initialValues.id && (
            <div className="mt-3">
              <CollectionMostRecentSample id={props.initialValues.id} />
            </div>
          )}
        </DinaForm>
      )}
      query={(id) => ({
        path: `collection-api/collection/${id}`,
        include: "institution,parentCollection"
      })}
      entityLink="/collection/collection"
      type="collection"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
