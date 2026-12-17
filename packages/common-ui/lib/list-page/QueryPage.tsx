import { useLocalStorage, writeStorage } from "@rehooks/local-storage";
import { ColumnSort, Row, SortingState } from "@tanstack/react-table";
import { FormikContextType, FormikProps } from "formik";
import { KitsuResource, PersistedResource } from "kitsu";
import _ from "lodash";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
  CSSProperties
} from "react";
import {
  ImmutableTree,
  JsonTree,
  Utils
} from "@react-awesome-query-builder/ui";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useIntl } from "react-intl";
import { Tab, TabList, TabPanel, Tabs } from "react-tabs";
import {
  ColumnSelectorMemo,
  FormikButton,
  ReactTable,
  ReactTableProps,
  useAccount
} from "..";
import { useApiClient } from "../api-client/ApiClientContext";
import { DinaForm, DinaFormSection } from "../formik-connected/DinaForm";
import {
  CheckBoxFieldProps,
  useGroupedCheckBoxes
} from "../formik-connected/GroupedCheckBoxFields";
import { CommonMessage } from "../intl/common-ui-intl";
import {
  AttachSelectedButton,
  AttachSelectedButtonProps,
  BulkActionsDropdown,
  BulkDeleteButtonProps,
  BulkSelectedAction,
  SelectedCountText
} from "../list-page-layout/bulk-buttons";
import { LoadingSpinner } from "../loading-spinner/LoadingSpinner";
import { MultiSortTooltip } from "./MultiSortTooltip";
import {
  QueryBuilderMemo,
  defaultJsonTree,
  defaultQueryTree,
  emptyQueryTree
} from "./query-builder/QueryBuilder";
import {
  applyGroupFilters,
  applyPagination,
  applyRootQuery,
  applySortingRules,
  applySourceFiltering,
  elasticSearchFormatExport,
  processResults
} from "./query-builder/query-builder-elastic-search/QueryBuilderElasticSearchExport";
import {
  hasRelationshipLookup,
  resolveRelationshipLookups
} from "./query-builder/query-builder-elastic-search/QueryBuilderRelationshipLookup";
import {
  CustomViewField,
  useQueryBuilderConfig
} from "./query-builder/useQueryBuilderConfig";
import { DynamicFieldsMappingConfig, TableColumn } from "./types";
import { useSessionStorage } from "usehooks-ts";
import {
  ValidationError,
  getElasticSearchValidationResults
} from "./query-builder/query-builder-elastic-search/QueryBuilderElasticSearchValidator";
import { MemoizedReactTable } from "./QueryPageTable";
import { GroupSelectFieldMemoized } from "./QueryGroupSelection";
import { useRouter } from "next/router";
import {
  parseQueryTreeFromURL,
  serializeQueryTreeToURL
} from "./query-url/queryUtils";
import {
  createLastUsedSavedSearchChangedKey,
  createSessionStorageLastUsedTreeKey
} from "./saved-searches/SavedSearch";

const DEFAULT_PAGE_SIZE: number = 25;
const DEFAULT_SORT: SortingState = [
  {
    id: "createdOn",
    desc: true
  }
];

/**
 * Elastic search by default will only count up to 10,000 records. If the search returns 10,000
 * as the page size, there is a good chance that there is more and the /count endpoint will need
 * to be used to get the actual total.
 */
const MAX_COUNT_SIZE: number = 10000;

/**
 * Generates a consistent storage key for a component's group filter.
 *
 * @param indexName - A unique identifier for the component or page,
 *                    e.g., "material-sample-list".
 * @returns The formatted storage key string, e.g., "dina-material-sample-index_groupStorage".
 */
export const getGroupStorageKey = (indexName: string): string => {
  if (!indexName) {
    console.error("getGroupStorageKey was called with an empty indexName.");
    return "indexName";
  }

  return `${indexName}_groupStorage`;
};

/**
 * Props for the individual tab components used in the QueryPage. Each tab will receive all props,
 * but does not have to use all of them.
 */
export interface QueryPageTabProps<TData extends KitsuResource> {
  data: TData[];
  loading: boolean;
  totalRecords: number;
  columns: TableColumn<TData>[];
  displayedColumns: TableColumn<TData>[];
  pageSize: number;
  pageOffset: number;
  sortingRules: SortingState;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newPageSize: number) => void;
  onSortingChange: (newSort: ColumnSort[]) => void;
  reactTableProps?: Partial<ReactTableProps<TData>>;
  rowStyling?: (row: Row<TData>) => CSSProperties | undefined;
  isFullScreen?: boolean;
  setIsFullScreen?: (value: boolean) => void;
  query?: any; // elastic search query
  CheckBoxField: React.ComponentType<CheckBoxFieldProps<TData>>;
  // Allow additional custom props
  [key: string]: any;
}

/**
 * Configuration for tabs in the QueryPage. Each tab will have its own component and
 * can be used to display the same data in different ways or to
 * display different subsets of data based on the same query.
 */
export interface QueryPageTabConfig<TData extends KitsuResource> {
  id: string;
  labelKey: string; // For i18n
  showActionButtons?: boolean; // Whether to show action buttons (column selector, export, delete, edit) in this tab
  component: React.ComponentType<QueryPageTabProps<TData>>;
  // Optional: Tab-specific configuration
  config?: any;
}

export interface QueryPageProps<TData extends KitsuResource> {
  /**
   * Columns to render on the table. This will also be used to map the data to a specific column.
   *
   * If the column selector is being used, this is the default columns to be shown for new users.
   */
  columns: TableColumn<TData>[];

  /**
   * Used for the listing page to understand which columns can be provided. Filters are generated
   * based on the index provided.
   *
   * Also used to store saved searches under a specific type:
   *
   * `UserPreference.savedSearches.[INDEX_NAME].[SAVED_SEARCH_NAME]`
   *
   * For example, to get the default saved searches for the material sample index:
   * `UserPreference.savedSearches.dina_material_sample_index.default.filters`
   */
  indexName: string;

  /**
   * Used for generating the local storage keys. Every instance of the QueryPage should have it's
   * own unique name.
   *
   * In special cases where you want the sorting, pagination, column selection and other features
   * to remain the same across tables, it can share the same name.
   */
  uniqueName: string;

  /**
   * This is used to indicate to the QueryBuilder all the possible places for dynamic fields to
   * be searched against. It will also define the path and data component if required.
   *
   * Dynamic fields are like Managed Attributes or Field Extensions where they are provided by users
   * or grouped terms.
   */
  dynamicFieldMapping?: DynamicFieldsMappingConfig;

  /**
   * This will add an option to the QueryBuilder to allow users to check if a relationship exists.
   */
  enableRelationshipPresence?: boolean;

  /**
   * Array of relationshipType columns to be excluded from the dropdown menu
   */
  excludedRelationshipTypes?: string[];

  /**
   * IDs of the columns that should always be displayed and cannot be deleted.
   *
   * Uses the startsWith match so you can define the full path or partial paths.
   *
   * Used for the column selector.
   */
  mandatoryDisplayedColumns?: string[];

  /**
   * IDs of the columns that will not be shown in the export field list.
   *
   * Uses the startsWith match so you can define the full path or partial paths.
   *
   * Used for the column selector.
   */
  nonExportableColumns?: string[];

  /**
   * IDs of the columns that should not be displayed in the Query Builder field selector.
   *
   * Uses the startsWith match so you can define the full path or partial paths.
   *
   * Used for the column selector.
   */
  nonSearchableColumns?: string[];

  /**
   * By default, the QueryPage will try sorting using `createdOn` attribute. You can override this
   * setting by providing your own default sort.
   */
  defaultSort?: SortingState;

  /**
   * By default, the page size is 25 (25 items can be displayed per page). If you set this to zero
   * the page size will not be applied to the elastic search query.
   */
  defaultPageSize?: number;

  /**
   * Adds the bulk edit button and the row checkboxes.
   *
   * The query path to perform for bulk editing.
   */
  bulkEditPath?: string;

  /**
   * Adds the data export button.
   */
  dataExportProps?: { dataExportPath: string; entityLink: string };

  /** Adds an "Export Selected Objects" action (object store list only), needs dataExportProps. */
  enableObjectExport?: boolean;

  /** Adds a molecular analysis export action (selected rows only) that goes straight to this page. */
  molecularExportPath?: string;

  /** Query path if user selected only 1 item */
  singleEditPath?: string;

  /** Adds the bulk delete button and the row checkboxes. */
  bulkDeleteButtonProps?: BulkDeleteButtonProps;

  /** Adds actions that apply to the currently selected records. */
  selectedActions?: BulkSelectedAction[];

  attachSelectedButtonsProps?: AttachSelectedButtonProps;

  /**
   * Router path to perform the split from, all of the ids are moved over using local storage.
   */
  bulkSplitPath?: string;

  reactTableProps?:
    | Partial<ReactTableProps<TData>>
    | ((
        responseData: PersistedResource<TData>[] | undefined,
        CheckBoxField: React.ComponentType<CheckBoxFieldProps<TData>>
      ) => Partial<ReactTableProps<TData>>);

  /**
   * When enabled, the user will see the results table with a selection table.
   *
   * QueryBuilder and Saved Searches will appear as normal.
   *
   * Bulk editing mode is disabled in this mode.
   */
  selectionMode?: boolean;

  /**
   * If selection mode is enabled, this must be set.
   *
   * Outside of the QueryPage, a react state must be setup to hold the resources that have been
   * selected.
   *
   * These are the currently selected resources which will be displayed on the right table of the
   * selection mode QueryPage.
   */
  selectionResources?: TData[];

  /**
   * If selection mode is enabled, this must be set.
   *
   * This will be used to set selection mode resources using the ">>" or "<<" options.
   */
  setSelectionResources?: React.Dispatch<React.SetStateAction<TData[]>>;

  /**
   * Event prop triggered when the user changes the sort settings.
   *
   * @param SortingRule[] rules for sorting. Contains the id (column name) and
   *        sorting order.
   */
  onSortedChange?: (newSort: SortingState) => void;

  /**
   * Event when user select data from left to the right table
   * @param selectedData
   * @returns
   */
  onSelect?: (selectedData: TData[]) => void;

  /**
   * Event when user remove data from the right table.
   * @param deselectedData
   * @returns
   */
  onDeselect?: (deselectedData: TData[]) => void;

  /** Called whenever the query's total record count changes. */
  onTotalRecordsChange?: (totalRecords: number) => void;

  /**
   * Boolean flag to display the QueryPage in view mode (no query builder and search bar).
   */
  viewMode?: boolean;

  /**
   * Custom query builder tree used to generate into elastic search.
   */
  customViewQuery?: JsonTree;

  /**
   * When using the custom query builder, should the groups be filtered by the logged in users
   * assigned groups?
   */
  customViewFilterGroups?: boolean;

  /**
   * Use when the documents of the index do not have a group of their own. The group filter is then
   * applied on the included resource of this type. Example: `molecular-analysis-run`
   */
  groupRelationshipType?: string;

  /**
   * Types of included resources pointing to the documents of the index. Since they are not part of
   * the document relationships, the results expose them using their type:
   * `included.<type>.attributes`
   */
  reverseRelationshipTypes?: string[];

  /**
   * Custom elastic search query to use.
   */
  customViewElasticSearchQuery?: any;

  /**
   * Required if view mode is enabled. This is used to provide the fields into the Query Builder
   * configuration which is required for generating the elastic search query.
   */
  customViewFields?: CustomViewField[];

  /**
   * Styling to be applied to each row of the React Table
   */
  rowStyling?: (row: Row<TData>) => CSSProperties | undefined;

  enableDnd?: boolean;

  /**
   * Display the column selector, this will display all the same columns from the QueryBuilder.
   *
   * Default is true.
   */
  enableColumnSelector?: boolean;

  /**
   * Optional tabs configuration. If provided, the results will be rendered
   * in tabs instead of a single table.
   */
  tabs?: QueryPageTabConfig<TData>[];

  /**
   * Default active tab (if tabs are provided)
   */
  defaultTab?: string;

  /** Render a side panel beside the results and outside the results form. */
  resultsAside?: (props: {
    query?: any;
    totalRecords: number;
    loading: boolean;
  }) => React.ReactNode;
}

/**
 * Top level component for displaying an elastic-search listing page.
 *
 * The following features are supported with the QueryPage:
 *
 * * Pagination
 * * Sorting
 * * Filtering using ElasticSearch Indexing
 * * Saved Searches
 * * Column Selector
 * * Multiple View Tabs
 */
export function QueryPage<TData extends KitsuResource>({
  indexName,
  uniqueName,
  dynamicFieldMapping,
  enableRelationshipPresence = false,
  excludedRelationshipTypes,
  mandatoryDisplayedColumns,
  nonExportableColumns,
  nonSearchableColumns,
  columns,
  bulkDeleteButtonProps,
  selectedActions,
  attachSelectedButtonsProps,
  bulkEditPath,
  bulkSplitPath,
  singleEditPath,
  dataExportProps,
  molecularExportPath,
  enableObjectExport,
  reactTableProps,
  defaultSort,
  defaultPageSize,
  selectionMode = false,
  selectionResources: selectedResources,
  setSelectionResources: setSelectedResources,
  onSortedChange,
  viewMode,
  customViewQuery,
  customViewFilterGroups = true,
  groupRelationshipType,
  reverseRelationshipTypes,
  customViewElasticSearchQuery,
  customViewFields,
  rowStyling,
  enableDnd = false,
  onSelect,
  onDeselect,
  onTotalRecordsChange,
  enableColumnSelector = true,
  tabs,
  defaultTab,
  resultsAside
}: QueryPageProps<TData>) {
  // Loading state
  const [loading, setLoading] = useState<boolean>(true);
  const [columnSelectorLoading, setColumnSelectorLoading] =
    useState<boolean>(true);
  const { apiClient } = useApiClient();
  const { formatMessage, formatNumber } = useIntl();
  const { groupNames } = useAccount();
  const isActionTriggeredQuery = useRef(false);
  const router = useRouter();

  // Search results returned by Elastic Search
  const [searchResults, setSearchResults] = useState<TData[]>([]);
  const [elasticSearchQuery, setElasticSearchQuery] = useState();

  // Total number of records from the query. This is not the total displayed on the screen.
  const [totalRecords, setTotalRecords] = useState<number>(0);
  useEffect(() => onTotalRecordsChange?.(totalRecords), [totalRecords]);

  // Columns to be displayed on the table, if column selector is used this can be anything. Default
  // is the columns prop if not being used.
  const [displayedColumns, setDisplayedColumns] = useState<
    TableColumn<TData>[]
  >([]);

  // User applied sorting rules for elastic search to use.
  const localStorageLastUsedSortKey = uniqueName + "-last-used-sort";
  const [sortingRules, setSortingRules] = useLocalStorage<ColumnSort[]>(
    localStorageLastUsedSortKey,
    defaultSort ?? DEFAULT_SORT
  );

  // The pagination size.
  const localStorageLastUsedPageSizeKey = uniqueName + "-last-used-page-size";
  const [pageSize, setPageSize] = useLocalStorage<number>(
    localStorageLastUsedPageSizeKey,
    defaultPageSize ?? DEFAULT_PAGE_SIZE
  );

  // The pagination offset.
  const localStorageLastUsedPageOffsetKey =
    uniqueName + "-last-used-page-offset";
  const [pageOffset, setPageOffset] = useLocalStorage<number>(
    localStorageLastUsedPageOffsetKey,
    0
  );

  // State to store the query tree generated by the Query Builder. This tree is used to store the
  // current values, not the submitted tree.
  const [queryBuilderTree, setQueryBuilderTree] = useState<ImmutableTree>(
    defaultQueryTree()
  );

  // Latest query builder tree, updated as soon as the Query Builder reports a change. Allows a
  // search to be submitted from a query builder component before this component has re-rendered.
  const latestQueryBuilderTree = useRef<ImmutableTree>(queryBuilderTree);
  useEffect(() => {
    latestQueryBuilderTree.current = queryBuilderTree;
  }, [queryBuilderTree]);

  // Id of the latest search request, used to ignore responses of older searches that arrive late.
  const latestSearchId = useRef(0);

  // The submitted query builder tree. If this changes, a search should be performed.
  const [submittedQueryBuilderTree, setSubmittedQueryBuilderTree] =
    useState<ImmutableTree>(defaultQueryTree());

  // The query builder configuration.
  const { queryBuilderConfig, indexMap } = useQueryBuilderConfig({
    indexName,
    dynamicFieldMapping,
    enableRelationshipPresence,
    customViewFields,
    nonSearchableColumns
  });

  // Groups selected for the search.
  const GROUP_STORAGE_KEY = getGroupStorageKey(uniqueName);
  const [groups, setGroups] = useLocalStorage<string[]>(
    GROUP_STORAGE_KEY,
    groupNames ?? []
  );

  // Row Checkbox Toggle
  const showRowCheckboxes = Boolean(
    bulkDeleteButtonProps ||
      bulkEditPath ||
      dataExportProps ||
      attachSelectedButtonsProps
  );

  // Query Page error message state
  const [error, setError] = useState<any>();

  // Query page validation errors
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );

  // Fullscreen state
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Active tab index
  const defaultTabIndex = useMemo(() => {
    if (!tabs || tabs.length === 0) return 0;
    const index = tabs.findIndex((tab) => tab.id === defaultTab);
    return index >= 0 ? index : 0;
  }, [tabs, defaultTab]);

  const [activeTabIndex, setActiveTabIndex] = useLocalStorage<number>(
    `${uniqueName}-active-tab-index`,
    defaultTabIndex
  );

  const defaultGroups = useMemo(() => {
    return { group: groups };
  }, [groups]);

  const [_sessionStorageQueryTree, setSessionStorageQueryTree] =
    useSessionStorage<JsonTree>(
      createSessionStorageLastUsedTreeKey(uniqueName),
      defaultJsonTree
    );

  // State to control whether action buttons (column selector, export, delete, edit) are shown. This is updated based on the active tab's configuration.
  const [showActionButtons, setShowActionButtons] = useState(true);
  /** If column selector is not being used, just load the default columns in. */
  useEffect(() => {
    if (!enableColumnSelector) {
      setDisplayedColumns(columns);
    }
  }, [enableColumnSelector]);

  useEffect(() => {
    if (viewMode && selectedResources?.length !== undefined) {
      setTotalRecords(selectedResources?.length);
      setLoading(false);
    }
  }, [viewMode, selectedResources]);

  // Determine validation errors after each tree change.
  useEffect(() => {
    // Query builder is not setup yet.
    if (!queryBuilderConfig) {
      return;
    }

    // Custom validation logic.
    if (!customViewElasticSearchQuery) {
      const validationErrorsFound = getElasticSearchValidationResults(
        queryBuilderTree,
        queryBuilderConfig,
        formatMessage
      );

      setValidationErrors(validationErrorsFound);
    }
  }, [queryBuilderTree]);

  useEffect(() => {
    if (totalRecords > 0 && pageOffset >= totalRecords) {
      const lastValidOffset =
        Math.floor((totalRecords - 1) / pageSize) * pageSize;

      setPageOffset(lastValidOffset);
    }
  }, [totalRecords, pageOffset, pageSize]);

  // Fetch data if the pagination, sorting or search filters have changed.
  useEffect(() => {
    // If in view mode with selected resources, no requests need to be made.
    if (viewMode && selectedResources?.length !== undefined) {
      setLoading(false);
      return;
    }

    // Reset any error messages since we are trying again.
    setError(undefined);

    // Query builder is not setup yet.
    if (!submittedQueryBuilderTree || !queryBuilderConfig) {
      return;
    }

    // Check the tree for any validation issues. Do not submit query if issues exist.
    if (!Utils.isValidTree(submittedQueryBuilderTree, queryBuilderConfig)) {
      return;
    }

    // Custom validation logic.
    if (!customViewElasticSearchQuery) {
      const validationErrorsFound = getElasticSearchValidationResults(
        submittedQueryBuilderTree,
        queryBuilderConfig,
        formatMessage
      );
      setValidationErrors(validationErrorsFound);

      // If any errors are found, do not continue with the search.
      if (validationErrorsFound.length > 0) {
        return;
      }
    }

    // Ensure displayedColumns has been loaded in.
    if (displayedColumns.length === 0) {
      return;
    }

    // Elastic search query with pagination settings.
    let queryDSL;
    if (viewMode) {
      isActionTriggeredQuery.current = true;

      // In view mode, we still need to generate queryDSL from the tree
      // if we're not using a custom elastic search query
      if (!customViewElasticSearchQuery) {
        queryDSL = elasticSearchFormatExport(
          submittedQueryBuilderTree,
          queryBuilderConfig
        );
      }
    } else {
      queryDSL = elasticSearchFormatExport(
        submittedQueryBuilderTree,
        queryBuilderConfig
      );
    }

    const combinedColumns = _.uniqBy([...columns, ...displayedColumns], "id");

    queryDSL = applyRootQuery(queryDSL, customViewElasticSearchQuery);

    // Custom queries should not be adding the group.
    if (!viewMode && customViewFilterGroups) {
      queryDSL = applyGroupFilters(queryDSL, groups, groupRelationshipType);
    }

    queryDSL = applyPagination(queryDSL, pageSize, pageOffset);
    queryDSL = applySortingRules(queryDSL, sortingRules, combinedColumns);
    queryDSL = applySourceFiltering(queryDSL, combinedColumns);

    // Do not search when the query has no content. (It should at least have pagination.)
    if (!queryDSL || !Object.keys(queryDSL).length) {
      return;
    }

    // Relationship lookups need a search of the related index before the query can be used.
    const lookupResolution = hasRelationshipLookup(queryDSL)
      ? resolveRelationshipLookups(queryDSL, apiClient.axios.post)
      : undefined;

    // Save elastic search query for export page
    if (!lookupResolution) {
      setElasticSearchQuery({ ...queryDSL });
    }

    if (isActionTriggeredQuery.current === true) {
      isActionTriggeredQuery.current = false;
      setLoading(true);
      const searchId = ++latestSearchId.current;
      const isLatestSearch = () => searchId === latestSearchId.current;

      let requestQueryDSL = queryDSL;
      const searchRequest = lookupResolution
        ? lookupResolution.then((resolvedQueryDSL) => {
            requestQueryDSL = resolvedQueryDSL;
            if (isLatestSearch()) {
              setElasticSearchQuery({ ...resolvedQueryDSL });
            }
            return elasticSearchRequest(resolvedQueryDSL);
          })
        : elasticSearchRequest(queryDSL);

      // Fetch data using elastic search.
      // The included section will be transformed from an array to an object with the type name for each relationship.
      searchRequest
        .then((result) => {
          if (!isLatestSearch()) return;
          const processedResult = processResults(
            result,
            reverseRelationshipTypes
          );
          const correctInvalidPageOffset = (recordCount: number) => {
            if (pageSize === 0 || pageOffset < recordCount) {
              return false;
            }

            const lastValidOffset =
              recordCount > 0
                ? Math.floor((recordCount - 1) / pageSize) * pageSize
                : 0;

            if (lastValidOffset === pageOffset) {
              return false;
            }

            isActionTriggeredQuery.current = true;
            setPageOffset(lastValidOffset);
            return true;
          };

          // If we have reached the count limit, we will need to perform another request for the true
          // query size.
          if (result?.total.value === MAX_COUNT_SIZE) {
            elasticSearchCountRequest(requestQueryDSL)
              .then((countResult) => {
                if (!isLatestSearch()) return;
                setTotalRecords(countResult);
                if (correctInvalidPageOffset(countResult)) {
                  return;
                }

                setAvailableResources(processedResult);
                setSearchResults(processedResult);
              })
              .catch((elasticSearchError) => {
                setError(elasticSearchError);
              });
          } else {
            const recordCount = result?.total?.value ?? 0;
            setTotalRecords(recordCount);
            if (correctInvalidPageOffset(recordCount)) {
              return;
            }

            setAvailableResources(processedResult);
            setSearchResults(processedResult);
          }
        })
        .catch((elasticSearchError) => {
          setError(elasticSearchError);
        })
        .finally(() => {
          // No matter the end result, loading should stop (a newer search keeps it loading).
          if (isLatestSearch()) setLoading(false);
        });
    } else if (lookupResolution) {
      lookupResolution
        .then((resolvedQueryDSL) =>
          setElasticSearchQuery({ ...resolvedQueryDSL })
        )
        .catch((elasticSearchError) => {
          setError(elasticSearchError);
        });
    }
  }, [
    pageSize,
    pageOffset,
    sortingRules,
    submittedQueryBuilderTree,
    groups,
    displayedColumns,
    customViewElasticSearchQuery
  ]);

  // Once the configuration is setup, we can display change the tree.
  useEffect(() => {
    if (queryBuilderConfig) {
      isActionTriggeredQuery.current = true;
      if (viewMode) {
        if (customViewQuery) {
          const newTree = Utils.loadTree(customViewQuery);
          setSubmittedQueryBuilderTree(newTree);
          setQueryBuilderTree(newTree);
        } else if (customViewElasticSearchQuery && !enableColumnSelector) {
          setSubmittedQueryBuilderTree(emptyQueryTree());
          setQueryBuilderTree(emptyQueryTree());
        }
      }
      if (router?.query?.queryTree) {
        const parsedQueryTree = parseQueryTreeFromURL(
          router.query.queryTree as string
        );
        if (parsedQueryTree) {
          setQueryBuilderTree(parsedQueryTree);
          setSubmittedQueryBuilderTree(parsedQueryTree);
          setSessionStorageQueryTree(Utils.getTree(parsedQueryTree));
        }
      }
    }
  }, [
    queryBuilderConfig,
    customViewQuery,
    customViewFields,
    customViewElasticSearchQuery,
    router?.query?.queryTree
  ]);

  // If column selector is disabled, the loading spinner should be turned off.
  useEffect(() => {
    if (!enableColumnSelector) {
      setColumnSelectorLoading(false);
    }
  }, [enableColumnSelector]);

  /**
   * Used for selection mode only.
   *
   * Takes all of the checked items from the search results, and moves them to the right table to
   * mark them as selected.
   *
   * @param formValues Current form values.
   * @param formik Formik Context
   */
  function moveSelectedResultsToSelectedResources(
    formValues,
    formik: FormikContextType<any>
  ) {
    isActionTriggeredQuery.current = true;
    // Ensure selectedResources has been setup correctly.
    if (!selectedResources || !setSelectedResources) {
      console.error(
        "selectionResources and setSelectionResources states must be passed to QueryPage in order to Selection Mode."
      );
      return;
    }

    const itemIdsToSelect = formValues.itemIdsToSelect;

    const ids = _.toPairs(itemIdsToSelect)
      .filter((pair) => pair[1])
      .map((pair) => pair[0]);

    const selectedObjects = searchResults.filter((itemA) => {
      return ids.find((itemB) => {
        return itemA.id === itemB;
      });
    });

    // Append the newly selected resources with the current resources.
    const selectedResourcesAppended = _.uniqBy(
      [...selectedResources, ...selectedObjects],
      "id"
    );

    onSelect?.(selectedObjects);
    setSelectedResources(selectedResourcesAppended);
    setRemovableItems(selectedResourcesAppended);

    // Deselect the search results.
    formik.setFieldValue("itemIdsToSelect", {});
  }

  /**
   * Used for selection mode only.
   *
   * Removes the selected resources checked.
   *
   * @param formValues Current form values.
   * @param formik Formik Context
   */
  function removeSelectedResources(formValues, formik: FormikContextType<any>) {
    isActionTriggeredQuery.current = true;
    // Ensure selectedResources has been setup correctly.
    if (!selectedResources || !setSelectedResources) {
      console.error(
        "selectionResources and setSelectionResources states must be passed to QueryPage in order to Selection Mode."
      );
      return;
    }

    const itemIdsToDelete = formValues.itemIdsToDelete;

    const ids = _.toPairs(itemIdsToDelete)
      .filter((pair) => pair[1])
      .map((pair) => pair[0]);

    const unselectedObjects = selectedResources.filter((itemA) => {
      return !ids.find((itemB) => {
        return itemA.id === itemB;
      });
    });

    onDeselect?.(unselectedObjects);
    setRemovableItems(unselectedObjects);
    setSelectedResources(unselectedObjects);
    formik.setFieldValue("itemIdsToDelete", {});
  }

  /**
   * Asynchronous POST request for elastic search. Used to retrieve elastic search results against
   * the indexName in the prop.
   *
   * @param queryDSL query containing filters and pagination.
   * @returns Elastic search response.
   */
  async function elasticSearchRequest(queryDSL) {
    const query = { ...queryDSL };
    const resp = await apiClient.axios.post(
      `search-api/search-ws/search`,
      query,
      {
        params: {
          indexName
        }
      }
    );
    return resp?.data?.hits;
  }

  /**
   * Asynchronous POST request for elastic search count API. By default, the elastic search will
   * only provide the count until `MAX_COUNT_SIZE`. This call is used to get the accurate total
   * count for larger search sets.
   *
   * @param queryDSL query filters are only used, pagination and sorting are ignored.
   * @returns Elastic search count response.
   */
  async function elasticSearchCountRequest(queryDSL) {
    const query = { query: { ...queryDSL?.query } };
    const resp = await apiClient.axios.post(
      `search-api/search-ws/count`,
      query,
      {
        params: {
          indexName
        }
      }
    );
    return resp?.data?.count;
  }

  // Checkbox for the first table that lists the search results
  const {
    CheckBoxField: SelectCheckBox,
    CheckBoxHeader: SelectCheckBoxHeader,
    setAvailableItems: setAvailableResources
  } = useGroupedCheckBoxes({
    fieldName: "itemIdsToSelect",
    defaultAvailableItems: searchResults ?? []
  });

  // Checkbox for second table where selected/to be deleted items are displayed
  const {
    CheckBoxField: DeselectCheckBox,
    CheckBoxHeader: DeselectCheckBoxHeader,
    setAvailableItems: setRemovableItems
  } = useGroupedCheckBoxes({
    fieldName: "itemIdsToDelete",
    defaultAvailableItems: selectedResources ?? []
  });

  const resolvedReactTableProps: Partial<ReactTableProps<TData>> = {
    sort: sortingRules,
    ...reactTableProps
  };

  // Columns generated for the search results.
  const columnsResults = useMemo(() => {
    const showSelectColumn = showRowCheckboxes || selectionMode;

    const selectColumn = showSelectColumn
      ? [
          {
            id: "selectColumn",
            cell: ({ row: { original: resource } }) => (
              <SelectCheckBox key={resource.id} resource={resource} />
            ),
            header: () => <SelectCheckBoxHeader />,
            enableSorting: false,
            size: 50
          }
        ]
      : [];
    // Get unique columns once
    const uniqueColumns = _.uniqBy(
      [...selectColumn, ...displayedColumns],
      "id"
    );

    return uniqueColumns;
  }, [showRowCheckboxes, selectionMode, displayedColumns, searchResults]);

  // Columns generated for the selected resources, only in selection mode.
  const columnsSelected: TableColumn<TData>[] = [
    ...(selectionMode
      ? [
          {
            id: "columnSelected",
            cell: ({ row: { original: resource } }) => (
              <DeselectCheckBox key={resource.id} resource={resource} />
            ),
            header: () => <DeselectCheckBoxHeader />,
            enableSorting: false,
            size: 50
          }
        ]
      : []),
    ...columns
  ];

  /**
   * Reset the search filters to a blank state. Errors are also cleared since a new filter is being
   * performed.
   */
  const onReset = useCallback(() => {
    isActionTriggeredQuery.current = true;
    setSubmittedQueryBuilderTree(defaultQueryTree());
    setQueryBuilderTree(defaultQueryTree());
    setSessionStorageQueryTree(defaultJsonTree);
    writeStorage(createLastUsedSavedSearchChangedKey(uniqueName), false);
    setSortingRules(defaultSort ?? DEFAULT_SORT);
    setError(undefined);
    setPageOffset(0);

    // Clear the saved search from the URL without dropping page context such as an entity ID.
    const routeQuery = { ...router.query };
    delete routeQuery.queryTree;
    router.push(
      {
        pathname: router.pathname,
        query: routeQuery
      },
      undefined,
      { shallow: true }
    );
  }, [router]);

  /**
   * On search filter submit. This will also update the pagination to go back to the first page on
   * a new search.
   */
  const onSubmit = () => {
    const treeToSubmit = latestQueryBuilderTree.current;
    isActionTriggeredQuery.current = true;
    setSubmittedQueryBuilderTree(treeToSubmit);
    setPageOffset(0);
    setSessionStorageQueryTree(Utils.getTree(treeToSubmit));
  };

  /**
   * When the group filter has changed, store the new value for the search.
   */
  const onGroupChange = useCallback(
    (newGroups: string[]) => {
      isActionTriggeredQuery.current = true;
      setGroups(newGroups);
    },
    [setGroups]
  );

  /**
   * When the displayed columns are changed from the column selector, we need to trigger
   * a new elastic search query since the _source changes.
   *
   * Elasticsearch query is not regenerated if the order only changed since we still have all
   * the fields required.
   */
  const onDisplayedColumnsChange = useCallback(
    (newDisplayedColumns: TableColumn<TData>[]) => {
      // Check if order has changed (ignoring different items)
      const orderChanged =
        displayedColumns.length === newDisplayedColumns.length;

      // Update the flag based on order change
      if (displayedColumns.length !== 0) {
        isActionTriggeredQuery.current = !orderChanged;
      }

      // Update displayedColumns regardless of order change
      setDisplayedColumns(newDisplayedColumns);
    },
    [displayedColumns] // Only re-render if displayedColumns changes
  );

  /**
   * When the query builder tree has changed, store the new tree here.
   */
  const onQueryBuildTreeChange = useCallback((newTree: ImmutableTree) => {
    latestQueryBuilderTree.current = newTree;
    setQueryBuilderTree(newTree);
  }, []);

  /**
   * When the user changes the react-table page size, it will trigger this event.
   *
   * This method will update the pagination, and since we have a useEffect hook on the pagination
   * this will trigger a new search. This will update the pagination limit.
   *
   * @param newPageSize
   */
  const onPageSizeChanged = useCallback((newPageSize: number) => {
    isActionTriggeredQuery.current = true;
    setPageOffset(0);
    setPageSize(newPageSize);
    setLoading(true);
  }, []);

  /**
   * When the user changes the react-table page sort, it will trigger this event.
   *
   * This method will cause the useEffect with the search to trigger if the sorting has changed.
   */
  const onSortChange = useCallback((newSort: ColumnSort[]) => {
    isActionTriggeredQuery.current = true;
    setSortingRules(newSort);
    setLoading(true);

    // Trigger the prop event listener.
    onSortedChange?.(newSort);
  }, []);

  /**
   * When the user changes the react-table page, it will trigger this event.
   *
   * This method will update the pagination, and since we have a useEffect hook on the pagination
   * this will trigger a new search. Using the page size we can determine the offset.
   *
   * For example:
   *    pageSize: 25
   *    newPage: 5
   *
   *    The offset would be 25 * 5 = 125.
   *
   * @param newPage
   */
  const onPageChanged = useCallback(
    (newPage: number) => {
      isActionTriggeredQuery.current = true;
      setPageOffset(pageSize * newPage);
      setLoading(true);
    },
    [pageSize]
  );

  function onRowMove(draggedRowIndex: number, targetRowIndex: number) {
    isActionTriggeredQuery.current = true;
    if (!!selectedResources) {
      selectedResources.splice(
        targetRowIndex,
        0,
        selectedResources.splice(draggedRowIndex, 1)[0] as TData
      );
      if (!!setSelectedResources) {
        setSelectedResources([...selectedResources]);
      }
    }
  }

  async function onCopyToClipboard() {
    const serializedTree = serializeQueryTreeToURL(queryBuilderTree);

    const query =
      serializedTree !== null
        ? `?queryTree=${encodeURIComponent(serializedTree)}`
        : "";
    const fullUrl = `${window.location.origin}${router.pathname}${query}`;

    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch (err) {
      console.error("Failed to copy URL:", err);
    }
  }

  /**
   * Renders the default table view (MemoizedReactTable)
   */
  const renderDefaultTableView = () => (
    <MemoizedReactTable
      columns={columnsResults as any}
      data={
        (viewMode
          ? customViewFields
            ? searchResults
            : selectedResources
          : searchResults) ?? []
      }
      loading={loading || columnSelectorLoading}
      manualPagination={viewMode && selectedResources?.length ? false : true}
      pageSize={pageSize}
      pageCount={totalRecords ? Math.ceil(totalRecords / pageSize) : 0}
      page={pageOffset / pageSize}
      onPageChange={onPageChanged}
      onPageSizeChange={onPageSizeChanged}
      manualSorting={viewMode && selectedResources?.length ? false : true}
      onSortingChange={onSortChange}
      sort={sortingRules}
      {...resolvedReactTableProps}
      className="-striped react-table-overflow"
      rowStyling={rowStyling}
      showPagination={true}
      showPaginationTop={true}
      smallPaginationButtons={selectionMode}
      enableFullscreen={true}
      isFullscreen={isFullScreen}
      setIsFullscreen={setIsFullScreen}
    />
  );

  /**
   * Common props to pass to all tab components
   */
  const commonTabProps: QueryPageTabProps<TData> = useMemo(() => {
    return {
      data:
        viewMode && selectedResources?.length
          ? selectedResources
          : searchResults,
      loading: loading || columnSelectorLoading,
      totalRecords,
      columns: columnsResults,
      displayedColumns,
      pageSize,
      pageOffset,
      sortingRules,
      onPageChange: onPageChanged,
      onPageSizeChange: onPageSizeChanged,
      onSortingChange: onSortChange,
      reactTableProps: resolvedReactTableProps,
      rowStyling,
      isFullScreen,
      setIsFullScreen,
      CheckBoxField: SelectCheckBox,
      CheckBoxHeader: SelectCheckBoxHeader,
      query: elasticSearchQuery,
      queryBuilderTree,
      setQueryBuilderTree,
      setSubmittedQueryBuilderTree
    };
  }, [
    viewMode,
    selectedResources,
    searchResults,
    loading,
    columnSelectorLoading,
    totalRecords,
    columnsResults,
    displayedColumns,
    pageSize,
    pageOffset,
    sortingRules,
    resolvedReactTableProps,
    rowStyling,
    isFullScreen,
    setIsFullScreen,
    elasticSearchQuery
  ]);

  /**
   * Renders tabs using react-tabs
   */
  const renderTabsContent = () => {
    if (!tabs || tabs.length === 0) {
      return renderDefaultTableView();
    }

    return (
      <Tabs
        selectedIndex={activeTabIndex}
        // When a tab is selected, we need to update the active tab index, but also determine whether to show the action buttons based on the new tab's configuration.
        onSelect={(index) => {
          setActiveTabIndex(index);
          setShowActionButtons(tabs[index].showActionButtons ?? true);
        }}
      >
        <TabList>
          {tabs.map((tab) => (
            <Tab key={tab.id}>
              <CommonMessage id={tab.labelKey as any} />
            </Tab>
          ))}
        </TabList>

        {tabs.map((tab) => {
          const TabComponent = tab.component;
          return (
            <TabPanel key={tab.id}>
              <TabComponent {...commonTabProps} {...tab.config} />
            </TabPanel>
          );
        })}
      </Tabs>
    );
  };

  // Generate the key for the DINA form. It should only be generated once.
  const formKey = useMemo(() => crypto.randomUUID(), []);
  const formRef = useRef<FormikProps<any>>(null);

  // Compare by value so re-submitting the same search keeps the same checked rows.
  const searchKey = useMemo(
    () => JSON.stringify([Utils.getTree(submittedQueryBuilderTree), groups]),
    [submittedQueryBuilderTree, groups]
  );

  // Clear checked rows when the query or groups change. Paging and sorting keep them.
  useEffect(() => {
    formRef.current?.setFieldValue("itemIdsToSelect", {});
    formRef.current?.setFieldValue("selectAll.itemIdsToSelect", false);
  }, [searchKey]);

  return (
    <>
      {!viewMode && (
        <>
          {validationErrors.length > 0 && (
            <div
              className="alert alert-danger"
              style={{
                whiteSpace: "pre-line"
              }}
            >
              <h5>Validation Errors</h5>
              <ul>
                {validationErrors.map((validationError: ValidationError) => (
                  <li key={validationError.fieldName}>
                    <strong>{validationError.fieldName}: </strong>
                    {validationError.errorMessage}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <QueryBuilderMemo
            onCopyToClipboard={onCopyToClipboard}
            indexName={indexName}
            queryBuilderTree={queryBuilderTree}
            setQueryBuilderTree={onQueryBuildTreeChange}
            queryBuilderConfig={queryBuilderConfig}
            setSubmittedQueryBuilderTree={setSubmittedQueryBuilderTree}
            setPageOffset={setPageOffset}
            onSubmit={onSubmit}
            onReset={onReset}
            setGroups={setGroups}
            groups={groups}
            groupRelationshipType={groupRelationshipType}
            uniqueName={uniqueName}
            validationErrors={validationErrors}
            triggerSearch={isActionTriggeredQuery}
          />
        </>
      )}

      <div className={resultsAside ? "query-page-results-layout" : undefined}>
        <div className={resultsAside ? "query-page-results-main" : undefined}>
          <DinaForm
            key={formKey}
            innerRef={formRef}
            initialValues={defaultGroups}
            onSubmit={onSubmit}
          >
            {/* Group Selection */}
            {!viewMode ? (
              <DinaFormSection horizontal={"flex"}>
                <div className="row">
                  <GroupSelectFieldMemoized
                    isMulti={true}
                    name="group"
                    className="col-md-4 mt-3"
                    onChange={onGroupChange}
                    groups={groups}
                  />
                  {/* Bulk edit buttons - Only shown when not in selection mode. */}
                  {!selectionMode && showActionButtons && (
                    <div className="col-md-8 mt-3 d-flex gap-2 justify-content-end align-items-start">
                      {enableColumnSelector && (
                        <ColumnSelectorMemo
                          uniqueName={uniqueName}
                          exportMode={false}
                          indexMapping={indexMap}
                          dynamicFieldsMappingConfig={dynamicFieldMapping}
                          displayedColumns={displayedColumns as any}
                          setDisplayedColumns={onDisplayedColumnsChange as any}
                          defaultColumns={columns as any}
                          setColumnSelectorLoading={setColumnSelectorLoading}
                          excludedRelationshipTypes={excludedRelationshipTypes}
                          mandatoryDisplayedColumns={mandatoryDisplayedColumns}
                          nonExportableColumns={nonExportableColumns}
                        />
                      )}
                      {(bulkEditPath ||
                        bulkDeleteButtonProps ||
                        dataExportProps ||
                        bulkSplitPath ||
                        selectedActions?.length) && (
                        <BulkActionsDropdown
                          indexName={indexName}
                          edit={
                            bulkEditPath
                              ? {
                                  pathname: bulkEditPath,
                                  singleEditPathName: singleEditPath
                                }
                              : undefined
                          }
                          split={
                            bulkSplitPath
                              ? { pathname: bulkSplitPath }
                              : undefined
                          }
                          dataExport={
                            dataExportProps
                              ? {
                                  pathname: dataExportProps.dataExportPath,
                                  entityLink: dataExportProps.entityLink,
                                  totalRecords,
                                  query: elasticSearchQuery,
                                  uniqueName,
                                  columns,
                                  dynamicFieldMapping,
                                  indexName
                                }
                              : undefined
                          }
                          objectExport={
                            dataExportProps && enableObjectExport
                              ? {
                                  pathname: dataExportProps.dataExportPath,
                                  entityLink: dataExportProps.entityLink,
                                  totalRecords,
                                  query: elasticSearchQuery,
                                  uniqueName,
                                  columns,
                                  dynamicFieldMapping,
                                  indexName
                                }
                              : undefined
                          }
                          molecularExport={
                            dataExportProps && molecularExportPath
                              ? {
                                  pathname: molecularExportPath,
                                  entityLink: dataExportProps.entityLink,
                                  totalRecords,
                                  query: elasticSearchQuery,
                                  uniqueName,
                                  columns,
                                  dynamicFieldMapping,
                                  indexName
                                }
                              : undefined
                          }
                          del={bulkDeleteButtonProps}
                          selectedActions={selectedActions}
                        />
                      )}
                      {attachSelectedButtonsProps && (
                        <AttachSelectedButton {...attachSelectedButtonsProps} />
                      )}
                    </div>
                  )}
                </div>
              </DinaFormSection>
            ) : (
              <DinaFormSection horizontal={"flex"}>
                <div className="row">
                  {/* Bulk edit buttons - Only shown when not in selection mode. */}
                  {!selectionMode && showActionButtons && (
                    <div className="col-md-12 mt-3 d-flex gap-2 justify-content-end align-items-start">
                      {enableColumnSelector && (
                        <ColumnSelectorMemo
                          uniqueName={uniqueName}
                          exportMode={false}
                          indexMapping={indexMap}
                          displayedColumns={displayedColumns as any}
                          setDisplayedColumns={onDisplayedColumnsChange as any}
                          defaultColumns={columns as any}
                          setColumnSelectorLoading={setColumnSelectorLoading}
                          dynamicFieldsMappingConfig={dynamicFieldMapping}
                          excludedRelationshipTypes={excludedRelationshipTypes}
                          mandatoryDisplayedColumns={mandatoryDisplayedColumns}
                          nonExportableColumns={nonExportableColumns}
                        />
                      )}
                    </div>
                  )}
                </div>
              </DinaFormSection>
            )}

            <div
              className="query-table-wrapper"
              role="search"
              aria-label={formatMessage({ id: "queryTable" })}
            >
              <div className="row">
                <div className={selectionMode ? "col-5" : "col-12"}>
                  <div className="d-flex align-items-end justify-content-between">
                    <div className="d-flex align-items-end">
                      <span id="queryPageCount">
                        {/* Loading indicator when total is not calculated yet. */}
                        {loading || columnSelectorLoading ? (
                          <></>
                        ) : (
                          <CommonMessage
                            id="tableTotalCount"
                            values={{ totalCount: formatNumber(totalRecords) }}
                          />
                        )}
                        {!loading &&
                          !columnSelectorLoading &&
                          !selectionMode && <SelectedCountText />}
                      </span>

                      {/* Multi sort tooltip - Only shown if it's possible to sort */}
                      {resolvedReactTableProps.enableMultiSort && (
                        <MultiSortTooltip />
                      )}
                    </div>
                  </div>

                  {error && (
                    <div
                      className="alert alert-danger"
                      style={{
                        whiteSpace: "pre-line"
                      }}
                    >
                      <p>
                        {error.errors?.map((e) => e.detail).join("\n") ??
                          String(error)}
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          const newSort = defaultSort ?? DEFAULT_SORT;
                          setError(undefined);
                          onSortChange(newSort);
                        }}
                      >
                        <CommonMessage id="resetSort" />
                      </button>
                    </div>
                  )}

                  {loading || columnSelectorLoading ? (
                    <div
                      className={
                        "d-flex justify-content-center align-items-center h-100 query-page-loading-spinner " +
                        (isFullScreen ? "fullscreen" : "")
                      }
                    >
                      <LoadingSpinner loading={true} />
                    </div>
                  ) : (
                    renderTabsContent()
                  )}

                  <div className="mt-2">
                    {/* Loading indicator when total is not calculated yet. */}
                    {loading || columnSelectorLoading ? (
                      <></>
                    ) : (
                      <CommonMessage
                        id="tableTotalCount"
                        values={{ totalCount: formatNumber(totalRecords) }}
                      />
                    )}
                  </div>
                </div>
                {selectionMode && (
                  <>
                    <div className="col-2 mt-5">
                      <div className="select-all-checked-button">
                        <FormikButton
                          className="btn btn-primary w-100 mb-5"
                          onClick={moveSelectedResultsToSelectedResources}
                        >
                          <div data-testid="move-resources-over">
                            <FiChevronRight />
                          </div>
                        </FormikButton>
                      </div>
                      <div className="deselect-all-checked-button">
                        <FormikButton
                          className="btn btn-dark w-100 mb-5"
                          onClick={removeSelectedResources}
                        >
                          <div data-testid="remove-resources">
                            <FiChevronLeft />
                          </div>
                        </FormikButton>
                      </div>
                    </div>
                    <div className="col-5">
                      <span id="selectedResourceCount">
                        <CommonMessage
                          id="tableSelectedCount"
                          values={{
                            totalCount: selectedResources?.length ?? 0
                          }}
                        />
                      </span>
                      <ReactTable<TData>
                        loading={loading}
                        columns={columnsSelected}
                        data={selectedResources ?? []}
                        onRowMove={onRowMove}
                        enableDnd={enableDnd}
                        enableSorting={!enableDnd}
                        showPagination={!enableDnd}
                        manualPagination={true}
                        smallPaginationButtons={true}
                        enableFullscreen={true}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </DinaForm>
        </div>
        {resultsAside && (
          <aside className="query-page-results-aside">
            {resultsAside({
              query: elasticSearchQuery,
              totalRecords,
              loading: loading || columnSelectorLoading
            })}
          </aside>
        )}
      </div>
    </>
  );
}
