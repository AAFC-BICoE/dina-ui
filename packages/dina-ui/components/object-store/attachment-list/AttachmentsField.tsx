import {
  CheckBoxWithoutWrapper,
  dateCell,
  ExternalLink,
  FieldHeader,
  FieldSet,
  FieldSpy,
  LoadingSpinner,
  ReactTable,
  Tooltip,
  useBulkGet,
  useDinaFormContext,
  useModal
} from "common-ui";
import { ResourceIdentifierObject } from "jsonapi-typescript";
import _ from "lodash";
import { CSSProperties, ReactNode, useContext } from "react";
import { AllowAttachmentsConfig, AttachmentSection } from "..";
import { ThumbnailCell } from "../..";
import { DinaMessage, useDinaIntl } from "../../../intl/dina-ui-intl";
import { Metadata } from "../../../types/objectstore-api";
import { AttachmentReadOnlySection } from "./AttachmentReadOnlySection";
import {
  AttachmentSelectCheckBox,
  AttachmentSelectionContext
} from "../../molecular-analysis/AttachmentSelection";
import classNames from "classnames";
import { KitsuResource, PersistedResource } from "kitsu";
import { ColumnDef } from "@tanstack/react-table";
import { FaPaperclip, FaTimes, FaUnlink } from "react-icons/fa";
import { FaTriangleExclamation } from "react-icons/fa6";

export interface AttachmentsFieldProps {
  name: string;

  /**
   * Optional ID for the FieldSet surrounding this component.
   */
  formId?: string;

  title?: ReactNode;

  allowNewFieldName?: string;

  allowExistingFieldName?: string;

  /**
   * Manually set whether new/existing attachments can be added. By default allow both.
   */
  allowAttachmentsConfig?: AllowAttachmentsConfig;

  hideAddAttchmentBtn?: boolean;

  hideRemoveBtn?: boolean;

  hideAttachmentForm?: boolean;

  hideTitle?: boolean;

  hideCard?: boolean;

  /** Extra classes for the surrounding FieldSet, e.g. "clean-section". */
  className?: string;

  wrapContent?: (content: ReactNode) => ReactNode;
}

export function AttachmentsField(props: AttachmentsFieldProps) {
  const { readOnly } = useDinaFormContext();

  return readOnly ? (
    <AttachmentReadOnlySection
      name={props.name}
      detachTotalSelected={true}
      title={props.title}
    />
  ) : (
    <FieldSpy fieldName={props.name}>
      {(value, { form }) => {
        const metadatas =
          _.uniqBy(value as ResourceIdentifierObject[] | undefined, "id") ?? [];

        const allowNew = props.allowNewFieldName
          ? _.get(form.values, props.allowNewFieldName)
          : undefined;
        const allowExisting = props.allowExistingFieldName
          ? _.get(form.values, props.allowExistingFieldName)
          : undefined;
        const allowAttachmentsConfig =
          allowNew !== undefined || allowExisting !== undefined
            ? {
                allowNew: allowNew ?? true,
                allowExisting: allowExisting ?? true
              }
            : props.allowAttachmentsConfig;

        return (
          <AttachmentsEditor
            {...props}
            allowAttachmentsConfig={allowAttachmentsConfig}
            value={metadatas}
            onChange={(newMetadatas) =>
              form.setFieldValue(props.name, newMetadatas)
            }
          />
        );
      }}
    </FieldSpy>
  );
}

export interface AttachmentsEditorProps extends AttachmentsFieldProps {
  value: ResourceIdentifierObject[];
  onChange: (newMetadatas: ResourceIdentifierObject[]) => void;
}

export function AttachmentsEditor({
  value,
  onChange,
  formId,
  title,
  allowExistingFieldName,
  allowNewFieldName,
  hideAddAttchmentBtn,
  hideRemoveBtn,
  hideAttachmentForm,
  hideTitle,
  hideCard,
  className,
  allowAttachmentsConfig = { allowExisting: true, allowNew: true },
  wrapContent = (content) => content,
  name
}: AttachmentsEditorProps) {
  const { isTemplate, readOnly, componentName, sectionName } =
    useDinaFormContext();
  const { formatMessage } = useDinaIntl();
  const { closeModal } = useModal();
  // Only the Results tab of a molecular analysis workflow provides a selection.
  const hasSelection = !!useContext(AttachmentSelectionContext);

  // A failed metadata request means the object-store is unavailable.
  const {
    data: metadatas,
    error: objectStoreError,
    loading
  } = useBulkGet<Metadata>({
    ids: value.map((it) => it.id),
    listPath: "objectstore-api/metadata?include=derivatives"
  });

  function removeMetadata(removedId: string) {
    const newMetadatas = value.filter((it) => it.id !== removedId);
    onChange(newMetadatas);
  }

  // Whether to disable the "Add Attachments" button:
  const addingAttachmentsDisabled =
    !allowAttachmentsConfig?.allowExisting && !allowAttachmentsConfig?.allowNew;

  function setTemplateCheckboxValue(fieldName: string | undefined, form) {
    if (fieldName && componentName && sectionName) {
      form.setFieldValue(
        `templateCheckboxes['${componentName}.${sectionName}.${fieldName}']`,
        true
      );
    }
  }

  const cleanId = (id?: string) =>
    id?.replace("?include=derivatives", "") ?? "";

  const SELECT_COLUMN: ColumnDef<PersistedResource<KitsuResource | Metadata>> =
    {
      id: "select",
      enableSorting: false,
      header: () => (
        <AttachmentSelectCheckBox
          label={formatMessage("selectAllAttachments")}
          ids={value.map((it) => it.id)}
        />
      ),
      cell: ({ row: { original: metadata } }) => (
        <AttachmentSelectCheckBox
          label={formatMessage("selectAttachment", {
            filename:
              (metadata as any)?.originalFilename ?? cleanId(metadata.id)
          })}
          ids={[cleanId(metadata.id)]}
        />
      )
    };

  const COLUMNS: ColumnDef<PersistedResource<KitsuResource | Metadata>>[] = [
    ...(hasSelection ? [SELECT_COLUMN] : []),
    ThumbnailCell({
      bucketField: "bucket",
      isJsonApiQuery: true
    }),
    {
      id: "filename",
      header: () => <FieldHeader name="filename" />,
      cell: ({ row: { original: metadata } }) => {
        // When this Metadata has been deleted, show a "deleted" message in this cell:
        if (Object.keys(metadata).length === 2) {
          return (
            <div>
              {`<${formatMessage("deleted")}>`}
              <Tooltip
                id="deletedMetadata_tooltip"
                intlValues={{ id: metadata.id }}
              />
            </div>
          );
        }

        return (
          <ExternalLink
            wrap
            href={`/object-store/object/view?id=${metadata.id}`}
          >
            {(metadata as any)?.filename ?? metadata.id}
          </ExternalLink>
        );
      }
    },
    {
      id: "acCaption",
      accessorKey: "acCaption",
      header: () => <FieldHeader name={"acCaption"} />
    },
    dateCell("xmpMetadataDate"),
    {
      id: "acTags",
      accessorKey: "acTags",
      header: () => <FieldHeader name={"acTags"} />
    },
    {
      id: "actionColumn",
      size: 0,
      header: () => <FieldHeader name={formatMessage("actions")} />,
      cell: ({
        row: {
          original: { id: mId }
        }
      }) => (
        <div className="settings-button-container">
          <button
            className="btn btn-danger remove-attachment"
            onClick={() =>
              removeMetadata(
                mId?.replace("?include=derivatives", "") ?? "unknown"
              )
            }
            type="button"
            style={{ paddingLeft: "15px", paddingRight: "15px", width: "9rem" }}
          >
            <FaUnlink className="me-2" />
            <DinaMessage id="unlink" />
          </button>
        </div>
      )
    }
  ];

  return (
    <FieldSet
      id={formId}
      legend={
        hideTitle ? (
          <></>
        ) : (
          <>
            {title ?? "Attachments"} {!isTemplate ? `(${value.length})` : ""}
          </>
        )
      }
      fieldName={name}
      removePadding={hideCard ?? false}
      className={className}
    >
      {loading ? (
        <LoadingSpinner loading={true} />
      ) : !isTemplate ? (
        wrapContent(
          objectStoreError ? (
            <span className="text-danger">
              <FaTriangleExclamation className="me-2" />
              <DinaMessage id="objectStoreDataUnavailable" />
            </span>
          ) : (
            <>
              {value.length ? (
                <div className="mb-3">
                  <ReactTable
                    columns={
                      hideRemoveBtn
                        ? COLUMNS.slice(0, COLUMNS.length - 1)
                        : COLUMNS
                    }
                    data={metadatas ?? []}
                  />
                </div>
              ) : null}
              {!hideAddAttchmentBtn ? (
                <AddAttachmentsButton
                  onChange={onChange}
                  value={value}
                  addingAttachmentsDisabled={addingAttachmentsDisabled}
                  allowAttachmentsConfig={allowAttachmentsConfig}
                  readOnly={readOnly ?? true}
                />
              ) : (
                <>
                  {!hideAttachmentForm && (
                    <AttachmentSection
                      name={name}
                      allowAttachmentsConfig={allowAttachmentsConfig}
                      afterMetadatasSaved={addAttachedMetadatas(
                        onChange,
                        value,
                        closeModal
                      )}
                      readOnly={readOnly ?? true}
                    />
                  )}
                </>
              )}
            </>
          )
        )
      ) : (
        <>
          {allowNewFieldName && (
            <CheckBoxWithoutWrapper
              className="allow-new-checkbox"
              name={allowNewFieldName}
              includeAllLabel={formatMessage("allowNew")}
              onClickIncludeAll={(_e, form) =>
                setTemplateCheckboxValue(allowNewFieldName, form)
              }
            />
          )}
          {allowExistingFieldName && (
            <CheckBoxWithoutWrapper
              className="allow-existing-checkbox"
              name={allowExistingFieldName}
              includeAllLabel={formatMessage("allowExisting")}
              onClickIncludeAll={(_e, form) =>
                setTemplateCheckboxValue(allowExistingFieldName, form)
              }
            />
          )}
        </>
      )}
    </FieldSet>
  );
}

interface AddAttachmentsButtonProps {
  allowAttachmentsConfig?: AllowAttachmentsConfig;
  addingAttachmentsDisabled?: boolean;
  value: ResourceIdentifierObject[];
  onChange: (newMetadatas: ResourceIdentifierObject[]) => void;
  buttonTextElement?: React.JSX.Element;
  style?: CSSProperties;
  className?: string;
  removeMargin?: boolean;
  readOnly: boolean;
  onDetachMetadataIds?: ((metadataIds: string[]) => Promise<void>) | undefined;
}

export function AddAttachmentsButton({
  value,
  onChange,
  allowAttachmentsConfig,
  addingAttachmentsDisabled,
  buttonTextElement,
  style,
  className,
  removeMargin,
  readOnly,
  onDetachMetadataIds
}: AddAttachmentsButtonProps) {
  const { closeModal, openModal } = useModal();
  function openAttachmentsModal() {
    openModal(
      <div className="modal-content">
        <style>{`
          .modal-dialog {
            max-width: calc(90vw - 3rem);
          }
          .ht_master .wtHolder {
            height: 0% !important;
          }
        `}</style>
        <div className="modal-header">
          <button className="btn btn-dark ms-auto" onClick={closeModal}>
            <FaTimes className="me-2" />
            <DinaMessage id="cancelButtonText" />
          </button>
        </div>
        <div className="modal-body">
          <AttachmentSection
            value={value}
            onChange={onChange}
            allowAttachmentsConfig={allowAttachmentsConfig}
            afterMetadatasSaved={addAttachedMetadatas(
              onChange,
              value,
              closeModal
            )}
            readOnly={readOnly}
            onDetachMetadataIds={onDetachMetadataIds}
          />
        </div>
      </div>
    );
  }
  return (
    <button
      className={classNames(
        `btn btn-primary add-attachments`,
        !removeMargin && "mb-3",
        className
      )}
      type="button"
      onClick={openAttachmentsModal}
      style={style ?? { width: "12rem" }}
      disabled={addingAttachmentsDisabled}
    >
      <FaPaperclip className="me-2" />
      {buttonTextElement ?? <DinaMessage id={"addAttachments"} />}
    </button>
  );
}

function addAttachedMetadatas(
  onChange: (newMetadatas: ResourceIdentifierObject[]) => void,
  value: ResourceIdentifierObject[],
  closeModal: () => void
): (metadataIds: string[]) => Promise<void> {
  return async (newIds) => {
    onChange(
      _.uniqBy(
        [...value, ...newIds.map((it) => ({ id: it, type: "metadata" }))],
        (val) => val?.id
      )
    );
    closeModal();
  };
}
