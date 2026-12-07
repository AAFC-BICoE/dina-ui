import { InputResource, PersistedResource } from "kitsu";
import {
  ApiClientContext,
  BackButton,
  ButtonBar,
  DinaForm,
  DinaFormOnSubmit,
  SubmitButton,
  TextField,
  useDinaFormContext,
  MultilingualTextFields
} from "../../../../common-ui/lib";
import { DinaMessage, useDinaIntl } from "../../../intl/dina-ui-intl";
import { Protocol } from "../../../types/collection-api";
import { useContext } from "react";
import { GroupSelectField } from "../../group-select/GroupSelectField";
import { AttachmentsField } from "../../object-store/attachment-list/AttachmentsField";
import { ProtocolsField } from "./ProtocolDataField";
import { useProtocolFormConverter } from "./useProtocolFormConverter";
import { VocabularySelectField } from "../VocabularySelectField";
import { MultilingualFormValues } from "../../../utils/multilingualFieldsUtils";

export interface ProtocolFormValue
  extends MultilingualFormValues<InputResource<Protocol>> {
  protocolFormData?:
    | {
        select?: string;
        vocabularyBased?: boolean;
        rows?:
          | {
              type?: string;
              value?: string;
              vocabularyBased?: boolean;
              unit?: string | null;
            }[]
          | null;
      }[]
    | null;
}

export interface ProtocolFormProps {
  fetchedProtocol?: Protocol;
  onSaved: (protocol: PersistedResource<Protocol>) => Promise<void>;
}

export function ProtocolForm({ fetchedProtocol, onSaved }: ProtocolFormProps) {
  const { save } = useContext(ApiClientContext);
  const { convertProtocolToFormData, convertFormDataToProtocol } =
    useProtocolFormConverter();

  const initialValues: ProtocolFormValue =
    convertProtocolToFormData(fetchedProtocol);

  const onSubmit: DinaFormOnSubmit<ProtocolFormValue> = async ({
    submittedValues
  }) => {
    const input = convertFormDataToProtocol(submittedValues);

    const [savedProtocol] = await save<Protocol>(
      [
        {
          resource: input,
          type: "protocol"
        }
      ],
      {
        apiBaseUrl: "/collection-api"
      }
    );
    await onSaved(savedProtocol);
  };

  return (
    <DinaForm<ProtocolFormValue>
      initialValues={initialValues}
      onSubmit={onSubmit}
    >
      <ButtonBar className="mb-3">
        <div className="col-md-6 col-sm-12 mt-2">
          <BackButton
            entityId={fetchedProtocol?.id}
            entityLink="/collection/protocol"
          />
        </div>
        <div className="col-md-6 col-sm-12 d-flex">
          <SubmitButton className="ms-auto" />
        </div>
      </ButtonBar>
      <ProtocolFormLayout />
    </DinaForm>
  );
}

export function ProtocolFormLayout() {
  const { readOnly } = useDinaFormContext();
  const { formatMessage } = useDinaIntl();

  return (
    <>
      <div className="row">
        <TextField
          className="col-md-6 protocolName"
          name="name"
          label={formatMessage("protocolNameLabel")}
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
      <div className="row">
        <VocabularySelectField
          className="col-md-6"
          name="protocolType"
          path="collection-api/vocabulary2/protocolType"
        />
      </div>
      <MultilingualTextFields
        name="multilingualDescription"
        labelPrefix="field_description"
        multiLines={true}
      />
      <AttachmentsField
        name="attachments"
        title={<DinaMessage id="protocolAttachments" />}
        formId="protocol-attachments-section"
        allowNewFieldName="attachmentsConfig.allowNew"
        allowExistingFieldName="attachmentsConfig.allowExisting"
        hideAddAttchmentBtn={true}
      />
      <div className="row">
        <ProtocolsField />
      </div>
    </>
  );
}
