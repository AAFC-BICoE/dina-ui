import React, { useRef, useState } from "react";
import { TransformToDSLProps, ESIndexMapping } from "../../types";
import { useIntl } from "react-intl";
import Select from "react-select";
import { useEffect } from "react";
import {
  GROUP_SCOPE,
  ResourceSelect,
  SelectOption,
  SimpleSearchFilterBuilder,
  useAccount
} from "common-ui";
import { ManagedAttribute } from "@dina-ui/types/collection-api";
import QueryBuilderNumberSearch, {
  transformNumberSearchToDSL,
  validateNumber
} from "./QueryBuilderNumberSearch";
import QueryBuilderDateSearch, {
  transformDateSearchToDSL,
  validateDate
} from "./QueryBuilderDateSearch";
import QueryBuilderBooleanSearch from "./QueryBuilderBooleanSearch";
import QueryBuilderTextSearch, {
  transformTextSearchToDSL
} from "./QueryBuilderTextSearch";
import _ from "lodash";
import { PersistedResource } from "kitsu";
import { fieldValueToIndexSettings } from "../useQueryBuilderConfig";
import { ValidationResult } from "../query-builder-elastic-search/QueryBuilderElasticSearchValidator";
import { useQueryBuilderEnterToSearch } from "../query-builder-core-components/useQueryBuilderEnterToSearch";
import { useQueryBuilderContext } from "../QueryBuilder";
import { COLLECTION_MANAGED_ATTRIBUTE_ID } from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";
import { Z_INDEX } from "../../../z-index/zIndex";
import { includedTypeQuery } from "../query-builder-elastic-search/QueryBuilderElasticSearchExport";

interface QueryBuilderManagedAttributeSearchProps {
  /**
   * Retrieve the current value from the Query Builder.
   */
  value?: string;

  /**
   * Pass the selected value to the Query Builder to store.
   */
  setValue?: (fieldPath: string) => void;

  /**
   * Managed attribute field settings. This is passed to the QueryPage from the Dynamic Mapping
   * config and will be used to determine what endpoint to use to retrieve the managed attributes.
   */
  managedAttributeConfig?: ESIndexMapping;

  /**
   * All the possible field settings, this is for linking it to a managed attribute in the index map.
   */
  indexMap?: ESIndexMapping[];

  /**
   * If being used in the column selector, operators do not need to be displayed.
   */
  isInColumnSelector: boolean;
}

export interface ManagedAttributeOption extends SelectOption<string> {
  type: string;
  acceptedValues?: string[] | null;
}

export interface ManagedAttributeSearchStates {
  /** The key of the selected managed attribute to search against. */
  selectedManagedAttribute?: PersistedResource<ManagedAttribute>;

  /** If possible, the managed attribute config from the index map */
  selectedManagedAttributeConfig?: ESIndexMapping;

  /** The type of the selected managed attribute. */
  selectedType: string;

  /** Operator to be used on the managed attribute search. */
  selectedOperator: string;

  /** The value the user wishes to search. */
  searchValue: string;

  /** UUID of a managed attribute to load in directly. Used for the query URL case. */
  preloadId?: string;
}

export default function QueryRowManagedAttributeSearch({
  value,
  setValue,
  managedAttributeConfig,
  indexMap,
  isInColumnSelector
}: QueryBuilderManagedAttributeSearchProps) {
  const { formatMessage, locale } = useIntl();
  const { groupNames } = useAccount();

  // Used for submitting the query builder if pressing enter on a text field inside of the QueryBuilder.
  const onKeyDown = useQueryBuilderEnterToSearch(isInColumnSelector);

  const [managedAttributeState, setManagedAttributeState] =
    useState<ManagedAttributeSearchStates>(() =>
      value
        ? JSON.parse(value)
        : {
            searchValue: "",
            selectedOperator: "",
            selectedManagedAttribute: undefined,
            selectedManagedAttributeConfig: undefined,
            selectedType: ""
          }
    );

  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);

  // Used to perform the search once a preloaded managed attribute (query URL) has been loaded in.
  const { performSubmit } = useQueryBuilderContext(false) || {};
  const [submitAfterPreload, setSubmitAfterPreload] = useState<boolean>(false);

  useEffect(() => {
    // Once the menu is open, preload id should be reset since the user wants to choose
    // a different option.
    if (isMenuOpen && managedAttributeState.preloadId) {
      setManagedAttributeState((prevState) => ({
        ...prevState,
        preloadId: undefined
      }));
    }
  }, [isMenuOpen]);

  // The last value this component sent to the Query Builder.
  const lastSentValue = useRef<string | undefined>(undefined);

  // Convert the state in this component to a value that can be stored in the Query Builder.
  function sendToQueryBuilder(state: ManagedAttributeSearchStates) {
    if (!setValue) {
      return;
    }
    const newValue = JSON.stringify(state);
    if (newValue === value || newValue === lastSentValue.current) {
      return;
    }
    lastSentValue.current = newValue;
    setValue(newValue);
  }

  // Catches state changes not sent directly from an event handler (e.g. operator defaults, preload).
  useEffect(() => {
    sendToQueryBuilder(managedAttributeState);
  }, [managedAttributeState, setValue]);

  // Convert a value from Query Builder into the Managed Attribute State in this component.
  // Dependent on the managedAttributeConfig to indicate when it's changed.
  useEffect(() => {
    if (!value) {
      return;
    }

    // Ignore our own update coming back from the Query Builder.
    if (value === lastSentValue.current) {
      return;
    }

    setManagedAttributeState(JSON.parse(value));
  }, [managedAttributeConfig, value]);

  // The search performed when loading the query URL could not include this managed attribute
  // since it was not loaded yet. Once the Query Builder has the loaded managed attribute, search
  // again.
  useEffect(() => {
    if (!submitAfterPreload || !value) {
      return;
    }
    const queryBuilderState: ManagedAttributeSearchStates = JSON.parse(value);
    if (
      queryBuilderState.selectedManagedAttribute &&
      queryBuilderState.selectedType &&
      !queryBuilderState.preloadId
    ) {
      setSubmitAfterPreload(false);
      performSubmit?.();
    }
  }, [submitAfterPreload, value, performSubmit]);

  const managedAttributeSelected =
    managedAttributeState.selectedManagedAttribute;

  // Determine the type of the selected managed attribute.
  const managedAttributeType = managedAttributeSelected?.acceptedValues
    ? "PICK_LIST"
    : managedAttributeSelected?.vocabularyElementType ?? "";

  const supportedOperatorsForType: (type: string) => string[] = (type) => {
    switch (type) {
      case "INTEGER":
      case "DECIMAL":
        return [
          "equals",
          "notEquals",
          "in",
          "notIn",
          "between",
          "greaterThan",
          "greaterThanOrEqualTo",
          "lessThan",
          "lessThanOrEqualTo",
          "empty",
          "notEmpty"
        ];
      case "DATE":
        return [
          "equals",
          "notEquals",
          "containsDate",
          "between",
          "in",
          "notIn",
          "greaterThan",
          "greaterThanOrEqualTo",
          "lessThan",
          "lessThanOrEqualTo",
          "empty",
          "notEmpty"
        ];
      case "PICK_LIST":
        return [
          "equals",
          "notEquals",
          "wildcard",
          "in",
          "notIn",
          "empty",
          "notEmpty"
        ];
      case "BOOL":
        return ["equals", "empty", "notEmpty"];
      case "STRING":
        return [
          "exactMatch",
          "wildcard",
          "in",
          "notIn",
          // Check if the managed attribute contains keyword numeric support.
          managedAttributeState?.selectedManagedAttributeConfig
            ?.keywordNumericSupport
            ? "between"
            : undefined,
          "startsWith",
          "notEquals",
          "empty",
          "notEmpty"
        ].filter((option) => option !== undefined) as string[];
      default:
        return [];
    }
  };

  // Generate the operator options
  const operatorOptions = supportedOperatorsForType(managedAttributeType).map<
    SelectOption<string>
  >((option) => ({
    label: formatMessage({ id: "queryBuilder_operator_" + option }),
    value: option
  }));

  // Currently selected option, if no option can be found just select the first one.
  const selectedOperator = operatorOptions?.find(
    (operator) => operator.value === managedAttributeState.selectedOperator
  );

  // Determine the value input to display based on the type.
  const supportedValueForType = (type: string) => {
    const operator = managedAttributeState.selectedOperator;

    // If the operator is "empty" or "not empty", do not display anything.
    if (operator === "empty" || operator === "notEmpty") {
      return <></>;
    }

    const commonProps = {
      matchType: operator,
      value: managedAttributeState.searchValue,
      setValue: (userInput) => {
        const newState = {
          ...managedAttributeState,
          searchValue: userInput ?? ""
        };
        setManagedAttributeState(newState);
        // Send right away instead of from an effect so fast typing doesn't chain effect updates.
        sendToQueryBuilder(newState);
      }
    };

    switch (type) {
      case "INTEGER":
      case "DECIMAL":
        return <QueryBuilderNumberSearch {...commonProps} />;
      case "DATE":
        return <QueryBuilderDateSearch {...commonProps} />;
      case "PICK_LIST":
        const pickListOptions =
          managedAttributeSelected?.acceptedValues?.map((pickOption) => ({
            value: pickOption,
            label: pickOption
          })) ?? [];

        switch (operator) {
          case "in":
          case "notIn":
            return (
              <Select
                options={pickListOptions}
                className={`col ps-0`}
                value={(
                  managedAttributeState.searchValue?.split(",") ?? []
                ).map((val) => {
                  return pickListOptions.find(
                    (pickOption) => pickOption.value === val
                  );
                })}
                placeholder={formatMessage({
                  id: "queryBuilder_pickList_multiple_placeholder"
                })}
                isMulti={true}
                onChange={(pickListOption) =>
                  setManagedAttributeState({
                    ...managedAttributeState,
                    searchValue: (pickListOption.flat() ?? [])
                      .map((item) => item?.value ?? "")
                      .join(",")
                  })
                }
                onKeyDown={onKeyDown}
                styles={{
                  menu: (base) => ({
                    ...base,
                    zIndex: Z_INDEX.dropdown
                  })
                }}
              />
            );

          case "wildcard":
            return <QueryBuilderTextSearch {...commonProps} />;

          // All other operators
          default:
            return (
              <Select
                options={pickListOptions}
                className={`col ps-0`}
                value={pickListOptions?.find(
                  (pickOption) =>
                    pickOption.value === managedAttributeState.searchValue
                )}
                placeholder={formatMessage({
                  id: "queryBuilder_pickList_placeholder"
                })}
                onChange={(pickListOption) =>
                  setManagedAttributeState({
                    ...managedAttributeState,
                    searchValue: pickListOption?.value ?? ""
                  })
                }
                onKeyDown={onKeyDown}
                styles={{
                  menu: (base) => ({
                    ...base,
                    zIndex: Z_INDEX.dropdown
                  })
                }}
              />
            );
        }
      case "BOOL":
        // Automatically set the boolean value to true if it's not preset.
        if (
          managedAttributeState.searchValue !== "true" &&
          managedAttributeState.searchValue !== "false"
        ) {
          setManagedAttributeState({
            ...managedAttributeState,
            searchValue: "true"
          });
        }
        return <QueryBuilderBooleanSearch {...commonProps} />;
      case "STRING":
        return <QueryBuilderTextSearch {...commonProps} />;
      default:
        return <></>;
    }
  };

  // Set the type and the operator if the managed attribute selected has changed.
  if (
    managedAttributeState.selectedType === "" &&
    managedAttributeType !== ""
  ) {
    setManagedAttributeState({
      ...managedAttributeState,
      selectedType: managedAttributeType
    });
  }
  if (!selectedOperator && operatorOptions?.[0]) {
    setManagedAttributeState({
      ...managedAttributeState,
      selectedOperator: operatorOptions?.[0]?.value ?? ""
    });
  }

  return (
    <div className={isInColumnSelector ? "" : "row d-flex flex-row"}>
      {/* Managed Attribute Selection */}
      <ResourceSelect<ManagedAttribute>
        filter={(input: string) =>
          SimpleSearchFilterBuilder.create<ManagedAttribute>()
            // Either preload by ID or search by name.
            .when(
              managedAttributeState.preloadId !== undefined,

              // If TRUE (preloadId exists), filter by UUID.
              (builder) =>
                builder.where("uuid", "EQ", managedAttributeState.preloadId!),

              // If FALSE (no preloadId), use the searchFilter for the input.
              (builder) => builder.searchFilter("name", input)
            )

            // Managed attribute component is not used for object store for example.
            .when(
              !!managedAttributeConfig?.dynamicField?.component &&
                managedAttributeConfig?.dynamicField?.component !== "ENTITY",
              // If TRUE, add the component filter.
              // NOTE: Since Object Store is still using Managed Attributes and not controlled
              // vocabulary, we will temporarly just add the controlledVocabulary filter here. Once
              // object store is also migrated, this should be moved to the root query.
              (builder) =>
                builder
                  .where(
                    "dinaComponent" as any,
                    "EQ",
                    managedAttributeConfig?.dynamicField?.component
                  )
                  .where(
                    "controlledVocabulary.uuid" as any,
                    "EQ",
                    COLLECTION_MANAGED_ATTRIBUTE_ID
                  )
            )
            .when(
              !!managedAttributeConfig?.dynamicField?.controlledVocabularyId,
              (builder) =>
                builder.where(
                  "controlledVocabulary.uuid" as any,
                  "EQ",
                  managedAttributeConfig?.dynamicField?.controlledVocabularyId!
                )
            )
            .build()
        }
        model={managedAttributeConfig?.dynamicField?.apiEndpoint ?? ""}
        groupBy="group"
        // The preloaded managed attribute could be from any group, so no scopes are applied.
        scopes={
          managedAttributeState.preloadId
            ? []
            : [GROUP_SCOPE(groupNames ?? [], formatMessage)]
        }
        defaultScopes={{ groupFilter: "allGroups" }}
        optionLabel={(attribute) => {
          // Attempt to display the multilingual title if it exists, otherwise fallback to name, key, or id.
          if ((attribute as any)?.multilingualTitle?.titles?.length) {
            const titleForCurrentLocale = (
              attribute as any
            ).multilingualTitle.titles.find((title) => title.lang === locale);

            if (titleForCurrentLocale) {
              return titleForCurrentLocale.title;
            }
          }

          return (
            _.get(attribute, "name") ||
            _.get(attribute, "key") ||
            _.get(attribute, "id") ||
            ""
          );
        }}
        isMulti={false}
        placeholder={formatMessage({
          id: managedAttributeConfig?.dynamicField?.nestedRows
            ? "queryBuilder_tabularResultColumn_placeholder"
            : "queryBuilder_managedAttribute_placeholder"
        })}
        pageSize={1000}
        onDataLoaded={(data) => {
          if (managedAttributeState.preloadId && data?.length === 1) {
            const fieldPath =
              (managedAttributeConfig?.path ?? "") + "." + (data[0].key ?? "");

            // Clear the preloadId once loaded, otherwise this would keep re-applying the
            // selection on every render.
            setManagedAttributeState({
              ...managedAttributeState,
              selectedManagedAttribute: data[0],
              selectedManagedAttributeConfig: fieldValueToIndexSettings(
                fieldPath,
                indexMap ?? []
              ),
              preloadId: undefined
            });
            setSubmitAfterPreload(!isInColumnSelector);
          }
        }}
        onChange={(newValue) => {
          const fieldPath =
            (managedAttributeConfig?.path ?? "") +
            "." +
            ((newValue as PersistedResource<ManagedAttribute>).key ?? "");

          setManagedAttributeState({
            ...managedAttributeState,
            selectedManagedAttribute:
              newValue as PersistedResource<ManagedAttribute>,
            selectedManagedAttributeConfig: fieldValueToIndexSettings(
              fieldPath,
              indexMap ?? []
            ),
            selectedOperator: "",
            selectedType: "",
            searchValue: ""
          });
        }}
        value={managedAttributeSelected}
        selectProps={{
          controlShouldRenderValue: true,
          isClearable: false,
          className: isInColumnSelector
            ? "ps-0 mt-2"
            : "col me-1 ms-2 ps-0 flex-grow-half",
          onKeyDown,
          captureMenuScroll: true,
          menuPlacement: isInColumnSelector ? "bottom" : "auto",
          menuPortalTarget: isInColumnSelector ? document.body : undefined,
          menuShouldScrollIntoView: false,
          minMenuHeight: 600,
          onMenuOpen: () => {
            setIsMenuOpen(true);
          },
          onMenuClose: () => {
            setIsMenuOpen(false);
          }
        }}
        omitNullOption={true}
      />

      {/* Operator */}
      {!isInColumnSelector && operatorOptions.length !== 0 ? (
        <Select<SelectOption<string>>
          options={operatorOptions}
          className={`col me-1 ps-0 flex-grow-half`}
          value={selectedOperator}
          onChange={(selected) =>
            setManagedAttributeState({
              ...managedAttributeState,
              selectedOperator: selected?.value ?? ""
            })
          }
          captureMenuScroll={true}
          menuPlacement={isInColumnSelector ? "bottom" : "auto"}
          menuShouldScrollIntoView={false}
          minMenuHeight={600}
          menuPortalTarget={document.body}
          styles={{
            menuPortal: (base) => ({ ...base, zIndex: Z_INDEX.dropdown }),
            menu: (base) => ({
              ...base,
              zIndex: Z_INDEX.dropdown
            })
          }}
        />
      ) : (
        <></>
      )}

      {/* Value Searching (changes based on the type selected) */}
      {!isInColumnSelector && (
        <div className="col ps-0 flex-grow-expand">
          {supportedValueForType(managedAttributeType)}
        </div>
      )}
    </div>
  );
}

/**
 * Using the query row for a managed attribute search, generate the elastic search request to be
 * made.
 */
export function transformManagedAttributeToDSL({
  value,
  fieldInfo,
  indexMap
}: TransformToDSLProps): any {
  // Parse the managed attribute search options. Trim the search value.
  let managedAttributeSearchValue: ManagedAttributeSearchStates;
  try {
    managedAttributeSearchValue = JSON.parse(value);
  } catch (e) {
    console.error(e);
    return;
  }
  managedAttributeSearchValue.searchValue =
    managedAttributeSearchValue.searchValue.trim();

  if (
    managedAttributeSearchValue.selectedOperator !== "empty" &&
    managedAttributeSearchValue.selectedOperator !== "notEmpty"
  ) {
    if (!managedAttributeSearchValue.searchValue) {
      return undefined;
    }
  }

  // Selected type needs to exist for a search to be performed properly.
  if (!managedAttributeSearchValue.selectedType) {
    return undefined;
  }

  const fieldPath: string =
    fieldInfo?.path +
    "." +
    managedAttributeSearchValue.selectedManagedAttribute?.key;

  if (fieldInfo?.dynamicField?.nestedRows) {
    return transformNestedRowsToDSL(
      managedAttributeSearchValue,
      fieldPath,
      fieldInfo
    );
  }

  // Check if managed attribute can be found within the index map.
  const managedAttributeFieldInfo = fieldValueToIndexSettings(
    fieldPath,
    indexMap ?? []
  );

  const commonProps = {
    fieldPath,
    operation: managedAttributeSearchValue.selectedOperator,
    queryType: "",
    value: managedAttributeSearchValue.searchValue,
    fieldInfo: managedAttributeFieldInfo
      ? managedAttributeFieldInfo
      : ({
          ...fieldInfo,
          distinctTerm: false,

          // All managed attributes have keyword support.
          keywordMultiFieldSupport: true
        } as ESIndexMapping)
  };

  return transformByType(managedAttributeSearchValue.selectedType, commonProps);
}

function transformByType(type: string, props: TransformToDSLProps): any {
  switch (type) {
    case "INTEGER":
    case "DECIMAL":
      return transformNumberSearchToDSL(props);
    case "DATE":
      return transformDateSearchToDSL(props);
    case "PICK_LIST":
    case "STRING":
    case "BOOL":
      return transformTextSearchToDSL(props);
  }

  throw new Error("Unsupported managed attribute type: " + type);
}

/** Operators matching records where no row satisfies the opposite operator. */
const NEGATED_ROW_OPERATORS: { [operator: string]: string } = {
  notEquals: "equals",
  notIn: "in",
  empty: "notEmpty"
};

/**
 * Search a key of rows mapped as nested inside of the included section. The query of the key is
 * built without the relationship, then wrapped by both nested levels.
 */
function transformNestedRowsToDSL(
  { selectedType, selectedOperator, searchValue }: ManagedAttributeSearchStates,
  fieldPath: string,
  fieldInfo: ESIndexMapping
): any {
  const negatedOperator = NEGATED_ROW_OPERATORS[selectedOperator];

  const rowQuery = transformByType(selectedType, {
    fieldPath,
    operation: negatedOperator ?? selectedOperator,
    queryType: "",
    value: searchValue,
    fieldInfo: {
      ...fieldInfo,
      parentType: undefined,
      distinctTerm: false,
      // Only text columns are indexed with a keyword sub-field.
      keywordMultiFieldSupport:
        selectedType === "STRING" || selectedType === "PICK_LIST"
    }
  });

  const query = {
    nested: {
      path: "included",
      query: {
        bool: {
          must: [
            { nested: { path: fieldInfo.path, query: rowQuery } },
            includedTypeQuery(fieldInfo.parentType!)
          ]
        }
      }
    }
  };

  return negatedOperator ? { bool: { must_not: query } } : query;
}

export function validateManagedAttribute(
  fieldName: string,
  value: string,
  _operator: string,
  formatMessage: any
): ValidationResult {
  try {
    // Parse the managed attribute search options. Trim the search value.
    const managedAttributeSearchValue: ManagedAttributeSearchStates =
      JSON.parse(value);
    managedAttributeSearchValue.searchValue =
      managedAttributeSearchValue.searchValue.trim();

    switch (managedAttributeSearchValue.selectedType) {
      case "INTEGER":
      case "DECIMAL":
        return validateNumber(
          fieldName,
          managedAttributeSearchValue.searchValue,
          managedAttributeSearchValue.selectedOperator,
          formatMessage
        );
      case "DATE":
        return validateDate(
          fieldName,
          managedAttributeSearchValue.searchValue,
          managedAttributeSearchValue.selectedOperator,
          formatMessage
        );
    }

    return true;
  } catch {
    return true;
  }
}
