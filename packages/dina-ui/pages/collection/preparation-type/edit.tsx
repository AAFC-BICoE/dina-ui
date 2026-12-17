import {
  ApiClientContext,
  BackButton,
  ButtonBar,
  DinaForm,
  DinaFormOnSubmit,
  SubmitButton,
  TextField,
  useQuery,
  withResponse,
  useDinaFormContext,
  MultilingualTextFields
} from "common-ui";
import { InputResource, PersistedResource } from "kitsu";
import { useRouter } from "next/router";
import { useContext } from "react";
import { Footer, GroupSelectField, Head, Nav } from "../../../components";
import { DinaMessage, useDinaIntl } from "../../../intl/dina-ui-intl";
import { PreparationType } from "../../../types/collection-api/resources/PreparationType";
import {
  multilingualFieldsForForm,
  multilingualFieldsForSave,
  MultilingualFormValues
} from "../../../utils/multilingualFieldsUtils";

interface PreparationTypeFormProps {
  fetchedPrepType?: PreparationType;
  onSaved: (prepType: PersistedResource<PreparationType>) => Promise<void>;
}

export default function PreparationTypeEditPage() {
  const router = useRouter();
  const {
    query: { id }
  } = router;
  const { formatMessage } = useDinaIntl();

  async function goToViewPage(prepType: PersistedResource<PreparationType>) {
    await router.push(`/collection/preparation-type/view?id=${prepType.id}`);
  }

  const title = id ? "editPreparationTypeTitle" : "addPreparationTypeTitle";

  const query = useQuery<PreparationType>({
    path: `collection-api/preparation-type/${id}`
  });

  return (
    <div>
      <Head title={formatMessage(title)} />
      <Nav />
      <main className="container-fluid">
        <div>
          <h1 id="wb-cont">
            <DinaMessage id={title} />
          </h1>
          {id ? (
            withResponse(query, ({ data }) => (
              <PreparationTypeForm
                fetchedPrepType={data}
                onSaved={goToViewPage}
              />
            ))
          ) : (
            <PreparationTypeForm onSaved={goToViewPage} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export type PreparationTypeFormValues = MultilingualFormValues<
  InputResource<PreparationType>
>;

export function PreparationTypeForm({
  fetchedPrepType,
  onSaved
}: PreparationTypeFormProps) {
  const { save } = useContext(ApiClientContext);

  const initialValues: PreparationTypeFormValues = fetchedPrepType
    ? multilingualFieldsForForm(fetchedPrepType)
    : { name: "", type: "preparation-type" };

  const onSubmit: DinaFormOnSubmit<PreparationTypeFormValues> = async ({
    submittedValues
  }) => {
    const input: InputResource<PreparationType> =
      multilingualFieldsForSave(submittedValues);

    const [savedPrepType] = await save<PreparationType>(
      [
        {
          resource: input,
          type: "preparation-type"
        }
      ],
      {
        apiBaseUrl: "/collection-api"
      }
    );
    await onSaved(savedPrepType);
  };

  return (
    <DinaForm<PreparationTypeFormValues>
      initialValues={initialValues}
      onSubmit={onSubmit}
    >
      <ButtonBar className="mb-3">
        <div className="col-md-6 col-sm-12 mt-2">
          <BackButton
            entityId={fetchedPrepType?.id}
            entityLink="/collection/preparation-type"
          />
        </div>
        <div className="col-md-6 col-sm-12 d-flex">
          <SubmitButton className="ms-auto" />
        </div>
      </ButtonBar>
      <PreparationTypeFormLayout />
    </DinaForm>
  );
}

export function PreparationTypeFormLayout() {
  const { formatMessage } = useDinaIntl();
  const { readOnly } = useDinaFormContext();
  return (
    <div>
      <div className="row">
        <TextField
          className="col-md-6 preparationTypeName"
          name="name"
          label={formatMessage("preparationTypeNameLabel")}
          requiredField={true}
        />
        {!readOnly && (
          <GroupSelectField
            name="group"
            enableStoredDefaultGroup={true}
            className="col-md-6"
            requiredField={true}
          />
        )}
      </div>
      <MultilingualTextFields
        name="multilingualDescription"
        labelPrefix="field_description"
        multiLines={true}
      />
    </div>
  );
}
