import {
  BackButton,
  DateField,
  DinaForm,
  DinaFormSubmitParams,
  SubmitButton,
  TextField,
  useDinaFormContext,
  useQuery,
  withResponse,
  ResourceSelectField,
  ButtonBar,
  SimpleSearchFilterBuilder,
  MultilingualTextFields
} from "common-ui";
import { PersistedResource } from "kitsu";
import { NextRouter, useRouter } from "next/router";
import { GroupSelectField } from "../../../components";
import { OtherIdentifiersSection } from "../../../components/collection/OtherIdentifiersSection";
import { COLLECTION_OTHER_IDENTIFIERS_ID } from "../../../components/controlled-vocabulary/controlledVocabularyItemUtils";
import { useDinaIntl } from "../../../intl/dina-ui-intl";
import { Collection } from "../../../types/collection-api";
import _ from "lodash";
import PageLayout from "../../../components/page/PageLayout";
import { CollectionLinkedProjectsTable } from "../../../components/collection/collection/CollectionLinkedProjectsTable";
import SampleTypeChart from "../../../components/collection/charts/SampleTypeChart";
import RelatedObjectTypeChart from "../../../components/collection/charts/RelatedObjectTypeChart";
import RecordsAddedChart from "../../../components/collection/charts/RecordsAddedChart";
import TaxonomicDetChart from "../../../components/collection/charts/taxonomy/TaxonomicDetChart";
import TaxonomicDrilldown from "../../../components/collection/charts/TaxonomicDrilldown";

export default function CollectionEditPage() {
  const router = useRouter();

  const {
    query: { id }
  } = router;

  const collectionQuery = useQuery<Collection>(
    {
      path: `collection-api/collection/${id}`,
      include: "institution,parentCollection"
    },
    { disabled: !id }
  );

  const title = id ? "editCollectionTitle" : "addCollectionTitle";

  return (
    <PageLayout titleId={title}>
      {id ? (
        withResponse(collectionQuery, ({ data }) => (
          <CollectionForm collection={data} router={router} />
        ))
      ) : (
        <CollectionForm router={router} />
      )}
    </PageLayout>
  );
}

export interface CollectionFormProps {
  collection?: PersistedResource<Collection>;
  router: NextRouter;
}

export function CollectionForm({ collection, router }: CollectionFormProps) {
  const initialValues = collection
    ? ({
        ...collection,
        // Convert multilingualDescription to editable Dictionary format:
        multilingualDescription: _.fromPairs<string | undefined>(
          collection.multilingualDescription?.descriptions?.map(
            ({ desc, lang }) => [lang ?? "", desc ?? ""]
          )
        ),
        // Convert identifiers from map {key: uri} to array [{type, uri}]:
        identifiers: collection.identifiers
          ? Object.entries(collection.identifiers).map(([type, uri]) => ({
              type,
              uri
            }))
          : []
      } as any)
    : { type: "collection", institution: undefined };

  async function onSubmit({
    submittedValues,
    api: { save }
  }: DinaFormSubmitParams<Collection>) {
    const input: Collection = {
      ...submittedValues,
      // Convert the editable format to the stored format:
      multilingualDescription: {
        descriptions: _.toPairs(submittedValues.multilingualDescription).map(
          ([lang, desc]) => ({ lang, desc: desc as any })
        )
      },
      // Convert identifiers from array [{type, uri}] back to map {type: uri}:
      identifiers: Array.isArray(submittedValues.identifiers)
        ? _.fromPairs(
            submittedValues.identifiers
              .filter((id: any) => id?.type && id?.uri)
              .map((id: any) => [id.type, id.uri])
          )
        : submittedValues.identifiers
    };

    const [savedCollection] = await save(
      [
        {
          resource: input,
          type: "collection"
        }
      ],
      { apiBaseUrl: "/collection-api" }
    );
    await router.push(`/collection/collection/view?id=${savedCollection.id}`);
  }

  const buttonBar = (
    <ButtonBar className="mb-4">
      <div className="col-md-6 col-sm-12 mt-2">
        <BackButton
          entityId={collection?.id}
          entityLink="/collection/collection"
        />
      </div>
      <div className="col-md-6 col-sm-12 d-flex">
        <SubmitButton className="ms-auto" />
      </div>
    </ButtonBar>
  );

  return (
    <DinaForm<Collection> initialValues={initialValues} onSubmit={onSubmit}>
      {buttonBar}
      <CollectionFormFields />
    </DinaForm>
  );
}

/** Re-usable field layout between edit and view pages. */
export function CollectionFormFields() {
  const { readOnly } = useDinaFormContext();
  const { formatMessage } = useDinaIntl();
  const router = useRouter();
  const uuid = String(router.query?.id ?? "");
  // Material samples in this collection.
  const samplesQuery = {
    bool: {
      must: [{ term: { "data.relationships.collection.data.id": uuid } }]
    }
  };

  return (
    <div>
      <div className="row">
        <ResourceSelectField<Collection>
          name="parentCollection"
          readOnlyLink="/collection/collection/view?id="
          filter={(searchValue: string) =>
            SimpleSearchFilterBuilder.create<Collection>()
              .searchFilter("name", searchValue)
              .build()
          }
          model="collection-api/collection"
          optionLabel={(collection) => collection.name as any}
          className="col-md-6"
          label={formatMessage("parentCollectionLabel")}
        />
        <TextField className="col-md-6" name="code" noSpace={true} />
      </div>
      <div className="row">
        <TextField className="col-md-6" name="name" requiredField={true} />
        {!readOnly && (
          <GroupSelectField
            name="group"
            enableStoredDefaultGroup={true}
            className="col-md-6"
            showAllGroups={true}
            requiredField={true}
          />
        )}
      </div>
      <MultilingualTextFields
        name="multilingualDescription"
        labelPrefix="field_description"
        multiLines={true}
      />
      <div className="row">
        <TextField className="col-md-6" name="webpage" />
        <TextField className="col-md-6" name="contact" />
      </div>
      <div className="row">
        <TextField className="col-md-6" name="address" multiLines={true} />
        <TextField className="col-md-6" name="remarks" multiLines={true} />
      </div>
      <OtherIdentifiersSection
        controlledVocabularyUuid={COLLECTION_OTHER_IDENTIFIERS_ID}
        dinaComponent="COLLECTION"
        resourceLabelKey="collection"
        valueFieldName="uri"
        hideOtherCatalogNumbers={true}
      />

      {readOnly && (
        <>
          <div className="row">
            <DateField className="col-md-6" name="createdOn" showTime={true} />
            <TextField className="col-md-6" name="createdBy" />
          </div>
          <div className="row">
            <div className="col-md-6">
              <SampleTypeChart query={samplesQuery} />
            </div>
            <div className="col-md-6">
              <RecordsAddedChart inputQuery={samplesQuery} />
            </div>
          </div>
          <div className="row mt-3 mb-3">
            <div className="col-md-6">
              <RelatedObjectTypeChart query={samplesQuery} />
            </div>
            <div className="col-md-6">
              <TaxonomicDetChart query={samplesQuery} />
            </div>
          </div>
          <div className="row mt-3 mb-3">
            <TaxonomicDrilldown query={samplesQuery} />
          </div>
        </>
      )}
      {readOnly && (
        <div className="row">
          <CollectionLinkedProjectsTable id={uuid} />
        </div>
      )}
    </div>
  );
}
