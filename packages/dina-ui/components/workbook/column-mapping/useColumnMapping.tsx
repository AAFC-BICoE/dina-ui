import { Z_INDEX } from "common-ui";
import { PersistedResource } from "kitsu";
import _ from "lodash";
import { useEffect, useMemo, useState } from "react";
import {
  SelectField,
  SimpleSearchFilterBuilder,
  Tooltip,
  useApiClient,
  useQuery
} from "../../../../common-ui/lib";
import { useDinaIntl } from "../../../intl/dina-ui-intl";
import {
  ControlledVocabularyItem,
  ManagedAttribute,
  MaterialSample,
  VocabularyElement
} from "../../../types/collection-api";
import { useWorkbookContext } from "../WorkbookProvider";
import {
  LinkOrCreateSetting,
  RelationshipMapping,
  WorkbookColumnMap
} from "../types/Workbook";
import FieldMappingConfig from "../utils/FieldMappingConfig";
import { useWorkbookConverter } from "../utils/useWorkbookConverter";
import {
  FieldOptionType,
  MULTI_SELECT_FIELDS,
  SPLIT_VALUE_FIELDS,
  WorkbookColumnInfo,
  compareAlphanumeric,
  findMatchField,
  generateWorkbookFieldOptions,
  getColumnHeaders,
  getRelationshipUniqueValues,
  validateTemplateIntegrity
} from "../utils/workbookMappingUtils";
import { FieldMapType } from "./WorkbookColumnMapping";
import { Person } from "../../../types/agent-api/resources/Person";
import { FaExclamationTriangle } from "react-icons/fa";
import { ResourceNameIdentifier } from "../../../types/common/resources/ResourceNameIdentifier";
import {
  PersonSelectField,
  ProjectSelectField
} from "../../resource-select-fields/resource-select-fields";
import {
  COLLECTION_MANAGED_ATTRIBUTE_ID,
  COLLECTION_OTHER_IDENTIFIERS_ID,
  OBJECT_STORE_MANAGED_ATTRIBUTE_ID,
  TAXONOMIC_RANK_VOCABULARY_PATH
} from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";

export function useColumnMapping() {
  const { formatMessage } = useDinaIntl();
  const { apiClient } = useApiClient();
  const {
    spreadsheetData,
    setColumnMap,
    setRelationshipMapping,
    workbookColumnMap,
    relationshipMapping,
    columnUniqueValues,
    sheet,
    type,
    group: groupName
  } = useWorkbookContext();

  const { flattenedConfig } = useWorkbookConverter(FieldMappingConfig, type);

  // Retrieve a string array of the headers from the uploaded spreadsheet.
  const headers = useMemo(() => {
    return getColumnHeaders(spreadsheetData, sheet ?? 0);
  }, [sheet]);

  // Determine if the template provided has been altered.
  const templateIntegrityWarning = useMemo<boolean>(() => {
    if (headers === null) {
      return true;
    }

    return validateTemplateIntegrity(headers);
  }, [headers]);

  // Generate sheet dropdown options
  const sheetOptions = useMemo(() => {
    if (spreadsheetData) {
      return Object.entries(spreadsheetData).map(([sheetNumberString, _]) => {
        const sheetNumber = +sheetNumberString;
        return {
          label: spreadsheetData[sheetNumber].sheetName,
          value: sheetNumber
        };
      });
    } else {
      return [];
    }
  }, [spreadsheetData]);

  const [fieldOptions, setFieldOptions] = useState<FieldOptionType[]>([]);
  const [fieldMap, setFieldMap] = useState<FieldMapType[]>([]);

  const {
    loading: attrLoadingMaterialSample,
    response: attrRespMaterialSample
  } = useQuery<ControlledVocabularyItem[]>({
    path: "collection-api/controlled-vocabulary-item",
    filter: SimpleSearchFilterBuilder.create<ControlledVocabularyItem>()
      .where("dinaComponent", "IN", [
        "MATERIAL_SAMPLE",
        "PREPARATION",
        "COLLECTING_EVENT",
        "ORGANISM",
        "DETERMINATION"
      ])
      .where(
        "controlledVocabulary.uuid" as any,
        "EQ",
        COLLECTION_MANAGED_ATTRIBUTE_ID
      )
      .build(),
    page: { limit: 1000 }
  });

  const {
    loading: attrLoadingMaterialSampleOtherIdentifiers,
    response: attrRespMaterialSampleOtherIdentifiers
  } = useQuery<ControlledVocabularyItem[]>({
    path: "collection-api/controlled-vocabulary-item",
    filter: SimpleSearchFilterBuilder.create()
      .where("controlledVocabulary.uuid", "EQ", COLLECTION_OTHER_IDENTIFIERS_ID)
      .build(),
    page: { limit: 1000 }
  });

  const { loading: attrLoadingMetadata, response: attrRespMetadata } = useQuery<
    ControlledVocabularyItem[]
  >(
    {
      path: "objectstore-api/controlled-vocabulary-item",
      filter: SimpleSearchFilterBuilder.create()
        .where(
          "controlledVocabulary.uuid",
          "EQ",
          OBJECT_STORE_MANAGED_ATTRIBUTE_ID
        )
        .build(),
      page: { limit: 1000 }
    },
    {
      disabled: type !== "metadata"
    }
  );

  const { loading: taxonomicRankLoading, response: taxonomicRankResp } =
    useQuery<ControlledVocabularyItem[]>({
      path: TAXONOMIC_RANK_VOCABULARY_PATH,
      page: { limit: 1000 }
    });

  const { loading: assemblageLoading, response: assemblageResp } = useQuery<
    ResourceNameIdentifier[]
  >(
    {
      path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=assemblage`,
      page: { limit: 1000 }
    },
    {
      deps: [groupName]
    }
  );

  const { loading: collectionLoading, response: collectionResp } = useQuery<
    ResourceNameIdentifier[]
  >(
    {
      path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=collection`,
      page: { limit: 1000 }
    },
    {
      deps: [groupName]
    }
  );
  const { loading: preparationTypeLoading, response: preparationTypeResp } =
    useQuery<ResourceNameIdentifier[]>(
      {
        path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=preparation-type`,
        page: { limit: 1000 }
      },
      {
        deps: [groupName]
      }
    );
  const { loading: preparationMethodLoading, response: preparationMethodResp } =
    useQuery<ResourceNameIdentifier[]>(
      {
        path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=preparation-method`,
        page: { limit: 1000 }
      },
      {
        deps: [groupName]
      }
    );
  const { loading: protocolLoading, response: protocolResp } = useQuery<
    ResourceNameIdentifier[]
  >(
    {
      path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=protocol`,
      page: { limit: 1000 }
    },
    {
      deps: [groupName]
    }
  );
  const { loading: storageUnitLoading, response: storageUnitResp } = useQuery<
    ResourceNameIdentifier[]
  >(
    {
      path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=storage-unit`,
      page: { limit: 1000 }
    },
    {
      deps: [groupName]
    }
  );
  const { loading: projectLoading, response: projectResp } = useQuery<
    ResourceNameIdentifier[]
  >(
    {
      path: `collection-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=project`,
      page: { limit: 1000 }
    },
    {
      deps: [groupName]
    }
  );
  const { loading: personLoading, response: personResp } = useQuery<Person[]>({
    path: `agent-api/person`,
    page: { limit: 1000 }
  });
  const { loading: metadataLoading, response: metadataResp } = useQuery<
    ResourceNameIdentifier[]
  >(
    {
      path: `objectstore-api/resource-name-identifier?filter[group][EQ]=${groupName}&filter[type][EQ]=metadata`,
      page: { limit: 1000 }
    },
    {
      deps: [groupName]
    }
  );

  const loadingData =
    attrLoadingMaterialSample ||
    attrLoadingMetadata ||
    assemblageLoading ||
    collectionLoading ||
    preparationTypeLoading ||
    preparationMethodLoading ||
    protocolLoading ||
    storageUnitLoading ||
    projectLoading ||
    personLoading ||
    taxonomicRankLoading ||
    metadataLoading ||
    attrLoadingMaterialSampleOtherIdentifiers;

  // Eventually this will all be controlled vocabulary.
  const managedAttributes: any[] = [
    ...(attrRespMaterialSample?.data ?? []),
    ...(attrRespMetadata?.data ?? [])
  ];

  const identifiers = attrRespMaterialSampleOtherIdentifiers?.data ?? [];
  // Rank items have the same key/name/multilingualTitle fields the mapping uses.
  const taxonomicRanks = (taxonomicRankResp?.data ?? []) as VocabularyElement[];
  const assemblages = (assemblageResp?.data || []).map((item) => ({
    ...item,
    type: "assemblage"
  }));
  const collections = (collectionResp?.data || []).map((item) => ({
    ...item,
    type: "collection"
  }));
  const preparationTypes = (preparationTypeResp?.data || []).map((item) => ({
    ...item,
    type: "preparation-type"
  }));
  const preparationMethods = (preparationMethodResp?.data || []).map(
    (item) => ({ ...item, type: "preparation-method" })
  );
  const protocols = (protocolResp?.data || []).map((item) => ({
    ...item,
    type: "protocol"
  }));
  const storageUnits = (storageUnitResp?.data || []).map((item) => ({
    ...item,
    type: "storage-unit"
  }));
  const projects = (projectResp?.data || []).map((item) => ({
    ...item,
    type: "project"
  }));
  const persons = (personResp?.data || []).map((item) => ({
    ...item,
    type: "person"
  }));
  const metadatas = (metadataResp?.data || []).map((item) => ({
    ...item,
    type: "metadata"
  }));

  const [loading, setLoading] = useState<boolean>(loadingData);

  function handleManagedAttributeMapping(
    columnHeader: string,
    newWorkbookColumnMap: WorkbookColumnMap
  ) {
    const originalColumnHeader = columnHeader;
    columnHeader = columnHeader.replaceAll(".", "_");

    const fieldPath = "managedAttributes";
    const targetManagedAttr = managedAttributes.find(
      (item) =>
        item.name.toLowerCase().trim() === columnHeader.toLowerCase().trim()
    );

    if (targetManagedAttr) {
      newWorkbookColumnMap[columnHeader] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship: false,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeader] ?? {}
        ).length,
        valueMapping: {
          columnHeader: {
            id: targetManagedAttr.id ?? "",
            type: targetManagedAttr.type
          }
        }
      };
    } else {
      newWorkbookColumnMap[columnHeader] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship: false,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeader] ?? {}
        ).length,
        valueMapping: {}
      };
    }
  }

  function handleOtherIdentifierMapping(
    columnHeader: string,
    newWorkbookColumnMap: WorkbookColumnMap
  ) {
    const originalColumnHeader = columnHeader;
    columnHeader = columnHeader.replaceAll(".", "_");

    const fieldPath = "identifiers";
    const targetIdentifierAttr = identifiers.find(
      (item) =>
        item.name.toLowerCase().trim() === columnHeader.toLowerCase().trim()
    );

    if (targetIdentifierAttr) {
      newWorkbookColumnMap[columnHeader] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship: false,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeader] ?? {}
        ).length,
        valueMapping: {
          columnHeader: {
            id: targetIdentifierAttr.key,
            type: targetIdentifierAttr.type
          }
        }
      };
    } else {
      newWorkbookColumnMap[columnHeader] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship: false,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeader] ?? {}
        ).length,
        valueMapping: {}
      };
    }
  }

  function handleClassificationMapping(
    columnHeader: string,
    newWorkbookColumnMap: WorkbookColumnMap
  ) {
    const originalColumnHeader = columnHeader;
    const columnHeaderValue = columnHeader.replaceAll(".", "_");

    const fieldPath = "organism.determination.scientificNameDetails";
    const targetTaxonomicRank = findTaxonomicRankFromColumn({
      columnHeader: originalColumnHeader,
      originalColumn: originalColumnHeader
    });
    if (targetTaxonomicRank) {
      newWorkbookColumnMap[columnHeaderValue] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship: false,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeaderValue] ?? {}
        ).length,
        valueMapping: {
          columnHeader: {
            key: targetTaxonomicRank.key,
            name: targetTaxonomicRank.name
          }
        }
      };
    } else {
      newWorkbookColumnMap[columnHeaderValue] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship: false,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeaderValue] ?? {}
        ).length,
        valueMapping: {}
      };
    }
  }

  /**
   * Using the original column header, determine the managed attribute if possible.
   *
   * @param originalColumnHeader must be in a path format.
   * @returns managed attribute or undefined.
   */
  function findManagedAttributeMatchFromTemplate(
    originalColumnHeader: string
  ): PersistedResource<ManagedAttribute> | undefined {
    const parts = originalColumnHeader.split(".");
    if (parts.length === 0) {
      // Not in the correct path format. Assuming not a managed attribute path.
      return undefined;
    }

    // Last part is always the key for the managed attribute.
    const key = parts.at(-1);
    const path = parts.slice(0, -1).join(".");

    const config = flattenedConfig[path];
    if (!config) {
      // Assuming not a managed attribute, could not find configuration.
      return undefined;
    }

    // Depending on if it's a controlled vocabulary managed attribute or legacy managed attribute,
    // the dina component will be stored in a different part.
    const configDataComponent =
      config?.managedAttributeComponent ?? config?.filter?.dinaComponent;

    // Find the matching managed attribute based on the key and the dina component.
    return managedAttributes.find(
      (managedAttribute) =>
        managedAttribute.key === key &&
        (configDataComponent === "ENTITY" ||
          managedAttribute?.dinaComponent === configDataComponent)
    );
  }

  function findTaxonomicRankFromColumn(
    columnHeader: WorkbookColumnInfo
  ): VocabularyElement | undefined {
    const rankName =
      columnHeader.originalColumn?.split(".").at(-1) ??
      columnHeader.columnHeader;
    return taxonomicRanks.find(
      (item) =>
        item.name?.toLowerCase().trim() === rankName?.toLowerCase().trim()
    );
  }

  async function resolveColumnMappingAndRelationshipMapping(
    columnHeader: WorkbookColumnInfo,
    fieldPath?: string
  ) {
    const columnHeaderValue = (
      columnHeader.originalColumn ?? columnHeader.columnHeader
    ).replaceAll(".", "_");
    const originalColumnHeader =
      columnHeader.originalColumn ?? columnHeader.columnHeader;

    const newWorkbookColumnMap: WorkbookColumnMap = {};
    const newRelationshipMapping: RelationshipMapping = {};
    if (fieldPath === undefined) {
      const templateManagedAttribute =
        findManagedAttributeMatchFromTemplate(originalColumnHeader);
      if (templateManagedAttribute) {
        newWorkbookColumnMap[columnHeaderValue] = {
          fieldPath:
            originalColumnHeader?.split?.(".")?.slice?.(0, -1)?.join?.(".") ??
            originalColumnHeader,
          originalColumnName: originalColumnHeader,
          showOnUI: true,
          mapRelationship: false,
          numOfUniqueValues: Object.keys(
            columnUniqueValues?.[sheet]?.[columnHeaderValue] ?? {}
          ).length,
          valueMapping: {
            columnHeader: {
              id: templateManagedAttribute.id,
              type: templateManagedAttribute.type
            }
          }
        };
      } else if (
        managedAttributes.findIndex(
          (item) =>
            item.name.toLowerCase().trim() ===
            columnHeaderValue.toLowerCase().trim()
        ) > -1
      ) {
        handleManagedAttributeMapping(
          originalColumnHeader,
          newWorkbookColumnMap
        );
      } else if (
        taxonomicRanks.findIndex(
          (item) =>
            item.name?.toLowerCase().trim() ===
            columnHeaderValue.toLowerCase().trim()
        ) > -1
      ) {
        handleClassificationMapping(originalColumnHeader, newWorkbookColumnMap);
      } else if (
        identifiers.findIndex(
          (item) =>
            item.name.toLowerCase().trim() ===
            columnHeaderValue.toLowerCase().trim()
        ) > -1
      ) {
        handleOtherIdentifierMapping(
          originalColumnHeader,
          newWorkbookColumnMap
        );
      }
    } else if (fieldPath === "organism.determination.scientificNameDetails") {
      handleClassificationMapping(originalColumnHeader, newWorkbookColumnMap);
    } else if (fieldPath === "managedAttributes") {
      handleManagedAttributeMapping(originalColumnHeader, newWorkbookColumnMap);
    } else if (fieldPath === "identifiers") {
      handleOtherIdentifierMapping(originalColumnHeader, newWorkbookColumnMap);
    } else if (fieldPath?.startsWith("parentMaterialSample")) {
      const { valueMapping, multipleValueMappings } =
        await resolveParentMapping(originalColumnHeader);

      newWorkbookColumnMap[columnHeaderValue] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: false,
        mapRelationship: true,
        numOfUniqueValues: 1,
        valueMapping,
        multipleValueMappings
      };
    } else {
      const lastDotIndex = fieldPath.lastIndexOf(".");

      const mapRelationship =
        // Check if there's a dot in the fieldPath
        lastDotIndex > -1 &&
        // Extract everything except the last dot
        [LinkOrCreateSetting.LINK, LinkOrCreateSetting.LINK_UUID_ONLY].includes(
          flattenedConfig[fieldPath.substring(0, lastDotIndex)]
            ?.relationshipConfig?.linkOrCreateSetting
        );

      newWorkbookColumnMap[columnHeaderValue] = {
        fieldPath,
        originalColumnName: originalColumnHeader,
        showOnUI: true,
        mapRelationship,
        numOfUniqueValues: Object.keys(
          columnUniqueValues?.[sheet]?.[columnHeaderValue] ?? {}
        ).length,
        valueMapping: {}
      };

      if (mapRelationship) {
        resolveRelationships(
          newRelationshipMapping,
          columnHeaderValue,
          fieldPath
        );
      }
    }
    return {
      newWorkbookColumnMap,
      newRelationshipMapping
    };
  }

  async function initColumnMap(theFieldOptions: FieldOptionType[]) {
    // Calculate the workbook column mapping based on the name of the spreadsheet column header name
    const newWorkbookColumnMap: WorkbookColumnMap = {};
    const newRelationshipMapping: RelationshipMapping = {};
    for (const columnHeader of headers || []) {
      const fieldPath = findMatchField(columnHeader, theFieldOptions, type);
      const result = await resolveColumnMappingAndRelationshipMapping(
        columnHeader,
        fieldPath
      );
      Object.assign(newWorkbookColumnMap, result.newWorkbookColumnMap);
      Object.assign(newRelationshipMapping, result.newRelationshipMapping);
    }

    setColumnMap(newWorkbookColumnMap);
    setRelationshipMapping(newRelationshipMapping);
    // End of workbook column mapping calculation
  }

  async function generateFieldOptions() {
    setLoading(true);
    const newFieldOptions = generateWorkbookFieldOptions(
      flattenedConfig,
      formatMessage
    );

    const map: FieldMapType[] = [];
    for (const columnHeader of headers || []) {
      const columnHeaderValue =
        columnHeader.originalColumn ?? columnHeader.columnHeader;
      const fieldPath = findMatchField(columnHeader, newFieldOptions, type);
      if (
        fieldPath === undefined ||
        // Also matches preparationManagedAttributes.
        fieldPath.toLowerCase().endsWith("managedattributes")
      ) {
        // check if the columnHeaderValue is one of managedAttributes
        const targetManagedAttr =
          findManagedAttributeMatchFromTemplate(columnHeaderValue) ??
          // The key can differ from the generated column path, so also match the header's name.
          managedAttributes.find((item) =>
            [columnHeaderValue, columnHeader.columnHeader].some(
              (header) =>
                item.name.toLowerCase().trim() === header.toLowerCase().trim()
            )
          );

        // check if the columnHeaderValue or the header's name is one of identifiers
        const identifierTargetAttr = identifiers.find((item) =>
          [columnHeaderValue, columnHeader.columnHeader].some(
            (header) =>
              item.name.toLowerCase().trim() === header.toLowerCase().trim()
          )
        );

        // check if the columnHeaderValue is one of taxonomicRankss
        const targetTaxonomicRank = findTaxonomicRankFromColumn(columnHeader);
        if (targetManagedAttr) {
          if (targetManagedAttr.dinaComponent === "MATERIAL_SAMPLE") {
            map.push({
              targetField: "managedAttributes",
              skipped: false,
              targetKey: targetManagedAttr,
              columnHeader: columnHeader.columnHeader,
              originalColumn: columnHeader.originalColumn
            });
          } else if (targetManagedAttr.dinaComponent === "PREPARATION") {
            map.push({
              targetField: "preparationManagedAttributes",
              skipped: false,
              targetKey: targetManagedAttr,
              columnHeader: columnHeader.columnHeader,
              originalColumn: columnHeader.originalColumn
            });
          } else if (targetManagedAttr.dinaComponent === "COLLECTING_EVENT") {
            map.push({
              targetField: "collectingEvent.managedAttributes",
              skipped: false,
              targetKey: targetManagedAttr,
              columnHeader: columnHeader.columnHeader,
              originalColumn: columnHeader.originalColumn
            });
          } else if (targetManagedAttr.dinaComponent === "ORGANISM") {
            map.push({
              targetField: "organism.managedAttributes",
              skipped: false,
              targetKey: targetManagedAttr,
              columnHeader: columnHeader.columnHeader,
              originalColumn: columnHeader.originalColumn
            });
          } else if (targetManagedAttr.dinaComponent === "DETERMINATION") {
            map.push({
              targetField: "organism.determination.managedAttributes",
              skipped: false,
              targetKey: targetManagedAttr,
              columnHeader: columnHeader.columnHeader,
              originalColumn: columnHeader.originalColumn
            });
          } else {
            map.push({
              targetField: "managedAttributes",
              skipped: false,
              targetKey: targetManagedAttr,
              columnHeader: columnHeader.columnHeader,
              originalColumn: columnHeader.originalColumn
            });
          }
        } else if (targetTaxonomicRank) {
          map.push({
            targetField: "organism.determination.scientificNameDetails",
            skipped: false,
            targetKey: targetTaxonomicRank,
            columnHeader: columnHeader.columnHeader,
            originalColumn: columnHeader.originalColumn
          });
        } else if (identifierTargetAttr) {
          map.push({
            targetField: "identifiers",
            skipped: false,
            targetKey: identifierTargetAttr,
            columnHeader: columnHeader.columnHeader,
            originalColumn: columnHeader.originalColumn
          });
        } else {
          map.push({
            targetField: fieldPath,
            skipped: false,
            columnHeader: columnHeader.columnHeader,
            originalColumn: columnHeader.originalColumn
          });
        }
      } else {
        const targetTaxonomicRank =
          fieldPath === "organism.determination.scientificNameDetails"
            ? findTaxonomicRankFromColumn(columnHeader)
            : undefined;

        map.push({
          targetField: fieldPath,
          skipped: false,
          targetKey: targetTaxonomicRank,
          columnHeader: columnHeader.columnHeader,
          originalColumn: columnHeader.originalColumn
        });
      }
    }
    setFieldMap(map);
    setFieldOptions(newFieldOptions);
    await initColumnMap(newFieldOptions);
    setLoading(false);
  }

  useEffect(() => {
    // Clear mappings first
    setColumnMap({});
    setRelationshipMapping({});
    setFieldMap([]);
    setFieldOptions([]);

    // Then regenerate if data is ready
    if (!loadingData) {
      generateFieldOptions();
    }
  }, [sheet, type, groupName, loadingData]);

  /**
   * Resolve parentMaterialSample value mapping.
   * @param columnHeader the column header of parent material sample in the spreadsheet
   * @param fieldPath the mapped field path
   * @returns
   */
  async function resolveParentMapping(columnHeader: string): Promise<{
    valueMapping: {
      [value: string]: {
        id: string;
        type: string;
      };
    };
    multipleValueMappings?: {
      [value: string]: {
        id: string;
        type: string;
      }[];
    };
  }> {
    const valueMapping: {
      [value: string]: {
        id: string;
        type: string;
      };
    } = {};

    const multipleValueMappings: {
      [value: string]: {
        id: string;
        type: string;
      }[];
    } = {};

    if (spreadsheetData) {
      const spreadsheetHeaders =
        spreadsheetData?.[sheet]?.originalColumns ??
        spreadsheetData?.[sheet]?.rows?.[0]?.content;
      const colIndex = spreadsheetHeaders?.indexOf(columnHeader) ?? -1;

      if (colIndex > -1) {
        const parentValues = _.uniq(
          spreadsheetData[sheet].rows
            .slice(1)
            .map((row) => row.content[colIndex])
            .filter(Boolean)
        );
        // Commas are the IN separator, so names containing one are looked up individually.
        const [commaValues, batchValues] = _.partition(parentValues, (value) =>
          value.includes(",")
        );
        const lookups = [
          ..._.chunk(batchValues, 100).map((chunk) =>
            apiClient.get<MaterialSample[]>("collection-api/material-sample", {
              filter: SimpleSearchFilterBuilder.create<MaterialSample>()
                .where("group", "EQ", groupName)
                .where("materialSampleName", "IN", chunk)
                .build(),
              fields: { "material-sample": "materialSampleName" },
              page: { limit: 1000 }
            })
          ),
          ...commaValues.map((value) =>
            apiClient.get<MaterialSample[]>("collection-api/material-sample", {
              filter: SimpleSearchFilterBuilder.create<MaterialSample>()
                .where("group", "EQ", groupName)
                .where("materialSampleName", "EQ", value)
                .build(),
              fields: { "material-sample": "materialSampleName" },
              page: { limit: 1000 }
            })
          )
        ];
        const matches = _.groupBy(
          (await Promise.all(lookups)).flatMap((response) => response.data),
          (sample) => sample.materialSampleName
        );
        for (const [parentValue, found] of Object.entries(matches)) {
          valueMapping[parentValue] = { id: found[0].id, type };
          if (found.length > 1) {
            multipleValueMappings[parentValue] = found.map((resource) => ({
              id: resource.id,
              type
            }));
          }
        }
      }
    }

    return { valueMapping, multipleValueMappings };
  }

  function findPerson(value: string) {
    return (
      persons.find((item) => item.displayName === value) ??
      persons.find((item) => compareAlphanumeric(item.displayName, value))
    );
  }

  /**
   * Returns the values to display in the relationship mapping for a column.
   * Existing person names containing a comma (e.g. "Cardinal, Sophie") are not split.
   */
  function getRelationshipValues(
    counts: { [value: string]: number },
    fieldPath?: string
  ) {
    return getRelationshipUniqueValues(
      counts,
      fieldPath,
      (value) => !!findPerson(value)
    );
  }

  function resolveRelationships(
    theRelationshipMapping: RelationshipMapping,
    columnHeader: string,
    fieldPath: string
  ) {
    theRelationshipMapping[columnHeader] = {};
    const values = columnUniqueValues?.[sheet][columnHeader];

    if (values) {
      const isSplitValueField = SPLIT_VALUE_FIELDS.has(fieldPath);
      for (const value of Object.keys(
        getRelationshipValues(values, fieldPath)
      )) {
        // Sanitize the key to make it valid for Formik form paths (replace dots)
        const sanitizedKey = value.replaceAll(".", "_");

        // Find initial relationship value without string splitting
        const found: PersistedResource<any> | undefined =
          getInitialRelationshipFieldValues(value);

        // If relationship is found, set it. If not, reset it so it's empty.
        if (found) {
          if (isSplitValueField && fieldPath.includes("displayName")) {
            // Split person fields require the full resource for PersonSelectField
            theRelationshipMapping[columnHeader][sanitizedKey] = found;
          } else if (MULTI_SELECT_FIELDS.has(fieldPath)) {
            // Store full object for multi-select (array)
            theRelationshipMapping[columnHeader][sanitizedKey] = [found];
          } else {
            // Store only id and type for single-select
            theRelationshipMapping[columnHeader][sanitizedKey] = _.pick(found, [
              "id",
              "type"
            ]);
          }
        } else {
          // No value was found without string splitting
          // Now try to find values with string splitting
          const relationshipMappingDefaultValues: {
            id: string;
            type: string;
          }[] = [];
          if (!isSplitValueField && MULTI_SELECT_FIELDS.has(fieldPath)) {
            const splitFieldValues = value
              .split(";")
              .map((item) => item.trim());

            for (const fieldValue of splitFieldValues) {
              const initialRelationshipFieldValue:
                | PersistedResource<any>
                | undefined = getInitialRelationshipFieldValues(fieldValue);

              if (initialRelationshipFieldValue) {
                // Store the full object so ResourceSelectField can display it properly
                relationshipMappingDefaultValues.push(
                  initialRelationshipFieldValue
                );
              }
            }

            theRelationshipMapping[columnHeader][sanitizedKey] =
              relationshipMappingDefaultValues;
          }
        }
      }
    }

    function getInitialRelationshipFieldValues(value: string) {
      let found: PersistedResource<any> | undefined;
      switch (fieldPath) {
        case "assemblages.name":
          found =
            assemblages.find((item) => item.name === value) ??
            assemblages.find((item) => compareAlphanumeric(item.name, value));
          break;
        case "collection.name":
          found =
            collections.find((item) => item.name === value) ??
            collections.find((item) => compareAlphanumeric(item.name, value));
          break;
        case "preparationType.name":
          found =
            preparationTypes.find((item) => item.name === value) ??
            preparationTypes.find((item) =>
              compareAlphanumeric(item.name, value)
            );
          break;
        case "preparationMethod.name":
          found =
            preparationMethods.find((item) => item.name === value) ??
            preparationMethods.find((item) =>
              compareAlphanumeric(item.name, value)
            );
          break;
        case "preparationProtocol.name":
          found =
            protocols.find((item) => item.name === value) ??
            protocols.find((item) => compareAlphanumeric(item.name, value));
          break;
        case "storageUnitUsage.storageUnit.name":
          found =
            storageUnits.find((item) => item.name === value) ??
            storageUnits.find((item) => compareAlphanumeric(item.name, value));
          break;
        case "projects.name":
          found =
            projects.find((item) => item.name === value) ??
            projects.find((item) => compareAlphanumeric(item.name, value));
          break;
        case "collectingEvent.collectors.displayName":
        case "organism.determination.determiner.displayName":
        case "preparedBy.displayName":
        case "dcCreator.displayName":
          found = findPerson(value);
          break;
        case "attachment.name":
          found =
            metadatas.find((item) => item.name === value) ??
            metadatas.find((item) => compareAlphanumeric(item.name, value));
          break;
      }
      return found;
    }
  }

  function getResourceSelectField(
    onChangeRelatedRecord: (
      columnHeader: string,
      fieldValue: string,
      relatedRecord: string,
      targetType: string
    ) => void,
    columnHeader: string,
    fieldPath?: string,
    fieldValue?: string
  ) {
    if (!fieldPath || !fieldValue) {
      return undefined;
    }

    // Sanitize fieldValue for use in form field path (replace dots)
    const sanitizedFieldValue = fieldValue?.replaceAll(".", "_");

    const selectElemName = MULTI_SELECT_FIELDS.has(fieldPath)
      ? `relationshipMapping.${columnHeader.replaceAll(
          ".",
          "_"
        )}.${sanitizedFieldValue}`
      : `relationshipMapping.${columnHeader.replaceAll(
          ".",
          "_"
        )}.${fieldValue.replaceAll(".", "_")}.id`;

    let options: any[] = [];
    let targetType: string = "";
    switch (fieldPath) {
      case "storageUnitUsage.storageUnit.name":
        options = storageUnits.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "storage-unit";
        break;
      case "assemblages.name":
        options = assemblages.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "assemblage";
        break;
      case "collection.name":
        options = collections.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "collection";
        break;
      case "preparationType.name":
        options = preparationTypes.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "preparation-type";
        break;
      case "preparationMethod.name":
        options = preparationMethods.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "preparation-method";
        break;
      case "preparationProtocol.name":
        options = protocols.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "protocol";
        break;
      case "projects.name":
        options = projects.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "project";
        break;
      case "collectingEvent.collectors.displayName":
      case "organism.determination.determiner.displayName":
      case "preparedBy.displayName":
      case "dcCreator.displayName":
        options = persons.map((resource) => ({
          label: resource.displayName,
          value: resource.id,
          resource
        }));
        targetType = "person";
        break;
      case "attachment.name":
        options = metadatas.map((resource) => ({
          label: resource.name,
          value: resource.id,
          resource
        }));
        targetType = "metadata";
        break;
      default:
        options = [];
    }

    // Find duplicate resources to warn the user
    const seen = new Set();
    const duplicateResources: string[] = [];
    options.forEach((option) => {
      if (seen.has(option.label)) {
        duplicateResources.push(option.label);
      } else {
        seen.add(option.label);
      }
    });
    const hasDuplicatesResources = duplicateResources.length > 0;
    const duplicateResourcesSelected = duplicateResources.includes(fieldValue);
    const showDuplicateWarningTooltip =
      hasDuplicatesResources && duplicateResourcesSelected;

    /**
     * Renders the appropriate select field component based on field type.
     * - Split value person fields use a single PersonSelectField per value
     * - Multi-select person fields use PersonSelectField
     * - Multi-select project fields use ProjectSelectField
     * - Other multi-select fields use SelectField with isMulti
     * - Single-select fields use standard SelectField
     */
    function renderSelectField() {
      if (!fieldPath) return null;

      const isMultiSelectField = MULTI_SELECT_FIELDS.has(fieldPath);
      const isPersonField = fieldPath.includes("displayName");
      const isProjectField = fieldPath === "projects.name";

      const commonSelectProps = {
        className: "flex-fill",
        name: selectElemName,
        hideLabel: true,
        selectProps: {
          isClearable: true,
          menuPortalTarget: document.body,
          styles: {
            menuPortal: (base) => ({ ...base, zIndex: Z_INDEX.dropdown })
          }
        }
      };

      // Values are split into individual rows, so each row selects a single person
      if (SPLIT_VALUE_FIELDS.has(fieldPath) && isPersonField) {
        return (
          <PersonSelectField
            {...commonSelectProps}
            onChange={(newValue) => {
              if (!columnHeader || !fieldValue) return;
              onChangeRelatedRecord(
                columnHeader,
                fieldValue,
                (newValue as Person | undefined)?.id as string,
                targetType
              );
            }}
          />
        );
      }

      // Handle multi-select fields
      if (isMultiSelectField) {
        const multiSelectOnChange = (newValue: any) => {
          if (!columnHeader || !fieldValue) return;
          onChangeRelatedRecord(
            columnHeader,
            fieldValue,
            newValue?.map((item: any) => item.id),
            targetType
          );
        };

        if (isPersonField) {
          return (
            <PersonSelectField
              {...commonSelectProps}
              isMulti={true}
              onChange={multiSelectOnChange}
            />
          );
        }

        if (isProjectField) {
          return (
            <ProjectSelectField
              {...commonSelectProps}
              onChange={multiSelectOnChange}
            />
          );
        }

        // Other multi-select fields (future-proof)
        return (
          <SelectField
            {...commonSelectProps}
            options={options}
            isMulti={true}
            onChange={multiSelectOnChange}
          />
        );
      }

      // Handle single-select fields
      return (
        <SelectField
          {...commonSelectProps}
          options={options}
          onChange={(newValue) => {
            if (!columnHeader || !fieldValue) return;
            onChangeRelatedRecord(
              columnHeader,
              fieldValue,
              newValue as string,
              targetType
            );
          }}
        />
      );
    }

    return (
      <div className="d-flex">
        {renderSelectField()}
        {showDuplicateWarningTooltip && (
          <Tooltip
            disableSpanMargin={true}
            className="mt-3 ms-1"
            visibleElement={
              <div className="card pill py-1 px-2 d-flex flex-row align-items-center gap-1 label-default label-outlined bg-warning">
                <FaExclamationTriangle />
              </div>
            }
            directText={formatMessage("duplicateResourcesFound", {
              duplicateResources: duplicateResources.join(", ")
            })}
          />
        )}
      </div>
    );
  }

  return {
    loading,
    workbookColumnMap,
    relationshipMapping,
    fieldMap,
    fieldOptions,
    headers,
    templateIntegrityWarning,
    sheetOptions,
    taxonomicRanks,

    resolveParentMapping,
    resolveColumnMappingAndRelationshipMapping,
    getResourceSelectField,
    getRelationshipValues
  };
}
