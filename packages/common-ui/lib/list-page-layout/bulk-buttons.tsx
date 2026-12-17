import { writeStorage } from "@rehooks/local-storage";
import { FormikContextType, useFormikContext } from "formik";
import _ from "lodash";
import { useRouter } from "next/router";
import {
  BulkSelectableFormValues,
  CommonMessage,
  DinaForm,
  FormikButton,
  SubmitButton,
  Tooltip,
  useAccount,
  useApiClient,
  useModal
} from "..";
import { useCascadeDelete } from "../button-bar/useCascadeDelete";
import { uuidQuery } from "../list-page/query-builder/query-builder-elastic-search/QueryBuilderElasticSearchExport";
import { DynamicFieldsMappingConfig, TableColumn } from "../list-page/types";
import { KitsuResource } from "kitsu";
import { useSessionStorage } from "usehooks-ts";
import { useIntl } from "react-intl";
import {
  FaCheck,
  FaCodeBranch,
  FaDna,
  FaFileArchive,
  FaExclamationTriangle,
  FaInfoCircle,
  FaPen,
  FaTimes,
  FaTrash,
  FaTable
} from "react-icons/fa";
import { ReactNode, useEffect, useState } from "react";
import { Dropdown } from "react-bootstrap";
import {
  FaBolt,
  FaChevronDown,
  FaChevronUp,
  FaPaperclip
} from "react-icons/fa6";

/** Ids ticked in the table. */
const selectedIds = (
  itemIdsToSelect: BulkSelectableFormValues["itemIdsToSelect"]
) => _.keys(_.pickBy(itemIdsToSelect));

/** Common button props for the bulk edit/delete buttons */
function bulkButtonProps(
  ctx: FormikContextType<BulkSelectableFormValues>,
  forceDisabled?: boolean
) {
  // Disable the button if none are selected:
  const disabled =
    forceDisabled ||
    !ctx.values.itemIdsToSelect ||
    !_.compact(Object.values(ctx.values.itemIdsToSelect)).length;
  return { disabled, "aria-disabled": disabled };
}

const NO_DENIED = { update: [] as string[], delete: [] as string[] };

/** HTTP status of an error thrown by axios, makeAxiosErrorMoreReadable or doOperations. */
function errorStatus(e: any): number | undefined {
  return e?.cause?.status ?? e?.response?.status ?? e?.status;
}

/**
 * While the menu is open, finds the distinct groups of the selected records and asks the API which
 * of them the user may not update/delete. Group is the only thing permissions depend on for list
 * pages, so that is one check per group rather than per record. Admins are always allowed.
 */
function useSelectionPermissions(
  enabled: boolean,
  ids: string[],
  indexName?: string,
  target?: { apiBaseUrl: string; typeName: string; groupAttribute?: string }
) {
  const { apiClient } = useApiClient();
  const { isAdmin } = useAccount();
  const [state, setState] = useState({ loading: false, denied: NO_DENIED });
  const key = ids.join(",");

  useEffect(() => {
    if (!enabled || isAdmin || !ids.length || !indexName || !target) {
      setState({ loading: false, denied: NO_DENIED });
      return;
    }
    let cancelled = false;
    setState({ loading: true, denied: NO_DENIED });
    (async () => {
      try {
        // Aggregation returns only the distinct groups, however many records are selected:
        const { data } = await apiClient.axios.post(
          "search-api/search-ws/search",
          {
            ...uuidQuery(ids),
            size: 0,
            aggs: {
              groups: { terms: { field: "data.attributes.group", size: 100 } }
            }
          },
          { params: { indexName } }
        );
        const groups: string[] = _.compact(
          _.values(data?.aggregations)[0]?.buckets?.map((bucket) => bucket.key)
        );
        const granted = await Promise.all(
          groups.map(async (group) => {
            const res = await apiClient.axios.post(
              `${target.apiBaseUrl}/permission-check`,
              {
                data: {
                  type: target.typeName,
                  attributes: { [target.groupAttribute ?? "group"]: group }
                }
              }
            );
            return [
              group,
              res.data?.data?.attributes?.permissions ?? []
            ] as const;
          })
        );
        const lacking = (permission: string) =>
          granted.filter(([, p]) => !p.includes(permission)).map(([g]) => g);
        if (!cancelled) {
          setState({
            loading: false,
            denied: { update: lacking("update"), delete: lacking("delete") }
          });
        }
      } catch (e) {
        // The API still enforces permissions on save, so don't block the menu on a failed check.
        console.warn(e);
        if (!cancelled) {
          setState({ loading: false, denied: NO_DENIED });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    enabled,
    isAdmin,
    key,
    indexName,
    target?.apiBaseUrl,
    target?.typeName,
    target?.groupAttribute
  ]);

  return state;
}

export interface BulkActionsDropdownProps<TData extends KitsuResource> {
  /** Search index used to look up the selected records' groups for the permission check. */
  indexName?: string;
  edit?: BulkEditButtonProps;
  split?: BulkSplitButtonProps;
  dataExport?: DataExportButtonProps<TData>;
  objectExport?: DataExportButtonProps<TData>;
  molecularExport?: DataExportButtonProps<TData>;
  del?: BulkDeleteButtonProps;
  selectedActions?: BulkSelectedAction[];
}

/** Custom menu item that is enabled only when records are selected. */
export interface BulkSelectedAction {
  label: ReactNode;
  onClick: (selectedIds: string[]) => void;
}

/** Single menu holding the bulk edit/split/export/delete buttons. */
export function BulkActionsDropdown<TData extends KitsuResource>({
  indexName,
  edit,
  split,
  dataExport,
  selectedActions,
  objectExport,
  molecularExport,
  del
}: BulkActionsDropdownProps<TData>) {
  const { values } = useFormikContext<BulkSelectableFormValues>();
  const { formatMessage } = useIntl();
  const [open, setOpen] = useState(false);
  const ids = selectedIds(values.itemIdsToSelect);
  const count = ids.length;
  const { loading, denied } = useSelectionPermissions(
    open,
    ids,
    indexName,
    del
  );

  // Tooltip shown on rows that need a permission the user lacks:
  const warning = (kind: "update" | "delete", id: string) =>
    denied[kind].length
      ? { id, intlValues: { groups: denied[kind].join(", ") } }
      : undefined;
  const editWarning = warning("update", "noEditPermission");
  const deleteWarning = warning("delete", "noDeletePermission");
  const withWarning = (
    button: ReactNode,
    tooltip?: { id: string; intlValues: Record<string, string> }
  ) =>
    tooltip ? (
      <Tooltip
        {...tooltip}
        placement="left"
        className="bulk-actions-tip"
        visibleElement={button}
      />
    ) : (
      button
    );
  const deniedGroups = _.union(denied.update, denied.delete);
  const Chevron = open ? FaChevronUp : FaChevronDown;
  const itemClass = "dropdown-item d-flex align-items-center";

  return (
    <Dropdown className="bulk-actions-dropdown" show={open} onToggle={setOpen}>
      <Dropdown.Toggle variant="primary" bsPrefix="actions-toggle">
        <FaBolt className="me-2" />
        {count ? (
          <CommonMessage id="actionsOnSelected" values={{ count }} />
        ) : (
          <CommonMessage id="actions" />
        )}
        <Chevron className="ms-2" />
      </Dropdown.Toggle>
      <Dropdown.Menu align="end" renderOnMount style={{ width: "340px" }}>
        {/* Clicking an action closes the menu. */}
        <div onClick={() => setOpen(false)}>
          <div className="bulk-actions-header">
            <CommonMessage id="onSelectedCount" values={{ count }} />
            {loading && (
              <Tooltip
                id="checkingPermissions"
                placement="left"
                disableSpanMargin
                className="ms-2"
                visibleElement={
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-label={formatMessage({ id: "checkingPermissions" })}
                  />
                }
              />
            )}
          </div>
          <div className="bulk-actions-rows">
            {edit &&
              withWarning(
                <BulkEditButton
                  {...edit}
                  className={itemClass}
                  disabled={loading || !!editWarning}
                />,
                editWarning
              )}
            {split && <BulkSplitButton {...split} className={itemClass} />}
            {dataExport && (
              <DataExportButton {...dataExport} className={itemClass} />
            )}
            {selectedActions?.map((action, index) => (
              <button
                key={index}
                type="button"
                className={itemClass}
                disabled={!count}
                aria-disabled={!count}
                onClick={() => action.onClick(ids)}
              >
                {action.label}
              </button>
            ))}
            {objectExport && (
              <ObjectExportButton {...objectExport} className={itemClass} />
            )}
            {molecularExport && (
              <MolecularExportButton
                {...molecularExport}
                className={itemClass}
              />
            )}
            {del &&
              withWarning(
                <BulkDeleteButton
                  {...del}
                  className={itemClass}
                  disabled={loading || !!deleteWarning}
                />,
                deleteWarning
              )}
          </div>
          {(!count || deniedGroups.length > 0) && (
            <div className="bulk-actions-note">
              <FaInfoCircle />
              <span>
                {count ? (
                  <CommonMessage
                    id="noPermissionForGroups"
                    values={{ groups: deniedGroups.join(", ") }}
                  />
                ) : (
                  <CommonMessage id="noSelectionHint" />
                )}
              </span>
            </div>
          )}
          {dataExport && (
            <div className="bulk-actions-section">
              <div className="bulk-actions-header">
                <CommonMessage
                  id="onAllMatched"
                  values={{ total: dataExport.totalRecords.toLocaleString() }}
                />
              </div>
              <DataExportButton
                {...dataExport}
                exportAll
                className={itemClass}
              />
              {objectExport && (
                <ObjectExportButton
                  {...objectExport}
                  exportAll
                  className={itemClass}
                />
              )}
              {molecularExport && (
                <MolecularExportButton
                  {...molecularExport}
                  exportAll
                  className={itemClass}
                />
              )}
              <div className="bulk-actions-note">
                <FaInfoCircle />
                <span>
                  <CommonMessage id="searchResultsNote" />
                </span>
              </div>
            </div>
          )}
        </div>
      </Dropdown.Menu>
    </Dropdown>
  );
}

/** Suffix for the total matched records line. */
export function SelectedCountText() {
  const { values } = useFormikContext<BulkSelectableFormValues>();
  return (
    <CommonMessage
      id="tableSelectedSuffix"
      values={{ count: selectedIds(values.itemIdsToSelect).length }}
    />
  );
}

export interface AttachSelectedButtonProps {
  onAttachButtonClick: (selectedMetadatas: string[]) => Promise<void>;
}

export function AttachSelectedButton({
  onAttachButtonClick
}: AttachSelectedButtonProps) {
  return (
    <FormikButton
      className="btn btn-primary existing-objects-attach-button"
      onClick={async (values: BulkSelectableFormValues) => {
        const resourceIds = _.toPairs(values.itemIdsToSelect)
          .filter((pair) => pair[1])
          .map((pair) => pair[0]);
        await onAttachButtonClick(resourceIds);
      }}
      buttonProps={bulkButtonProps}
    >
      <FaPaperclip className="me-2" />
      <CommonMessage id="attachSelected" />
    </FormikButton>
  );
}

export interface BulkDeleteButtonProps {
  /** Overrides the default button styling, e.g. to render as a dropdown item. */
  className?: string;
  /** Force the button disabled, e.g. while permissions are being checked. */
  disabled?: boolean;
  typeName: string;
  apiBaseUrl: string;
  /** Attribute the API's permission-check reads the group from ("group" unless the API says otherwise). */
  groupAttribute?: string;
  /** Relationships whose records are deleted along with each resource. */
  cascadeDelete?: string[];
  beforeDelete?: (resourceIds: string[]) => Promise<any>;
  afterDelete?: (
    resourceIds: string[],
    beforeDeleteResult?: any
  ) => Promise<void>;
}

export function BulkDeleteButton({
  className = "btn btn-danger",
  disabled,
  apiBaseUrl,
  typeName,
  cascadeDelete,
  beforeDelete,
  afterDelete
}: BulkDeleteButtonProps) {
  const { openModal } = useModal();

  return (
    <FormikButton
      buttonProps={(ctx) => bulkButtonProps(ctx, disabled)}
      className={`${className} bulk-delete-button`}
      onClick={(values: BulkSelectableFormValues) => {
        const resourceIds = _.toPairs(values.itemIdsToSelect)
          .filter((pair) => pair[1])
          .map((pair) => pair[0]);

        openModal(
          <BulkDeletePopup
            resourceIds={resourceIds}
            apiBaseUrl={apiBaseUrl}
            typeName={typeName}
            cascadeDelete={cascadeDelete}
            beforeDelete={beforeDelete}
            afterDelete={afterDelete}
          />
        );
      }}
    >
      <FaTrash className="me-2" />
      <CommonMessage id="deleteSelectedButtonText" />
    </FormikButton>
  );
}
function BulkDeletePopup({
  resourceIds,
  apiBaseUrl,
  typeName,
  cascadeDelete: relationships,
  beforeDelete,
  afterDelete
}: { resourceIds: string[] } & BulkDeleteButtonProps) {
  const router = useRouter();
  const { closeModal } = useModal();
  const { apiClient } = useApiClient();
  const cascadeDelete = useCascadeDelete();

  const [permissionError, setPermissionError] = useState(false);
  const [generalError, setGeneralError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string>();
  const [deletedCount, setDeletedCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const total = resourceIds.length;
  const progressPercent = Math.round((currentIndex / total) * 100);
  const isError = permissionError || generalError;

  function failWith(e: any) {
    setIsDeleting(false);
    if (errorStatus(e) === 403) {
      setPermissionError(true);
    } else {
      console.error(e);
      setErrorDetail(e?.message);
      setGeneralError(true);
    }
  }

  async function onDelete() {
    if (isError || isFinished) {
      closeModal();
      return;
    }

    setIsDeleting(true);
    let beforeDeleteResult: any;
    try {
      if (beforeDelete) {
        beforeDeleteResult = await beforeDelete(resourceIds);
      }
    } catch (e: any) {
      failWith(e);
      return;
    }

    let deleted = 0;
    let denied = 0;
    for (let i = 0; i < resourceIds.length; i++) {
      const resourceId = resourceIds[i];
      setCurrentIndex(i);

      try {
        await cascadeDelete(
          { apiBaseUrl, type: typeName, id: resourceId, relationships },
          () =>
            apiClient.axios.delete(`${apiBaseUrl}/${typeName}/${resourceId}`)
        );
        deleted++;
      } catch (e: any) {
        const status = errorStatus(e);
        if (status === 404 || status === 410) {
          console.warn(e);
        } else if (status === 403) {
          // Skip the records the user can't delete and report them at the end.
          console.warn(e);
          denied++;
        } else {
          setDeletedCount(deleted);
          failWith(e);
          return;
        }
      }
    }

    setDeletedCount(deleted);
    setCurrentIndex(total);
    setIsDeleting(false);

    if (denied) {
      setPermissionError(true);
      return;
    }

    setIsFinished(true);

    if (afterDelete) {
      await afterDelete(resourceIds, beforeDeleteResult);
    }
  }

  // Handle the final "Close and Refresh" action
  const handleFinish = () => {
    closeModal();
    router.reload();
  };

  return (
    <DinaForm
      initialValues={{}}
      onSubmit={
        isFinished || (isError && deletedCount) ? handleFinish : onDelete
      }
    >
      <div className="modal-content are-you-sure-modal">
        {/* Dynamic Header */}
        <div className="modal-header">
          {isError ? (
            <div className="modal-title h3 text-danger">
              <FaExclamationTriangle className="me-2" />
              <CommonMessage id="somethingWentWrong" />
            </div>
          ) : isFinished ? (
            <div className="modal-title h3 text-success">
              <FaCheck className="me-2" />
              <CommonMessage id="deleteSuccess" values={{ count: total }} />
            </div>
          ) : (
            <div className="modal-title h3">
              <CommonMessage id="deleteSelectedButtonText" /> ({total})
            </div>
          )}
        </div>

        {/* Dynamic Body */}
        <div className="modal-body">
          <main>
            <div className="message-body text-center">
              {permissionError && (
                <div className="alert alert-danger">
                  <CommonMessage id="permissionError" />
                </div>
              )}

              {generalError && (
                <div className="alert alert-danger">
                  <CommonMessage id="somethingWentWrong" />
                  {errorDetail && (
                    <p className="mb-0 mt-2 text-break">{errorDetail}</p>
                  )}
                </div>
              )}

              {isError && (
                <p>
                  <CommonMessage
                    id="deletedCountOfTotal"
                    values={{ count: deletedCount, total }}
                  />
                </p>
              )}

              {isDeleting && !isError && (
                <div className="my-3">
                  <p>
                    Deleting {currentIndex + 1} of {total}...
                  </p>
                  <div className="progress" style={{ height: "25px" }}>
                    <div
                      className="progress-bar progress-bar-striped progress-bar-animated"
                      role="progressbar"
                      style={{ width: `${progressPercent}%` }}
                      aria-valuenow={progressPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      {progressPercent}%
                    </div>
                  </div>
                </div>
              )}

              {isFinished && (
                <div className="alert alert-success">
                  <p className="mb-0">
                    <strong>{total}</strong> records have been successfully
                    deleted.
                  </p>
                </div>
              )}

              {!isDeleting && !isFinished && !isError && (
                <p>
                  <CommonMessage id="areYouSure" />
                </p>
              )}
            </div>
          </main>
        </div>

        {/* Dynamic Footer */}
        <div className="modal-footer" style={{ justifyContent: "center" }}>
          <div className="d-flex gap-3">
            {isError || isFinished ? (
              <SubmitButton className="btn btn-primary" showSaveIcon={false}>
                <FaTimes className="me-2" />
                <CommonMessage id="closeButtonText" />
              </SubmitButton>
            ) : (
              <>
                <FormikButton
                  className="btn btn-dark no-button"
                  onClick={closeModal}
                  buttonProps={() => ({
                    style: { width: "10rem" },
                    disabled: isDeleting
                  })}
                >
                  <FaTimes className="me-2" />
                  <CommonMessage id="no" />
                </FormikButton>

                <SubmitButton
                  className="yes-button"
                  showSaveIcon={false}
                  buttonProps={() => ({
                    disabled: isDeleting
                  })}
                >
                  <FaCheck className="me-2" />
                  <CommonMessage id="yes" />
                </SubmitButton>
              </>
            )}
          </div>
        </div>
      </div>
    </DinaForm>
  );
}

export interface BulkEditButtonProps {
  /** Where to perform the request for the bulk edit. */
  pathname: string;
  singleEditPathName?: string;
  /** Overrides the default button styling, e.g. to render as a dropdown item. */
  className?: string;
  /** Force the button disabled, e.g. while permissions are being checked. */
  disabled?: boolean;
}

/**
 * Key value where the bulk edit ids will be stored.
 *
 * This constant is available to use for setting and retrieving the value.
 */
export const BULK_EDIT_IDS_KEY = "bulkEditIds";

export function BulkEditButton({
  pathname,
  singleEditPathName,
  className = "btn btn-primary",
  disabled
}: BulkEditButtonProps) {
  const router = useRouter();

  return (
    <FormikButton
      buttonProps={(ctx) => bulkButtonProps(ctx, disabled)}
      className={`${className} bulk-edit-button`}
      onClick={async (values: BulkSelectableFormValues) => {
        const ids = _.toPairs(values.itemIdsToSelect)
          .filter((pair) => pair[1])
          .map((pair) => pair[0]);

        writeStorage<string[]>(BULK_EDIT_IDS_KEY, ids);
        if (singleEditPathName && ids.length === 1) {
          await router.push(`${singleEditPathName}?id=${ids[0]}`);
        } else {
          await router.push({ pathname });
        }
      }}
    >
      <FaPen className="me-2" />
      <CommonMessage id="editSelectedButtonText" />
    </FormikButton>
  );
}

export interface DataExportButtonProps<TData extends KitsuResource> {
  /** Where to perform the request for the data export. */
  pathname: string;
  totalRecords: number;
  query: any;
  uniqueName: string;
  columns: TableColumn<TData>[];
  dynamicFieldMapping: DynamicFieldsMappingConfig | undefined;
  indexName: string;
  entityLink: string;
  className?: string;
  /** Export every matching record, ignoring the current selection. */
  exportAll?: boolean;
  label?: ReactNode;
  icon?: ReactNode;
  /** Export type the data export page starts on, e.g. OBJECT_ARCHIVE. */
  exportType?: string;
}

/**
 * Key value where the data export search results will be stored.
 *
 * This constant is available to use for setting and retrieving the value.
 */
export const DATA_EXPORT_QUERY_KEY = "dataExportQuery";
export const DATA_EXPORT_TOTAL_RECORDS_KEY = "dataExportTotalRecords";
export const DATA_EXPORT_COLUMNS_KEY = "dataExportColumns";
export const DATA_EXPORT_DYNAMIC_FIELD_MAPPING_KEY = "dynamicFieldMapping";
export const OBJECT_EXPORT_IDS_KEY = "objectExportIds";

export function DataExportButton<TData extends KitsuResource>({
  pathname,
  totalRecords,
  query,
  uniqueName,
  columns,
  dynamicFieldMapping,
  indexName,
  entityLink,
  className = "btn btn-primary",
  exportAll,
  label,
  icon = <FaTable className="me-2" />,
  exportType
}: DataExportButtonProps<TData>) {
  const router = useRouter();
  const [_exportObjectIds, setExportObjectIds] = useSessionStorage<string[]>(
    OBJECT_EXPORT_IDS_KEY,
    []
  );
  const [_, setTotalRecords] = useSessionStorage<number>(
    DATA_EXPORT_TOTAL_RECORDS_KEY,
    totalRecords
  );
  return (
    <FormikButton
      buttonProps={(ctx) => {
        const disabled =
          totalRecords === 0 ||
          (!exportAll && !selectedIds(ctx.values.itemIdsToSelect).length);
        return { disabled, "aria-disabled": disabled };
      }}
      className={className}
      onClick={async (values: BulkSelectableFormValues) => {
        const selectedResourceIds = exportAll
          ? []
          : selectedIds(values.itemIdsToSelect);
        const selectedIdsQuery = uuidQuery(selectedResourceIds);
        setExportObjectIds(selectedResourceIds);
        writeStorage<any>(
          DATA_EXPORT_QUERY_KEY,
          selectedResourceIds.length > 0 ? selectedIdsQuery : query
        );
        setTotalRecords(
          selectedResourceIds.length > 0
            ? selectedResourceIds.length
            : totalRecords
        );
        writeStorage<TableColumn<TData>[]>(
          `${uniqueName}_${DATA_EXPORT_COLUMNS_KEY}`,
          columns
        );
        writeStorage<DynamicFieldsMappingConfig | undefined>(
          `${uniqueName}_${DATA_EXPORT_DYNAMIC_FIELD_MAPPING_KEY}`,
          dynamicFieldMapping
        );
        await router.push({
          pathname,
          query: {
            uniqueName,
            indexName,
            entityLink,
            ...(exportType ? { exportType } : {})
          }
        });
      }}
    >
      {icon}
      {label ?? (
        <CommonMessage
          id={exportAll ? "exportAllMatching" : "exportSelectedButtonText"}
        />
      )}
    </FormikButton>
  );
}

/** Selected rows as an archive of the object files, the data export page opens on that type. */
export function ObjectExportButton<TData extends KitsuResource>(
  props: DataExportButtonProps<TData>
) {
  return (
    <DataExportButton
      {...props}
      exportType="OBJECT_ARCHIVE"
      icon={<FaFileArchive className="me-2" />}
      label={
        <CommonMessage
          id={
            props.exportAll
              ? "exportAllObjectsButtonText"
              : "exportSelectedObjectsButtonText"
          }
        />
      }
    />
  );
}

/** Same as the selected-rows data export, but skips the data export page. */
export function MolecularExportButton<TData extends KitsuResource>(
  props: DataExportButtonProps<TData>
) {
  return (
    <DataExportButton
      {...props}
      icon={<FaDna className="me-2" />}
      label={
        <CommonMessage
          id={
            props.exportAll
              ? "molecularAnalysisExportAllButtonText"
              : "molecularAnalysisExportButtonText"
          }
        />
      }
    />
  );
}

export interface BulkSplitButtonProps {
  /**
   * Page where the bulk split is being performed.
   */
  pathname: string;
  className?: string;
}

/**
 * String key for the local storage of the bulk split ids.
 */
export const BULK_SPLIT_IDS = "";

export function BulkSplitButton({
  pathname,
  className = "btn btn-primary"
}: BulkSplitButtonProps) {
  const router = useRouter();

  return (
    <FormikButton
      buttonProps={bulkButtonProps}
      className={`${className} bulk-split-button`}
      onClick={async (values: BulkSelectableFormValues) => {
        const ids = _.toPairs(values.itemIdsToSelect)
          .filter((pair) => pair[1])
          .map((pair) => pair[0]);

        writeStorage<string[]>(BULK_SPLIT_IDS, ids);
        await router.push({ pathname });
      }}
    >
      <FaCodeBranch className="me-2" />
      <CommonMessage id="splitSelectedButtonText" />
    </FormikButton>
  );
}
