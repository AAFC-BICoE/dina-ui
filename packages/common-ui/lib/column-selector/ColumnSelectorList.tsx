import { useIntl } from "react-intl";
import useLocalStorage from "@rehooks/local-storage";
import { KitsuResource } from "kitsu";
import { useEffect, useMemo, useState } from "react";
import { Button } from "react-bootstrap";
import {
  ColumnSelectorProps,
  LoadingSpinner,
  useApiClient,
  VISIBLE_INDEX_LOCAL_STORAGE_KEY
} from "..";
import { DinaMessage } from "@dina-ui/intl/dina-ui-intl";
import { QueryFieldSelector } from "../list-page/query-builder/query-builder-core-components/QueryFieldSelector";
import QueryRowFieldExtensionSearch, {
  FieldExtensionSearchStates
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderFieldExtensionSearch";

import QueryRowIdentifierSearch, {
  IdentifierSearchStates
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderIdentifierSearch";
import QueryRowManagedAttributeSearch, {
  ManagedAttributeSearchStates
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderManagedAttributeSearch";
import QueryRowRelationshipPresenceSearch, {
  RelationshipPresenceSearchStates
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderRelationshipPresenceSearch";
import QueryRowColumnFunctionInput from "../list-page/query-builder/query-builder-value-types/QueryRowColumnFunctionInput";
import { ESIndexMapping, TableColumn } from "../list-page/types";
import { ColumnItem } from "./ColumnItem";
import {
  generateColumnDefinition,
  generateColumnPath,
  isColumnSelectable
} from "./ColumnSelectorUtils";
import QueryRowClassificationSearch, {
  ClassificationSearchStates
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderClassificationSearch";
import { FaArrowRotateLeft, FaPlus } from "react-icons/fa6";
import QueryRowImageLink, {
  ImageLinkStates,
  SUPPORTED_DERIVATIVE_TYPES
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderImageLink";
import { FunctionDef } from "@dina-ui/types/dina-export-api";

export interface ColumnSelectorListProps<TData extends KitsuResource>
  extends ColumnSelectorProps<TData> {
  loading: boolean;
}

export function ColumnSelectorList<TData extends KitsuResource>({
  exportMode,
  uniqueName,
  displayedColumns,
  setDisplayedColumns,
  loading,
  defaultColumns,
  indexMapping,
  dynamicFieldsMappingConfig,
  mandatoryDisplayedColumns,
  nonExportableColumns,
  disabled
}: ColumnSelectorListProps<TData>) {
  const { apiClient } = useApiClient();
  const { formatMessage } = useIntl();

  // The selected field from the query field selector.
  const [selectedField, setSelectedField] = useState<ESIndexMapping>();

  // Used for dynamic fields to store the specific dynamic value selected.
  const [dynamicFieldValue, setDynamicFieldValue] = useState<string>();

  // Used for the "Add column" button to determine if it should be disabled or not.
  const [isValidField, setIsValidField] = useState<boolean>(false);

  // Local storage of the displayed columns that are saved.
  const [_localStorageDisplayedColumns, setLocalStorageDisplayedColumns] =
    useLocalStorage<string[]>(
      `${uniqueName}_${VISIBLE_INDEX_LOCAL_STORAGE_KEY}`,
      []
    );

  const [functionId, setFunctionId] = useState("function1");
  const [isAddingAllColumns, setIsAddingAllColumns] = useState(false);
  const [addAllColumnsError, setAddAllColumnsError] = useState(false);

  // Handle what happens when the user selects an option from the Query Field Selector. If a dynamic
  // field is selected, verify we are at a point where it can be added.
  useEffect(() => {
    if (selectedField && indexMapping) {
      // Check if it's a dynamic type.
      if (selectedField.dynamicField) {
        if (dynamicFieldValue) {
          switch (selectedField.dynamicField.type) {
            case "managedAttribute":
              const managedAttributeValues: ManagedAttributeSearchStates =
                JSON.parse(dynamicFieldValue);
              if (managedAttributeValues?.selectedManagedAttribute?.id) {
                setIsValidField(true);
                return;
              }
              break;
            case "fieldExtension":
              const fieldExtensionValues: FieldExtensionSearchStates =
                JSON.parse(dynamicFieldValue);
              if (
                fieldExtensionValues.selectedExtension &&
                fieldExtensionValues.selectedField
              ) {
                setIsValidField(true);
                return;
              }
              break;
            case "relationshipPresence":
              const relationshipPresenceValues: RelationshipPresenceSearchStates =
                JSON.parse(dynamicFieldValue);
              if (relationshipPresenceValues.selectedRelationship) {
                setIsValidField(true);
                return;
              }
              break;
            case "identifier":
              const identifierValues: IdentifierSearchStates =
                JSON.parse(dynamicFieldValue);
              if (identifierValues?.selectedIdentifier) {
                setIsValidField(true);
                return;
              }
              break;
            case "columnFunction":
              const parsedValue = JSON.parse(dynamicFieldValue);
              const columnFunctionValues: FunctionDef = Object.values(
                parsedValue
              )[0] as any;
              if (
                columnFunctionValues.functionDef === "CONVERT_COORDINATES_DD" ||
                (columnFunctionValues.functionDef === "CONCAT" &&
                  (columnFunctionValues.params?.items?.length ?? 0) > 1)
              ) {
                setIsValidField(true);
                return;
              }
              break;
            case "classification":
              const classificationValues: ClassificationSearchStates =
                JSON.parse(dynamicFieldValue);
              if (classificationValues?.selectedClassificationRank) {
                setIsValidField(true);
                return;
              }
              break;
            case "imageLink":
              const imageLinkValues: ImageLinkStates =
                JSON.parse(dynamicFieldValue);
              if (imageLinkValues?.selectedImageType) {
                setIsValidField(true);
                return;
              }
              break;
          }
        }
      } else {
        // Regular field selected, not dynamic and requires more options.
        setIsValidField(true);
        return;
      }
    }

    setIsValidField(false);
  }, [selectedField, dynamicFieldValue, indexMapping]);

  // Reset the dynamic field value so it doesn't get mixed with another one.
  useEffect(() => {
    setDynamicFieldValue(undefined);
  }, [selectedField]);

  const onColumnItemDelete = (columnId: string) => {
    const newDisplayedColumns = displayedColumns.filter(
      (column) => column.id !== columnId
    );
    setDisplayedColumns(newDisplayedColumns);

    // Do not save it locally when in export mode, since you can delete columns that are mandatory.
    if (!exportMode) {
      setLocalStorageDisplayedColumns(
        newDisplayedColumns.map((column) => column?.columnSelectorString ?? "")
      );
    }
  };

  const onColumnItemChangeOrder = (
    direction: "up" | "down",
    columnId: string
  ) => {
    // Create a copy of the displayedColumns array
    const newDisplayedColumns = [...displayedColumns];

    // Find the index of the column to be moved
    const columnIndex = newDisplayedColumns.findIndex(
      (column) => column.id === columnId
    );

    // Check if the column exists and the direction is valid
    if (columnIndex !== -1 && (direction === "up" || direction === "down")) {
      // Swap the column with its neighbor based on direction
      const targetIndex =
        direction === "up" ? columnIndex - 1 : columnIndex + 1;

      // Check if the target index is within bounds
      if (targetIndex >= 0 && targetIndex < newDisplayedColumns.length) {
        // Swap elements:
        [newDisplayedColumns[columnIndex], newDisplayedColumns[targetIndex]] = [
          newDisplayedColumns[targetIndex],
          newDisplayedColumns[columnIndex]
        ];
      }
    }

    // Update the displayedColumns state with the modified array
    setDisplayedColumns(newDisplayedColumns);

    // Update local storage if not in export mode
    if (!exportMode) {
      setLocalStorageDisplayedColumns(
        newDisplayedColumns.map((column) => column?.columnSelectorString ?? "")
      );
    }
  };

  const onColumnItemChangeHeader = (headerValue: string, columnId: string) => {
    // This operation should not be possible if not in export mode.
    if (!exportMode) {
      return;
    }

    // Create a copy of the displayedColumns array
    const newDisplayedColumns = [...displayedColumns];

    // Find the index of the column to be moved
    const columnIndex = newDisplayedColumns.findIndex(
      (column) => column.id === columnId
    );

    if (columnIndex !== -1) {
      newDisplayedColumns[columnIndex].exportHeader = headerValue;
    }

    // Update the displayedColumns state with the modified array
    setDisplayedColumns(newDisplayedColumns);
  };

  const onColumnReset = async () => {
    setSelectedField(undefined);

    // This action can be not be performed in export mode.
    if (!exportMode && defaultColumns) {
      setLocalStorageDisplayedColumns(
        defaultColumns.map((column) => column?.id ?? "")
      );
    }
  };

  const onColumnItemInsert = async () => {
    if (isValidField && selectedField && indexMapping) {
      const generatedColumnPath = generateColumnPath({
        indexMapping: selectedField,
        dynamicFieldValue
      });

      const newColumnDefinition = await generateColumnDefinition({
        indexMappings: indexMapping,
        dynamicFieldsMappingConfig,
        path: generatedColumnPath,
        defaultColumns,
        apiClient
      });

      if (newColumnDefinition) {
        // If the column already exists do not add it again.
        if (
          displayedColumns.find(
            (column) =>
              column.columnSelectorString ===
              newColumnDefinition.columnSelectorString
          )
        ) {
          setSelectedField(undefined);
          return;
        }

        // Add new option to the bottom of the list.
        const newDisplayedColumns: TableColumn<TData>[] = [
          ...displayedColumns,
          newColumnDefinition
        ];

        setDisplayedColumns(newDisplayedColumns);
        setSelectedField(undefined);
        // increase function ID
        setFunctionId(
          (funcId) => "function" + (parseInt(funcId.substring(8), 10) + 1)
        );
        // Do not save when in export mode since manage fields that are mandatory to the list view.
        if (!exportMode) {
          setLocalStorageDisplayedColumns(
            newDisplayedColumns.map(
              (column) => column?.columnSelectorString ?? ""
            )
          );
        }
      }
    }
  };

  const onColumnItemSelected = (columnPath: string) => {
    if (indexMapping) {
      const columnIndex = indexMapping.find(
        (index) => index.value === columnPath
      );
      if (columnIndex) {
        setSelectedField(columnIndex);
      }
    }
  };

  // Filter the list to not include columns that cannot be removed/exported.
  const displayedColumnsFiltered = useMemo(() => {
    return displayedColumns.filter((column) => {
      if (exportMode) {
        if ((column as any)?.managedAttribute) {
          return true;
        }
        return !(nonExportableColumns ?? []).some((id) =>
          (column?.id ?? "").startsWith(id)
        );
      }
      return true;
    });
  }, [displayedColumns, exportMode]);

  const indexMappingFiltered = useMemo(() => {
    if (indexMapping) {
      return indexMapping.filter((mapping) => {
        // Query builder only fields cannot be displayed or exported as columns.
        if (!isColumnSelectable(mapping)) {
          return false;
        }

        // Check if it's already been used, does not need to shown again since they are already displaying it.
        const alreadyUsed = displayedColumns?.find((column) => {
          // Check if it's a nested field or normal field:
          if (mapping.parentType) {
            return mapping?.value === column?.columnSelectorString;
          } else {
            return mapping?.label === column?.columnSelectorString;
          }
        });
        if (alreadyUsed) {
          return false;
        }

        // Special handling for imageLink dynamic fields: if all supported image types
        // (or ORIGINAL when in export mode) are already displayed, do not show the
        // generic imageLink option in the add-column list.
        if (mapping.dynamicField?.type === "imageLink") {
          const displayedImageTypes = displayedColumns
            .map((c) =>
              c?.columnSelectorString?.startsWith("imageLink/")
                ? c.columnSelectorString.split("/")[1]
                : undefined
            )
            .filter((v) => v !== undefined) as string[];

          const neededTypes = exportMode
            ? ["ORIGINAL"]
            : SUPPORTED_DERIVATIVE_TYPES;

          const displayedSet = new Set(displayedImageTypes);
          const allDisplayed = neededTypes.every((t) => displayedSet.has(t));
          if (allDisplayed) return false;
        }

        if (exportMode) {
          return !(nonExportableColumns ?? []).some((id) =>
            mapping?.parentType
              ? (mapping?.value ?? "").startsWith(id)
              : (mapping?.label ?? "").startsWith(id)
          );
        } else {
          return !(mandatoryDisplayedColumns ?? []).some((id) =>
            mapping?.parentType
              ? (mapping?.value ?? "").startsWith(id)
              : (mapping?.label ?? "").startsWith(id)
          );
        }
      });
    }
    return undefined;
  }, [indexMapping, exportMode, displayedColumns]);

  const standardColumnsToAdd = (indexMappingFiltered ?? []).filter(
    (mapping) =>
      mapping.hideField === false &&
      !(mapping.parentPath && mapping.dynamicField?.nestedRows) &&
      (!mapping.dynamicField || mapping.dynamicField.type === "vocabulary")
  );

  const onRemoveAllColumns = () => {
    if (
      !exportMode ||
      disabled ||
      isAddingAllColumns ||
      displayedColumnsFiltered.length === 0
    ) {
      return;
    }

    if (
      window.confirm(
        formatMessage({ id: "columnSelector_removeAllColumnsConfirm" })
      )
    ) {
      setDisplayedColumns([]);
      setSelectedField(undefined);
      setAddAllColumnsError(false);
    }
  };

  const onAddAllStandardColumns = async () => {
    if (!exportMode || !indexMapping || disabled || isAddingAllColumns) {
      return;
    }

    setIsAddingAllColumns(true);
    setAddAllColumnsError(false);

    try {
      const newDisplayedColumns = [...displayedColumns];

      for (const mapping of standardColumnsToAdd) {
        const path = generateColumnPath({ indexMapping: mapping });

        const definition = await generateColumnDefinition({
          indexMappings: indexMapping,
          dynamicFieldsMappingConfig,
          path,
          defaultColumns,
          apiClient
        });

        if (
          definition &&
          !newDisplayedColumns.some(
            (column) =>
              (definition.columnSelectorString &&
                column.columnSelectorString ===
                  definition.columnSelectorString) ||
              (definition.id && column.id === definition.id)
          )
        ) {
          newDisplayedColumns.push(definition);
        }
      }

      setDisplayedColumns(newDisplayedColumns);
      setSelectedField(undefined);
    } catch {
      setAddAllColumnsError(true);
    } finally {
      setIsAddingAllColumns(false);
    }
  };

  return (
    <>
      {loading || !indexMappingFiltered || !indexMapping ? (
        <LoadingSpinner loading={loading} />
      ) : (
        <>
          <strong>
            <DinaMessage id="columnSelector_addNewColumn" />
          </strong>
          <QueryFieldSelector
            indexMap={indexMappingFiltered}
            currentField={selectedField?.value}
            setField={onColumnItemSelected}
            isInColumnSelector={true}
          />
          {selectedField?.dynamicField?.type === "managedAttribute" && (
            <QueryRowManagedAttributeSearch
              indexMap={indexMapping}
              managedAttributeConfig={selectedField}
              isInColumnSelector={true}
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
            />
          )}
          {selectedField?.dynamicField?.type === "fieldExtension" && (
            <QueryRowFieldExtensionSearch
              fieldExtensionConfig={selectedField}
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
              isInColumnSelector={true}
            />
          )}
          {selectedField?.dynamicField?.type === "identifier" && (
            <QueryRowIdentifierSearch
              indexMap={indexMapping}
              identifierConfig={selectedField}
              isInColumnSelector={true}
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
            />
          )}
          {selectedField?.dynamicField?.type === "relationshipPresence" && (
            <QueryRowRelationshipPresenceSearch
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
              indexMapping={indexMapping}
              isInColumnSelector={true}
            />
          )}
          {selectedField?.dynamicField?.type === "columnFunction" && (
            <QueryRowColumnFunctionInput
              functionId={functionId}
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
              indexMapping={indexMapping}
              isInColumnSelector={true}
            />
          )}
          {selectedField?.dynamicField?.type === "classification" && (
            <QueryRowClassificationSearch
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
              isInColumnSelector={true}
            />
          )}
          {selectedField?.dynamicField?.type === "imageLink" && (
            <QueryRowImageLink
              setValue={setDynamicFieldValue}
              value={dynamicFieldValue}
              exportMode={exportMode}
              excludedImageTypes={
                displayedColumns
                  .map((c) =>
                    c?.columnSelectorString?.startsWith("imageLink/")
                      ? c.columnSelectorString.split("/")[1]
                      : undefined
                  )
                  .filter((v) => v !== undefined) as string[]
              }
            />
          )}
          <div className="mt-2 d-grid">
            <Button
              className="btn btn-primary"
              disabled={!isValidField || disabled || isAddingAllColumns}
              onClick={onColumnItemInsert}
            >
              <FaPlus className="me-2" />
              <DinaMessage id="columnSelector_addColumnButton" />
            </Button>

            {exportMode && (
              <>
                <div className="d-flex flex-wrap gap-2 mt-2">
                  <Button
                    type="button"
                    variant="outline-primary"
                    className="flex-grow-1"
                    disabled={
                      disabled ||
                      isAddingAllColumns ||
                      standardColumnsToAdd.length === 0
                    }
                    onClick={onAddAllStandardColumns}
                  >
                    <DinaMessage id="columnSelector_addAllStandardColumns" />
                  </Button>

                  <Button
                    type="button"
                    variant="outline-danger"
                    className="flex-grow-1"
                    disabled={
                      disabled ||
                      isAddingAllColumns ||
                      displayedColumnsFiltered.length === 0
                    }
                    onClick={onRemoveAllColumns}
                  >
                    <DinaMessage id="columnSelector_removeAllColumns" />
                  </Button>
                </div>
                <div className="form-text">
                  <DinaMessage id="columnSelector_addAllStandardColumnsHelp" />
                </div>
                {addAllColumnsError && (
                  <div className="text-danger" role="alert">
                    <DinaMessage id="columnSelector_addAllColumnsError" />
                  </div>
                )}
              </>
            )}
          </div>
          <br />

          {displayedColumnsFiltered.length > 0 && (
            <>
              <strong>
                <DinaMessage
                  id={
                    exportMode
                      ? "columnSelector_columnsToBeExported"
                      : "columnSelector_currentlyDisplayed"
                  }
                />
              </strong>
              {displayedColumnsFiltered.map((column, index) => {
                return (
                  <ColumnItem
                    key={column.id}
                    column={column}
                    isTop={index === 0}
                    isBottom={index === displayedColumnsFiltered.length - 1}
                    isMandatoryField={
                      exportMode
                        ? false
                        : (mandatoryDisplayedColumns ?? []).some((id) =>
                            (column?.id ?? "").startsWith(id)
                          )
                    }
                    isExportMode={exportMode ?? false}
                    isDisabled={!!disabled || isAddingAllColumns}
                    onColumnItemDelete={onColumnItemDelete}
                    onColumnItemChangeOrder={onColumnItemChangeOrder}
                    onColumnItemChangeHeader={onColumnItemChangeHeader}
                  />
                );
              })}
            </>
          )}

          {!exportMode && (
            <>
              <br />
              <div className="mt-2 d-grid">
                <Button
                  className="btn btn-secondary"
                  onClick={onColumnReset}
                  variant="secondary"
                >
                  <FaArrowRotateLeft className="me-2" />
                  <DinaMessage id="columnSelector_resetButton" />
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
