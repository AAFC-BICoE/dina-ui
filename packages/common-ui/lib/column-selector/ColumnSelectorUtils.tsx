import Kitsu, { GetParams, KitsuResource } from "kitsu";
import _ from "lodash";
import { FaCheckSquare, FaRegSquare } from "react-icons/fa";
import { DateView, FieldHeader, SimpleSearchFilterBuilder, dateCell } from "..";
import { VocabularyFieldHeader } from "../../../../packages/dina-ui/components";
import { useDinaIntl } from "@dina-ui/intl/dina-ui-intl";
import { FieldExtensionSearchStates } from "../list-page/query-builder/query-builder-value-types/QueryBuilderFieldExtensionSearch";
import { IdentifierSearchStates } from "../list-page/query-builder/query-builder-value-types/QueryBuilderIdentifierSearch";
import { ManagedAttributeSearchStates } from "../list-page/query-builder/query-builder-value-types/QueryBuilderManagedAttributeSearch";
import { RelationshipPresenceSearchStates } from "../list-page/query-builder/query-builder-value-types/QueryBuilderRelationshipPresenceSearch";
import {
  DynamicField,
  DynamicFieldsMappingConfig,
  DynamicFieldType,
  ESIndexMapping,
  RelationshipDynamicField,
  TableColumn
} from "../list-page/types";
import { ClassificationSearchStates } from "../list-page/query-builder/query-builder-value-types/QueryBuilderClassificationSearch";
import { VocabularyElement } from "packages/dina-ui/types/collection-api";
import {
  getImageLinkColumn,
  IMAGE_VIEW_LINK,
  ImageLinkStates
} from "../list-page/query-builder/query-builder-value-types/QueryBuilderImageLink";
import { FunctionDef } from "@dina-ui/types/dina-export-api/resources/DataExport";
import { ControlledVocabularyItem } from "@dina-ui/types/collection-api/resources/ControlledVocabularyItem";
import { ControlledVocabularyFieldHeader } from "@dina-ui/components/controlled-vocabulary/useControlledVocabularyOptions";

/**
 * Convert ElasticSearch index name to entity key (kebab-case).
 * Examples: dina_material_sample_index -> material-sample
 */
export function getEntityKeyFromIndexName(indexName: string): string {
  // Remove dina_ prefix and _index suffix, then convert underscores to hyphens
  return indexName
    .replace(/^dina_/, "")
    .replace(/_index$/, "")
    .replace(/_/g, "-");
}

export function convertColumnsToAliases(columns): string[] {
  if (!columns) {
    return [];
  }
  return columns.map((column) => column?.exportHeader ?? "");
}

export function convertColumnsToPaths(columns): string[] {
  if (!columns) {
    return [];
  }
  return columns.map((column) =>
    column.columnSelectorString?.startsWith("columnFunction/")
      ? column.columnSelectorString?.split("/")[1] // Get functionId
      : column.id ?? ""
  );
}

/**
 * Function is used to generated the functions to go along with the data export request.
 *
 * This function should be changed if a new column function def is added.
 */
export function getColumnFunctions<TData extends KitsuResource>(
  columnsToExport: TableColumn<TData>[]
) {
  return columnsToExport
    .filter(
      (c) =>
        c.id?.startsWith("imageLink.") ||
        c.columnSelectorString?.startsWith("columnFunction/")
    )
    .reduce((prev, curr) => {
      if (curr.columnSelectorString?.startsWith("columnFunction/")) {
        const columnParts = curr.columnSelectorString?.split("/");

        if (columnParts && columnParts.length >= 3) {
          const functionId = columnParts[1];
          const functionDef = columnParts[2];
          const paramString = columnParts[3];

          let params: Record<string, any>;

          if (functionDef === "CONVERT_COORDINATES_DD") {
            // Reconstruct the object for coordinates (locked to this specific field for now)
            params = { column: "collectingEvent.eventGeom" };
          } else {
            const parsedParams = JSON.parse(paramString);
            // Reconstruct the { items: [] } object structure
            params = {
              items: parsedParams?.items || []
            };
          }

          return {
            ...prev,
            [functionId]: {
              functionDef: functionDef,
              params: params
            }
          };
        }
      } else if (curr.id?.startsWith("imageLink.")) {
        if (curr.id.endsWith("ORIGINAL")) {
          return {
            ...prev,
            [curr.id]: {
              functionDef: "CONCAT",
              params: {
                items: ["url", "fileIdentifier"],
                constants: {
                  url: `${window.location.origin}${IMAGE_VIEW_LINK}`
                },
                separator: ""
              }
            }
          };
        }
      }
      return prev;
    }, {});
}

export interface GenerateColumnPathProps {
  /** Index mapping for the column to generate the column path. */
  indexMapping: ESIndexMapping;

  /** Dynamic field value passed from the query builder managed attribute/field extension components */
  dynamicFieldValue?: string;
}

export function generateColumnPath({
  indexMapping,
  dynamicFieldValue
}: GenerateColumnPathProps) {
  // Handle the path for dynamic fields.
  if (indexMapping.dynamicField && dynamicFieldValue) {
    // Relationship name will be included with the type of the dynamic field, if it's entity
    // level then it's just not included. This helps to determine exactly what relationship
    // this needs to connect to.
    const dynamicFieldTypeWithRelationship =
      indexMapping.dynamicField.type +
      (indexMapping.parentName ? "~" + indexMapping.parentName : "");

    switch (indexMapping.dynamicField.type) {
      // Managed Attribute (managedAttribute/[COMPONENT]/[MANAGED_ATTRIBUTE_KEY])
      case "managedAttribute":
        const managedAttributeValues: ManagedAttributeSearchStates =
          JSON.parse(dynamicFieldValue);
        return (
          dynamicFieldTypeWithRelationship +
          "/" +
          (indexMapping.dynamicField?.component ?? "ENTITY") +
          "/" +
          managedAttributeValues?.selectedManagedAttribute?.key
        );

      // Field Extension (fieldExtension/[COMPONENT]/[EXTENSION_PACKAGE]/[EXTENSION_KEY])
      case "fieldExtension":
        const fieldExtensionValues: FieldExtensionSearchStates =
          JSON.parse(dynamicFieldValue);
        return (
          dynamicFieldTypeWithRelationship +
          "/" +
          (indexMapping.dynamicField?.component ?? "ENTITY") +
          "/" +
          fieldExtensionValues?.selectedExtension +
          "/" +
          fieldExtensionValues?.selectedField
        );

      // Identifier (identifier/[IDENTIFIER_KEY])
      case "identifier":
        const identifierValues: IdentifierSearchStates =
          JSON.parse(dynamicFieldValue);
        return (
          dynamicFieldTypeWithRelationship +
          "/" +
          identifierValues.selectedIdentifier?.id
        );

      // Relationship Presence (relationshipPresence/[RELATIONSHIP]/[OPERATOR])
      case "relationshipPresence":
        const relationshipPresenceValues: RelationshipPresenceSearchStates =
          JSON.parse(dynamicFieldValue);
        return (
          // In the future, other operators can be supported.
          indexMapping.dynamicField.type +
          "/" +
          relationshipPresenceValues.selectedRelationship +
          "/" +
          "presence"
        );

      // Column Functions (functionId/functionDef/paramJson)
      case "columnFunction":
        const columnFunctionStateValues: FunctionDef =
          JSON.parse(dynamicFieldValue);
        const functionId = Object.keys(columnFunctionStateValues)[0];
        return (
          dynamicFieldTypeWithRelationship +
          "/" +
          functionId +
          "/" +
          columnFunctionStateValues[functionId].functionDef +
          (columnFunctionStateValues[functionId].params
            ? "/" + JSON.stringify(columnFunctionStateValues[functionId].params)
            : "")
        );

      // Classification (classification/[RANK])
      case "classification":
        const classificationValue: ClassificationSearchStates =
          JSON.parse(dynamicFieldValue);
        return (
          dynamicFieldTypeWithRelationship +
          "/" +
          classificationValue.selectedClassificationRank
        );

      // Image Link (imageLink/[TYPE])
      case "imageLink":
        const imageLinkValue: ImageLinkStates = JSON.parse(dynamicFieldValue);
        return (
          dynamicFieldTypeWithRelationship +
          "/" +
          imageLinkValue.selectedImageType
        );
    }
  }

  if (indexMapping.parentType) {
    return indexMapping.value;
  } else {
    return indexMapping.label;
  }
}

/**
 * Parses the relationship name from a dynamic field type string. Relationships are defined using
 * the '~' symbol.
 *
 * @param {string} dynamicFieldType - The dynamic field type string to parse.
 * @returns {string|undefined} The relationship name if found, otherwise undefined.
 */
export function parseRelationshipNameFromType(
  dynamicFieldType: string
): string | undefined {
  const tildeIndex = dynamicFieldType.indexOf("~");
  if (tildeIndex !== -1) {
    return dynamicFieldType.substring(tildeIndex + 1);
  }

  return undefined;
}

/**
 * Field types that only exist for the query builder (searching) and have no column
 * representation, so they cannot be displayed or exported.
 *
 * For example, "relationshipAutocomplete" (Collecting Event - Collectors) only stores the related
 * UUIDs in the index, generating a column for it would export an unknown path.
 */
const QUERY_BUILDER_ONLY_FIELD_TYPES: string[] = ["relationshipAutocomplete"];

/**
 * Checks if an index mapping can be used as a column (list page or export).
 *
 * @param indexMapping The index mapping to check.
 * @returns true if the index mapping can be added as a column.
 */
export function isColumnSelectable(indexMapping: ESIndexMapping): boolean {
  // Relationships searched in their own index (lookup) only store the related id in the searched
  // index, their attributes would be blank.
  const hasLookup =
    !!indexMapping.lookup ||
    !!(indexMapping.dynamicField as RelationshipDynamicField | undefined)
      ?.lookup;

  return (
    !hasLookup && !QUERY_BUILDER_ONLY_FIELD_TYPES.includes(indexMapping.type)
  );
}

export interface GenerateColumnDefinitionProps<TData extends KitsuResource> {
  /** The index mapping for the field to be added. */
  indexMappings: ESIndexMapping[];

  /** Dynamic field mapping configuration. */
  dynamicFieldsMappingConfig?: DynamicFieldsMappingConfig;

  /** The path of the column to be generated. This is used to search against the index mappings. */
  path: string;

  /**
   * Preferred mappings to use instead of generating a new column.
   */
  defaultColumns?: TableColumn<TData>[];

  /**
   * API client to be used for generating the dynamic fields.
   */
  apiClient: Kitsu;
}

/**
 * Checks if the path refers to this mapping, ignoring the labels of relationship fields.
 */
export function isExactMapping(
  mapping: ESIndexMapping,
  path?: string
): boolean {
  return (
    mapping.value === path || (!mapping.parentPath && mapping.label === path)
  );
}

export async function generateColumnDefinition<TData extends KitsuResource>({
  indexMappings,
  dynamicFieldsMappingConfig,
  path,
  defaultColumns,
  apiClient
}: GenerateColumnDefinitionProps<TData>): Promise<
  TableColumn<TData> | undefined
> {
  // Link the path to a index mapping. An exact match is preferred since relationship fields can
  // have the same label as a field of the document (e.g. "name").
  const indexMapping =
    indexMappings.find((mapping) => isExactMapping(mapping, path)) ??
    indexMappings.find((mapping) => mapping.label === path);

  // Query builder only fields cannot be columns (e.g. previously saved columns).
  if (indexMapping && !isColumnSelectable(indexMapping)) {
    return undefined;
  }

  // Check if it's a dynamic field if it could not be found directly in the index mapping.
  // Vocabulary fields only use a dropdown for searching, their column is a normal one.
  if (
    !indexMapping ||
    (indexMapping.dynamicField &&
      indexMapping.dynamicField.type !== "vocabulary")
  ) {
    return await getDynamicFieldColumn(
      path,
      apiClient,
      dynamicFieldsMappingConfig,
      indexMappings
    );
  }

  // Check if it's a nested relationship.
  if (indexMapping.parentType) {
    // Check if it's mapped in the default columns, and just use that definition.
    const defaultColumnFound = defaultColumns?.find(
      (item) => item.id === indexMapping.value
    );
    if (defaultColumnFound) {
      return { ...defaultColumnFound, columnSelectorString: path };
    }

    return getNestedColumn(path, indexMapping);
  } else {
    // Check if it's mapped in the default columns, and just use that definition.
    const defaultColumnFound = defaultColumns?.find(
      (item) => item.id === indexMapping.label
    );
    if (defaultColumnFound) {
      return { ...defaultColumnFound, columnSelectorString: path };
    }

    return getEntityColumn(path, indexMapping);
  }
}

function getEntityColumn<TData extends KitsuResource>(
  path: string,
  indexColumn: ESIndexMapping
): TableColumn<TData> {
  if (indexColumn.type === "date") {
    return {
      ...dateCell(
        indexColumn?.label,
        indexColumn?.value,
        undefined,
        true,
        indexColumn
      ),
      columnSelectorString: path
    };
  } else {
    return {
      id: indexColumn.label,
      header: () => <FieldHeader name={indexColumn?.label} />,
      accessorKey: indexColumn?.value,
      isKeyword: indexColumn?.keywordMultiFieldSupport,
      isKeywordNumeric: indexColumn?.keywordNumericSupport,
      columnSelectorString: path,
      enableSorting: indexColumn?.value === "id" ? false : true
    };
  }
}

export function getNestedColumn<TData extends KitsuResource>(
  path: string,
  indexColumn: ESIndexMapping
): TableColumn<TData> {
  const accessorKeyRelationship = `${indexColumn.parentPath}.${indexColumn.parentName}`;
  const basePath = indexColumn.path.split(".")[0];
  const accessorKeyRelationshipAttribute = `${basePath}.${indexColumn.label}`;
  const accessorKeyFull = `${accessorKeyRelationship}.${accessorKeyRelationshipAttribute}`;
  const accessorKeyElasticSearch = `${indexColumn.parentPath}.${accessorKeyRelationshipAttribute}`;

  if (indexColumn.type === "date") {
    return {
      ...dateCell(
        indexColumn.value,
        accessorKeyElasticSearch,
        indexColumn.parentType,
        true,
        indexColumn
      ),
      // The results expose included resources by relationship name, which can differ from the type.
      cell: ({ row: { original } }) => (
        <span style={{ whiteSpace: "nowrap" }}>
          {_.castArray(_.get(original, accessorKeyRelationship)).map(
            (resource: any, index) => (
              <DateView
                key={index}
                date={_.get(resource, accessorKeyRelationshipAttribute)}
              />
            )
          )}
        </span>
      ),
      columnSelectorString: path
    };
  } else {
    return {
      id: indexColumn.value,
      header: () => (
        <NestedColumnLabel
          label={indexColumn.label}
          relationship={indexColumn.parentName ?? ""}
        />
      ),
      accessorKey: accessorKeyElasticSearch,
      isKeyword: indexColumn.keywordMultiFieldSupport,
      isKeywordNumeric: indexColumn.keywordNumericSupport,
      isColumnVisible: true,
      cell: ({ row: { original } }) => {
        let values: any[] = [original];

        for (const key of accessorKeyFull.split(".")) {
          values = values
            .flatMap((v) => {
              if (v === undefined || v === null) return [];

              const nextValue = v[key];
              return Array.isArray(nextValue) ? nextValue : [nextValue];
            })
            .filter((v) => v !== undefined && v !== null);
        }

        return <>{values.join(", ")}</>;
      },
      relationshipType: indexColumn.parentType,
      columnSelectorString: path
    };
  }
}

export interface NestedColumnLabelProps {
  label: string;
  relationship: string;
}

export function NestedColumnLabel({
  label,
  relationship
}: NestedColumnLabelProps) {
  const { formatMessage, messages } = useDinaIntl();

  const relationshipLabel = messages["title_" + relationship]
    ? formatMessage(("title_" + relationship) as any)
    : _.startCase(relationship);

  return <FieldHeader name={label} prefixName={relationshipLabel} />;
}

/**
 * Resolves a dot-notation managed attribute path (e.g. "organism.managedAttributes.org_test"
 * or "managedAttributes.org_test") by matching against the dynamic fields config, then
 * delegates to getManagedAttributesColumn.
 */
async function resolveDotNotationManagedAttribute(
  path: string,
  config: DynamicFieldsMappingConfig,
  apiClient: Kitsu
): Promise<TableColumn<KitsuResource> | undefined> {
  const dotParts = path.split(".");

  // Try entity-level configs: {fieldName}.{key}
  for (const fc of config.fields) {
    if (fc.type !== "managedAttribute") continue;
    const fieldName = fc.path.split(".").pop() ?? "";
    if (dotParts[0] !== fieldName) continue;

    const key = dotParts.slice(1).join(".");
    return getManagedAttributesColumn(
      path,
      fc.component ?? "ENTITY",
      key,
      undefined,
      apiClient,
      config
    );
  }

  // Try relationship configs: {referencedBy}.{fieldName}.{key}
  for (const rc of config.relationshipFields) {
    if (rc.type !== "managedAttribute") continue;
    const fieldName = rc.path.split(".").pop() ?? "";
    const fieldIdx = dotParts.indexOf(fieldName);
    if (fieldIdx <= 0) continue;
    if (dotParts.slice(0, fieldIdx).join(".") !== rc.referencedBy) continue;

    const key = dotParts.slice(fieldIdx + 1).join(".");
    return getManagedAttributesColumn(
      path,
      rc.component ?? "ENTITY",
      key,
      rc.referencedBy,
      apiClient,
      config
    );
  }

  return undefined;
}

// Handle getting columns from query options that contain dynamicField
async function getDynamicFieldColumn<TData extends KitsuResource>(
  path: string,
  apiClient: Kitsu,
  dynamicFieldsMappingConfig?: DynamicFieldsMappingConfig,
  indexMappings?: ESIndexMapping[]
): Promise<TableColumn<TData> | undefined> {
  const pathParts = path.split("/");
  if (pathParts.length > 0) {
    // Handle managed attribute paths (slash-notation).
    if (
      dynamicFieldsMappingConfig &&
      pathParts.length === 3 &&
      pathParts[0].startsWith("managedAttribute")
    ) {
      const component = pathParts[1];
      const key = pathParts[2];
      const relationshipName = parseRelationshipNameFromType(pathParts[0]);

      return getManagedAttributesColumn(
        path,
        component,
        key,
        relationshipName,
        apiClient,
        dynamicFieldsMappingConfig
      );
    }

    // Handle managed attribute paths in dot notation (legacy format from saved exports).
    // Dot notation format: {referencedBy}.{fieldName}.{key} for relationships,
    // or {fieldName}.{key} for entity-level managed attributes.
    if (
      dynamicFieldsMappingConfig &&
      pathParts.length === 1 &&
      !path.startsWith("columnFunction")
    ) {
      const result = await resolveDotNotationManagedAttribute(
        path,
        dynamicFieldsMappingConfig,
        apiClient
      );
      if (result) return result as TableColumn<TData>;
    }

    // Handle field extension paths.
    if (
      dynamicFieldsMappingConfig &&
      pathParts.length === 4 &&
      pathParts[0].startsWith("fieldExtension")
    ) {
      const component = pathParts[1];
      const extension = pathParts[2];
      const field = pathParts[3];
      const relationshipName = parseRelationshipNameFromType(pathParts[0]);

      return getFieldExtensionColumn(
        path,
        component,
        extension,
        field,
        relationshipName,
        apiClient,
        dynamicFieldsMappingConfig
      );
    }

    // Handle identifier paths
    if (
      dynamicFieldsMappingConfig &&
      pathParts.length === 2 &&
      pathParts[0].startsWith("identifier")
    ) {
      const identifierKey = pathParts[1];
      const relationshipName = parseRelationshipNameFromType(pathParts[0]);

      return getControlledVocabularyColumn(
        path,
        identifierKey,
        relationshipName,
        "identifier",
        apiClient,
        dynamicFieldsMappingConfig
      );
    }

    // Handle relationship presence paths.
    if (pathParts.length === 3 && pathParts[0] === "relationshipPresence") {
      const relationship = pathParts[1];
      const operator = pathParts[2];
      return getRelationshipPresenceFieldColumn(path, relationship, operator);
    }

    // Handle column functions paths
    if (pathParts.length >= 3 && pathParts[0] === "columnFunction") {
      const fieldId = pathParts[1];

      return {
        columnSelectorString: path,
        accessorKey: path,
        id: fieldId,
        header: () => {
          return (
            <FunctionFieldLabel
              functionFieldPath={path}
              indexMappings={indexMappings}
            />
          );
        },
        isKeyword: true,
        isColumnVisible: true
      };
    }

    // Handle scientific name details (classification) paths.
    if (
      dynamicFieldsMappingConfig &&
      pathParts.length === 2 &&
      pathParts[0].startsWith("classification")
    ) {
      const relationshipName = parseRelationshipNameFromType(pathParts[0]);

      // Classifications are a vocabulary so we can reused the vocabulary functions.
      return getVocabularyColumn(
        path,
        pathParts[1],
        relationshipName,
        "classification",
        apiClient,
        dynamicFieldsMappingConfig
      );
    }

    // Handle image link paths
    if (
      dynamicFieldsMappingConfig &&
      pathParts.length === 2 &&
      pathParts[0] === "imageLink"
    ) {
      return getImageLinkColumn(path, pathParts[1]);
    }
  }

  // Unable to process path.
  return undefined;
}

async function getManagedAttributesColumn<TData extends KitsuResource>(
  path: string,
  component: string,
  key: string,
  relationshipName: string | undefined,
  apiClient: Kitsu,
  dynamicFieldsMappingConfig: DynamicFieldsMappingConfig
): Promise<TableColumn<TData> | undefined> {
  // API request params:
  const params = {
    filter: {
      ...(component !== "ENTITY" && { dinaComponent: component }),
      key
    },
    page: { limit: 1 }
  };

  // Figure out API endpoint using the dynamicFieldsMappingConfig.
  const fieldConfigMatch = dynamicFieldsMappingConfig.fields.find((config) => {
    // Can't be a field config if a relationship name is provided.
    if (relationshipName !== undefined) {
      return false;
    }

    if (config.type === "managedAttribute" && config.component === component) {
      return true;
    }
  });
  const relationshipConfigMatch =
    dynamicFieldsMappingConfig.relationshipFields.find((config) => {
      // Can't be a relationship config if a relationship is not provided.
      if (relationshipName === undefined) {
        return false;
      }

      // Dynamic field type, component and the relationship need to match.
      if (
        config.type === "managedAttribute" &&
        config.component === component &&
        config.referencedBy === relationshipName
      ) {
        return true;
      }
    });

  if (!fieldConfigMatch && !relationshipConfigMatch) {
    console.error(
      "Managed Attribute Config for the following component: " +
        component +
        " could not be determined."
    );
    return;
  }
  if (fieldConfigMatch && relationshipConfigMatch) {
    console.error(
      "Managed Attribute Config found for both field and relationship side. Ensure dynamic configuration is correct."
    );
    return;
  }

  try {
    if (fieldConfigMatch) {
      // API request for the managed attribute.
      const managedAttribute = await fetchDynamicField(
        apiClient,
        fieldConfigMatch.apiEndpoint,
        params
      );

      if (managedAttribute?.[0]) {
        return getAttributesManagedAttributeColumn<TData>(
          path,
          managedAttribute?.[0],
          fieldConfigMatch
        );
      }
    }

    if (relationshipConfigMatch) {
      // API request for the managed attribute.
      const managedAttribute = await fetchDynamicField(
        apiClient,
        relationshipConfigMatch.apiEndpoint,
        params
      );
      if (managedAttribute?.[0]) {
        return getIncludedManagedAttributeColumn<TData>(
          path,
          managedAttribute?.[0],
          relationshipConfigMatch
        );
      }
    }
  } catch (error) {
    // Handle the error here, e.g., log it or display an error message.
    throw error;
  }

  return undefined;
}

export function getIncludedManagedAttributeColumn<TData extends KitsuResource>(
  path: string,
  managedAttribute: any,
  config: RelationshipDynamicField
): TableColumn<TData> {
  const managedAttributeKey = managedAttribute.key;
  const accessorKey = `${config.path}.${managedAttributeKey}`;

  const pathParts = config.path.split(".");
  const fieldName = pathParts[pathParts.length - 1];

  const managedAttributesColumn = {
    cell: ({ row: { original } }) => {
      const valuePath = buildRelationshipAccessorPath(
        accessorKey,
        config.referencedBy
      );
      const value = collectPathValues(original, valuePath);
      return <>{value}</>;
    },
    header: () => (
      <IncludedManagedAttributeLabel
        name={managedAttribute.name}
        relationship={config.referencedBy}
      />
    ),
    accessorKey,
    id: `${config.referencedBy}.${fieldName}.${managedAttributeKey}`,
    isKeyword: managedAttribute.vocabularyElementType === "STRING",
    isColumnVisible: true,
    relationshipType: config.referencedType,
    managedAttribute,
    config,
    columnSelectorString: path
  };

  return managedAttributesColumn;
}

export interface IncludedManagedAttributeLabelProps {
  name: string;
  relationship: string;
}

export function IncludedManagedAttributeLabel({
  name,
  relationship
}: IncludedManagedAttributeLabelProps) {
  const { messages, formatMessage } = useDinaIntl();

  const relationshipLabel = messages["title_" + relationship]
    ? formatMessage(("title_" + relationship) as any)
    : _.startCase(relationship);

  return (
    <>
      {relationshipLabel}
      {" - "}
      {_.startCase(name)}
    </>
  );
}

export function getAttributesManagedAttributeColumn<
  TData extends KitsuResource
>(
  path: string,
  managedAttribute: any,
  config: DynamicField
): TableColumn<TData> {
  const managedAttributeKey = managedAttribute.key;
  const accessorKey = `${config.path}.${managedAttributeKey}`;

  const pathParts = config.path.split(".");
  const attributesIndex = pathParts.indexOf("attributes");
  const fieldName =
    attributesIndex !== -1
      ? pathParts.slice(attributesIndex + 1).join(".")
      : pathParts[pathParts.length - 1];

  const managedAttributesColumn = {
    header: () => <FieldHeader name={managedAttribute.name} />,
    accessorKey,
    id: `${fieldName}.${managedAttributeKey}`,
    isKeyword: managedAttribute.vocabularyElementType === "STRING",
    isColumnVisible: true,
    config,
    managedAttribute,
    sortDescFirst: true,
    columnSelectorString: path
  };

  return managedAttributesColumn;
}

// Get attribute and included extension values columns
async function getFieldExtensionColumn<TData extends KitsuResource>(
  path: string,
  component: string,
  extension: string,
  field: string,
  relationshipName: string | undefined,
  apiClient: Kitsu,
  dynamicFieldsMappingConfig: DynamicFieldsMappingConfig
): Promise<TableColumn<TData> | undefined> {
  // API request params:
  const params = {
    filter: {
      "extension.fields.dinaComponent": component,
      "extension.fields.key": field,
      "extension.key": extension
    },
    page: { limit: 1 }
  };

  // Figure out API endpoint using the dynamicFieldsMappingConfig.
  const fieldConfigMatch = dynamicFieldsMappingConfig.fields.find((config) => {
    // Can't be a field config if a relationship name is provided.
    if (relationshipName !== undefined) {
      return false;
    }

    if (config.type === "fieldExtension" && config.component === component) {
      return true;
    }
  });
  const relationshipConfigMatch =
    dynamicFieldsMappingConfig.relationshipFields.find((config) => {
      // Can't be a relationship config if a relationship is not provided.
      if (relationshipName === undefined) {
        return false;
      }

      // Dynamic field type, component and the relationship need to match.
      if (
        config.type === "fieldExtension" &&
        config.component === component &&
        config.referencedBy === relationshipName
      ) {
        return true;
      }
    });

  if (!fieldConfigMatch && !relationshipConfigMatch) {
    console.error(
      "Field Extension Config for the following component: " +
        component +
        " could not be determined."
    );
    return;
  }
  if (fieldConfigMatch && relationshipConfigMatch) {
    console.error(
      "Field Extension Config found for both field and relationship side. Ensure dynamic configuration is correct."
    );
    return;
  }

  try {
    if (fieldConfigMatch) {
      // API request for the field extension.
      const extensionValueRequest = await fetchDynamicField(
        apiClient,
        fieldConfigMatch.apiEndpoint,
        params
      );
      const extensionPackage = extensionValueRequest?.[0];
      const fieldDefinition =
        extensionValueRequest?.[0]?.extension?.fields?.find(
          (extensionField) => extensionField?.key === field
        );

      if (extensionPackage && fieldDefinition) {
        return getAttributeExtensionFieldColumn(
          path,
          fieldConfigMatch,
          extensionPackage,
          fieldDefinition
        );
      }
    }

    if (relationshipConfigMatch) {
      // API request for the field extension.
      const extensionValueRequest = await fetchDynamicField(
        apiClient,
        relationshipConfigMatch.apiEndpoint,
        params
      );
      const extensionPackage = extensionValueRequest?.[0];
      const fieldDefinition =
        extensionValueRequest?.[0]?.extension?.fields?.find(
          (extensionField) => extensionField?.key === field
        );

      if (extensionPackage && fieldDefinition) {
        return getIncludedExtensionFieldColumn(
          path,
          relationshipConfigMatch,
          extensionPackage,
          fieldDefinition
        );
      }
    }
  } catch (error) {
    // Handle the error here, e.g., log it or display an error message.
    throw error;
  }
}

export function getAttributeExtensionFieldColumn<TData extends KitsuResource>(
  path: string,
  config: DynamicField,
  extensionValue: any,
  extensionField: any
): TableColumn<TData> {
  const fieldExtensionResourceType = config.path.split(".").at(-1);
  const extensionValuesColumn = {
    accessorKey: `${config.path}.${extensionValue.id}.${extensionField.key}`,
    id: `${fieldExtensionResourceType}.${extensionValue.id}.${extensionField.key}`,
    header: () => `${extensionValue.extension.name} - ${extensionField.name}`,
    label: `${extensionValue.extension.name} - ${extensionField.name}`,
    isKeyword: true,
    isColumnVisible: true,
    config,
    extensionValue,
    extensionField,
    columnSelectorString: path
  };

  return extensionValuesColumn;
}

export function getIncludedExtensionFieldColumn(
  path: string,
  config: RelationshipDynamicField,
  extensionValue: any,
  extensionField: any
) {
  const fieldExtensionResourceType = config.path.split(".").at(-1);
  const accessorKey = `${config.path}.${extensionValue.id}.${extensionField.key}`;
  const extensionValuesColumn = {
    cell: ({ row: { original } }) => {
      const valuePath = buildRelationshipAccessorPath(
        accessorKey,
        config.referencedBy
      );
      const value = collectPathValues(original, valuePath);
      return <>{value}</>;
    },
    accessorKey,
    id: `${config.referencedBy}.${fieldExtensionResourceType}.${extensionValue.id}.${extensionField.key}`,
    header: () => (
      <IncludedExtensionFieldLabel
        extensionPackage={extensionValue?.extension?.name ?? ""}
        name={extensionField?.name ?? ""}
        relationship={config?.referencedBy ?? ""}
      />
    ),
    label: `${_.startCase(config.referencedBy)} - ${
      extensionValue.extension.name
    } - ${extensionField.name}`,
    isKeyword: true,
    isColumnVisible: true,
    relationshipType: config.referencedType,
    config,
    extensionValue,
    extensionField,
    columnSelectorString: path
  };

  return extensionValuesColumn;
}

export interface IncludedExtensionFieldLabelProps {
  extensionPackage: string;
  name: string;
  relationship: string;
}

export function IncludedExtensionFieldLabel({
  name,
  extensionPackage,
  relationship
}: IncludedExtensionFieldLabelProps) {
  const { messages, formatMessage } = useDinaIntl();

  const relationshipLabel = messages["title_" + relationship]
    ? formatMessage(("title_" + relationship) as any)
    : _.startCase(relationship);

  return (
    <>
      {relationshipLabel}
      {" - "}
      {extensionPackage}
      {" - "}
      {name}
    </>
  );
}

async function getVocabularyColumn<TData extends KitsuResource>(
  path: string,
  vocabularyKey: string,
  relationshipName: string | undefined,
  dynamicType: DynamicFieldType,
  apiClient: Kitsu,
  dynamicFieldsMappingConfig: DynamicFieldsMappingConfig
): Promise<TableColumn<TData> | undefined> {
  // API request params: the vocabulary items are a list, so load them all to find the key.
  const params = {
    page: { limit: 1000 }
  };

  // Figure out API endpoint using the dynamicFieldsMappingConfig.
  const fieldConfigMatch = dynamicFieldsMappingConfig.fields.find((config) => {
    // Can't be a field config if a relationship name is provided.
    if (relationshipName !== undefined) {
      return false;
    }

    if (config.type === dynamicType) {
      return true;
    }
  });
  const relationshipConfigMatch =
    dynamicFieldsMappingConfig.relationshipFields.find((config) => {
      // Can't be a relationship config if a relationship is not provided.
      if (relationshipName === undefined) {
        return false;
      }

      // Dynamic field type, component and the relationship need to match.
      if (
        config.type === dynamicType &&
        config.referencedBy === relationshipName
      ) {
        return true;
      }
    });

  if (!fieldConfigMatch && !relationshipConfigMatch) {
    console.error(
      "Vocabulary Config could not be found in the dynamic fields mapping."
    );
    return;
  }
  if (fieldConfigMatch && relationshipConfigMatch) {
    console.error(
      "Vocabulary Config found for both field and relationship side. Ensure dynamic configuration is correct."
    );
    return;
  }

  try {
    if (fieldConfigMatch) {
      // API request for the vocabulary
      const vocabularyRequest = await fetchDynamicField(
        apiClient,
        fieldConfigMatch.apiEndpoint,
        params
      );

      // Find the Vocabulary Element based on the vocabulary key.
      const vocabularyElements =
        vocabularyRequest as any as VocabularyElement[];
      const elementsArray = Array.isArray(vocabularyElements)
        ? vocabularyElements
        : (vocabularyElements as any)?.vocabularyElements;
      const vocabularyElement = elementsArray.find(
        (vocab) => (vocab?.key || vocab?.id) === vocabularyKey
      );

      if (vocabularyElement) {
        return getAttributeVocabularyColumn(
          path,
          vocabularyElement,
          fieldConfigMatch
        );
      }
    }

    if (relationshipConfigMatch) {
      // API request for the vocabularies
      const vocabularyRequest = await fetchDynamicField(
        apiClient,
        relationshipConfigMatch.apiEndpoint,
        params
      );

      // Find the Vocabulary Element based on the vocabulary key.
      const vocabularyElements =
        vocabularyRequest as any as VocabularyElement[];
      const elementsArray = Array.isArray(vocabularyElements)
        ? vocabularyElements
        : (vocabularyElements as any)?.vocabularyElements;
      const vocabularyElement = elementsArray.find(
        (vocab) => (vocab?.key || vocab?.id) === vocabularyKey
      );

      if (vocabularyElement) {
        return getIncludedVocabularyColumn(
          path,
          vocabularyElement,
          relationshipConfigMatch
        );
      }
    }
  } catch (error) {
    // Handle the error here, e.g., log it or display an error message.
    throw error;
  }
}

/**
 * Extracts the portion of a path string that comes after "attributes".
 *
 * @param path The full path string containing "attributes".
 * @returns The portion of the path after "attributes", or the last segment if "attributes"
 *    is not found.
 */
function getPathAfterAttributes(path: string): string {
  const parts = path.split(".");
  const attributesIndex = parts.indexOf("attributes");
  return attributesIndex !== -1
    ? parts.slice(attributesIndex + 1).join(".")
    : parts[parts.length - 1];
}

export function getAttributeVocabularyColumn<TData extends KitsuResource>(
  path: string,
  vocabulary: VocabularyElement,
  config: DynamicField
): TableColumn<TData> {
  const accessorKey = `${config.path}.${vocabulary.key || vocabulary.id}`;
  const fieldName = getPathAfterAttributes(config.path);

  const vocabularyColumn = {
    header: () => <VocabularyFieldHeader vocabulary={vocabulary} />,
    accessorKey,
    id: `${fieldName}.${vocabulary.key || vocabulary.id}`,
    isKeyword: true,
    isColumnVisible: true,
    config,
    vocabulary,
    sortDescFirst: true,
    columnSelectorString: path
  };

  return vocabularyColumn;
}

export function getIncludedVocabularyColumn<TData extends KitsuResource>(
  path: string,
  vocabulary: VocabularyElement,
  config: RelationshipDynamicField
): TableColumn<TData> {
  const accessorKey = `${config.path}.${vocabulary.key || vocabulary.id}`;
  const fieldName = getPathAfterAttributes(config.path);

  const vocabularyColumn = {
    cell: ({ row: { original } }) => {
      const valuePath = buildRelationshipAccessorPath(
        accessorKey,
        config.referencedBy
      );
      const value = collectPathValues(original, valuePath);
      return <>{value}</>;
    },
    header: () => (
      <IncludedVocabularyLabel
        vocabulary={vocabulary}
        relationship={config.referencedBy}
      />
    ),
    accessorKey,
    id: `${config.referencedBy}.${fieldName}.${
      vocabulary.key || vocabulary.id
    }`,
    isKeyword: true,
    isColumnVisible: true,
    relationshipType: config.referencedType,
    vocabulary,
    config,
    columnSelectorString: path
  };

  return vocabularyColumn;
}

export interface IncludedVocabularyLabelProps {
  vocabulary: VocabularyElement;
  relationship: string;
}

export function IncludedVocabularyLabel({
  vocabulary,
  relationship
}: IncludedVocabularyLabelProps) {
  const { messages, formatMessage, locale } = useDinaIntl();

  const relationshipLabel = messages["title_" + relationship]
    ? formatMessage(("title_" + relationship) as any)
    : _.startCase(relationship);

  const label =
    vocabulary?.multilingualTitle?.titles?.find(
      (title) => title.lang === locale
    )?.title ?? vocabulary.id;

  return (
    <>
      {relationshipLabel}
      {" - "}
      {label}
    </>
  );
}

async function getControlledVocabularyColumn<TData extends KitsuResource>(
  path: string,
  controlledVocabularyKey: string,
  relationshipName: string | undefined,
  dynamicType: DynamicFieldType,
  apiClient: Kitsu,
  dynamicFieldsMappingConfig: DynamicFieldsMappingConfig
): Promise<TableColumn<TData> | undefined> {
  // API request params:
  const params = {
    page: { limit: 1 },
    filter: SimpleSearchFilterBuilder.create<ControlledVocabularyItem>()
      .where("uuid", "EQ", controlledVocabularyKey)
      .build()
  };

  // Figure out API endpoint using the dynamicFieldsMappingConfig.
  const fieldConfigMatch = dynamicFieldsMappingConfig.fields.find((config) => {
    // Can't be a field config if a relationship name is provided.
    if (relationshipName !== undefined) {
      return false;
    }

    if (config.type === dynamicType) {
      return true;
    }
  });
  const relationshipConfigMatch =
    dynamicFieldsMappingConfig.relationshipFields.find((config) => {
      // Can't be a relationship config if a relationship is not provided.
      if (relationshipName === undefined) {
        return false;
      }

      // Dynamic field type, component and the relationship need to match.
      if (
        config.type === dynamicType &&
        config.referencedBy === relationshipName
      ) {
        return true;
      }
    });

  if (!fieldConfigMatch && !relationshipConfigMatch) {
    console.error(
      "Controlled Vocabulary Config could not be found in the dynamic fields mapping."
    );
    return;
  }
  if (fieldConfigMatch && relationshipConfigMatch) {
    console.error(
      "Controlled Vocabulary Config found for both field and relationship side. Ensure dynamic configuration is correct."
    );
    return;
  }

  try {
    if (fieldConfigMatch) {
      // API request for the controlled vocabulary
      const controlledVocabularyRequest = await fetchDynamicField(
        apiClient,
        fieldConfigMatch.apiEndpoint,
        params
      );

      // Find the Controlled Vocabulary Items based on the controlled vocabulary key.
      const controlledVocabularyItems =
        controlledVocabularyRequest as any as ControlledVocabularyItem[];
      const controlledVocabularyItem = controlledVocabularyItems.find(
        (vocab) => (vocab?.id || vocab.key) === controlledVocabularyKey
      );

      if (controlledVocabularyItem) {
        return getAttributeControlledVocabularyColumn(
          path,
          controlledVocabularyItem,
          fieldConfigMatch
        );
      }
    }

    if (relationshipConfigMatch) {
      // API request for the controlled vocabulary
      const controlledVocabularyRequest = await fetchDynamicField(
        apiClient,
        relationshipConfigMatch.apiEndpoint,
        params
      );

      // Find the Controlled Vocabulary Items based on the Controlled Vocabulary key.
      const controlledVocabularyItems =
        controlledVocabularyRequest as any as ControlledVocabularyItem[];
      const controlledVocabularyItem = controlledVocabularyItems.find(
        (vocab) => (vocab?.id || vocab.key) === controlledVocabularyKey
      );

      if (controlledVocabularyItem) {
        return getIncludedControlledVocabularyColumn(
          path,
          controlledVocabularyItem,
          relationshipConfigMatch
        );
      }
    }
  } catch (error) {
    // Handle the error here, e.g., log it or display an error message.
    throw error;
  }
}

export function getAttributeControlledVocabularyColumn<
  TData extends KitsuResource
>(
  path: string,
  controlledVocabularyItem: ControlledVocabularyItem,
  config: DynamicField
): TableColumn<TData> {
  const accessorKey = `${config.path}.${
    controlledVocabularyItem.key || controlledVocabularyItem.id
  }`;
  const pathParts = config.path.split(".");
  const fieldName = pathParts[pathParts.length - 1];

  const controlledVocabularyColumn = {
    header: () => (
      <ControlledVocabularyFieldHeader
        controlledVocabularyItem={controlledVocabularyItem}
      />
    ),
    accessorKey,
    id: `${fieldName}.${
      controlledVocabularyItem.key || controlledVocabularyItem.id
    }`,
    isKeyword: true,
    isColumnVisible: true,
    config,
    controlledVocabularyItem,
    sortDescFirst: true,
    columnSelectorString: path
  };

  return controlledVocabularyColumn;
}

export function getIncludedControlledVocabularyColumn<
  TData extends KitsuResource
>(
  path: string,
  controlledVocabularyItem: ControlledVocabularyItem,
  config: RelationshipDynamicField
): TableColumn<TData> {
  const accessorKey = `${config.path}.${
    controlledVocabularyItem.key || controlledVocabularyItem.id
  }`;

  const pathParts = config.path.split(".");
  const fieldName = pathParts[pathParts.length - 1];

  const controlledVocabularyColumn = {
    cell: ({ row: { original } }) => {
      const valuePath = buildRelationshipAccessorPath(
        accessorKey,
        config.referencedBy
      );
      const value = collectPathValues(original, valuePath);
      return <>{value}</>;
    },
    header: () => (
      <IncludedControlledVocabularyLabel
        controlledVocabularyItem={controlledVocabularyItem}
        relationship={config.referencedBy}
      />
    ),
    accessorKey,
    id: `${config.referencedBy}.${fieldName}.${
      controlledVocabularyItem.key || controlledVocabularyItem.id
    }`,
    isKeyword: true,
    isColumnVisible: true,
    relationshipType: config.referencedType,
    controlledVocabularyItem,
    config,
    columnSelectorString: path
  };

  return controlledVocabularyColumn;
}

export interface IncludedControlledVocabularyLabelProps {
  controlledVocabularyItem: ControlledVocabularyItem;
  relationship: string;
}

export function IncludedControlledVocabularyLabel({
  controlledVocabularyItem,
  relationship
}: IncludedControlledVocabularyLabelProps) {
  const { messages, formatMessage, locale } = useDinaIntl();

  const relationshipLabel = messages["title_" + relationship]
    ? formatMessage(("title_" + relationship) as any)
    : _.startCase(relationship);

  const label =
    controlledVocabularyItem?.multilingualTitle?.titles?.find(
      (title) => title.lang === locale
    )?.title ??
    controlledVocabularyItem.name ??
    controlledVocabularyItem.key ??
    controlledVocabularyItem.id;

  return (
    <>
      {relationshipLabel}
      {" - "}
      {label}
    </>
  );
}

export function getRelationshipPresenceFieldColumn<TData extends KitsuResource>(
  path: string,
  relationship: string,
  operator: string
): TableColumn<TData> {
  return {
    accessorKey: `data.relationships`,
    id: `relationshipPresence.${relationship}.${operator}`,
    header: () => <RelationshipPresenceLabel relationship={relationship} />,
    cell: ({ row: { original } }) => {
      const relationshipExists = _.get(
        original,
        `data.relationships.${relationship}.data`
      );
      // Relationship could be an array or object.
      if (
        (Array.isArray(relationshipExists) && relationshipExists.length > 0) ||
        (relationshipExists as any)?.id
      ) {
        return <FaCheckSquare />;
      }

      // No relationship found.
      return <FaRegSquare />;
    },
    relationshipType: relationship,
    label: _.startCase(`${relationship}`),
    isKeyword: true,
    isColumnVisible: true,
    enableSorting: false,
    columnSelectorString: path
  };
}

export interface RelationshipPresenceLabelProps {
  relationship: string;
}

/**
 * Component used for generating the relationship presence label with locale support.
 * @param relationship Relationship being displayed
 * @returns String with the label
 */
export function RelationshipPresenceLabel({
  relationship
}: RelationshipPresenceLabelProps) {
  const { formatMessage, messages } = useDinaIntl();

  const relationshipLabel = messages["title_" + relationship]
    ? formatMessage(("title_" + relationship) as any)
    : _.startCase(relationship);

  return (
    <>
      {formatMessage("field__relationshipPresence_column", {
        relationshipName: relationshipLabel
      })}
    </>
  );
}

// Fetch filtered dynamic field from back end
async function fetchDynamicField(apiClient: Kitsu, path, params?: GetParams) {
  try {
    const { data } = await apiClient.get(path, params ?? {});
    return data;
  } catch {
    return undefined;
  }
}

/**
 * Function to get values from an object using a path, collecting all values when encountering arrays.
 * If the path leads to an array at any point, it collects values from all elements
 * and returns them as a semi-colon separated string.
 *
 * @param {object} object - The object to search in.
 * @param {string} path - The path to the desired value(s).
 * @returns {any} - The value or semi-colon separated values at the specified path, or undefined if not found.
 */
export function collectPathValues(object: any, path: string): any {
  if (!path) return object;

  const parts = path.split(".");
  const part = parts[0];
  const remainingPath = parts.slice(1).join(".");

  if (object === null || object === undefined) return undefined;

  if (Array.isArray(object[part])) {
    // If we've reached the end of the path and found an array, return its elements joined
    if (parts.length === 1) {
      return object[part].join("; ");
    }

    // Process each array element recursively and join the results
    const results = object[part]
      .map((item) => collectPathValues(item, remainingPath))
      .filter((result) => result !== undefined);

    return results.length ? results.join("; ") : undefined;
  } else {
    // Continue traversing if not an array
    if (parts.length === 1) {
      return object[part];
    }

    return collectPathValues(object[part], remainingPath);
  }
}

export interface FunctionFieldLabelProps {
  functionFieldPath: string;
  indexMappings?: ESIndexMapping[];
}

export function FunctionFieldLabel({
  functionFieldPath,
  indexMappings
}: FunctionFieldLabelProps) {
  const { messages, formatMessage } = useDinaIntl();
  const pathParts = functionFieldPath.split("/");

  if (pathParts.length >= 3 && pathParts[0] === "columnFunction") {
    const functionName = pathParts[2];

    // Rejoin the remaining parts because the JSON might contain slashes (e.g. URLs)
    const paramJsonStr =
      pathParts.length > 3 ? pathParts.slice(3).join("/") : undefined;

    let rawValues: string[] = [];

    // Helper to recursively extract all string values from the JSON structure
    const extractStringValues = (obj: any): string[] => {
      if (typeof obj === "string") return [obj];
      if (Array.isArray(obj)) {
        return obj.flatMap(extractStringValues);
      }
      if (typeof obj === "object" && obj !== null) {
        return Object.values(obj).flatMap(extractStringValues);
      }
      return [];
    };

    if (paramJsonStr) {
      try {
        const parsed = JSON.parse(paramJsonStr);
        rawValues = extractStringValues(parsed);
      } catch (e) {
        // Fallback if parsing fails, though unlikely if generated correctly
        console.error("Failed to parse column function params", e);
      }
    }

    const paramObjects = _.compact(
      rawValues.map((field) => {
        const mappingMatch = indexMappings?.find((mapping) =>
          mapping.parentName
            ? mapping.value === field ||
              field.includes(`${mapping.parentName}.${mapping.label}`)
            : mapping.label === field
        );

        if (!mappingMatch) return undefined;

        // Create new object instead of referencing object from indexMappings
        const paramObject = { ...mappingMatch };

        if (paramObject.parentName && paramObject.value !== field) {
          paramObject.label = field.replace(paramObject.parentName, "");
        }

        return paramObject;
      })
    );

    const formattedParamStr =
      paramObjects && paramObjects.length > 0
        ? " (" +
          paramObjects
            ?.map((field) => {
              return (
                (field.parentName
                  ? (messages[field.parentName]
                      ? formatMessage(field.parentName as any)
                      : _.startCase(field.parentName)) + " "
                  : "") +
                (messages[field.label]
                  ? formatMessage(field.label as any)
                  : _.startCase(field.label))
              );
            })
            .join(" + ") +
          ")"
        : "";

    return <div>{formatMessage(functionName as any) + formattedParamStr}</div>;
  } else {
    return <></>;
  }
}

/**
 * Builds a value path by inserting the first segment of `referencedBy` at index 1
 * of the accessor key parts.
 *
 * e.g. accessorKey: "included.managedAttributes.myKey"
 *      referencedBy: "organism.determination"
 *      result: "included.organism.managedAttributes.myKey"
 */
export function buildRelationshipAccessorPath(
  accessorKey: string,
  referencedBy: string | undefined
): string {
  if (!referencedBy) {
    return accessorKey;
  }

  const parts = accessorKey.split(".");
  const referencedByRoot = (referencedBy ?? "").split(".")[0];
  parts.splice(1, 0, referencedByRoot);
  return parts.join(".");
}
