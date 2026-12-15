import { SEQDB_MOLECULAR_ANALYSIS_TYPE_ID } from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";
import { useEffect, useState } from "react";
import { useApiClient } from "..";
import {
  DynamicFieldsMappingConfig,
  ESIndexMapping,
  RelationshipAutocompleteField
} from "./types";
import { RELATIONSHIP_PRESENCE_FIELDNAME } from "./query-builder/useQueryBuilderConfig";

export interface UseIndexMappingProps {
  indexName: string;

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
}

export interface OverrideRelationshipConfig {
  [referencedBy: string]: {
    [attributePath: string]: {
      /** Label to override with. */
      label?: string;

      /** Fields to be overrided in. */
      fields?: string[];

      /** Set to false to use a text search (partial matches) instead of the suggestions. */
      distinctTerm?: boolean;

      /**
       * This is useful since reverse relationships are not included in the relationship section of
       * the query.
       */
      isReverseRelationship?: boolean;

      /**
       * Vocabulary endpoint to use if the field is a vocabulary value. This will force it to use
       * a vocabulary search instead of a text search.
       */
      vocabularyEndpoint?: string;
    };
  };
}

/**
 * Attributes of the documents of an index limited to a known set of values. They are searched using
 * a dropdown of translated values.
 */
export const overrideAttributeOptions: {
  [indexName: string]: {
    [fieldPath: string]: { value: string; messageId: string }[];
  };
} = {
  dina_molecular_analysis_run_item_index: {
    "data.attributes.usageType": [
      "generic-molecular-analysis-item",
      "metagenomics-batch-item",
      "quality-control",
      "seq-reaction"
    ].map((value) => ({
      value,
      messageId: `molecularAnalysisRunItemUsageType_${value}`
    }))
  }
};

export const overrideRelationshipConfig: OverrideRelationshipConfig = {
  run: {
    // Allows searching on a part of the run name.
    "attributes.name": {
      distinctTerm: false
    }
  },
  "generic-molecular-analysis-item": {
    "attributes.createdOn": {
      isReverseRelationship: true
    }
  },
  "run-summary": {
    "attributes.name": {
      isReverseRelationship: true
    },
    "attributes.items.genericMolecularAnalysisItemSummary.name": {
      fields: ["keyword"],
      isReverseRelationship: true
    },
    "attributes.items.genericMolecularAnalysisItemSummary.genericMolecularAnalysisSummary.name":
      {
        fields: ["keyword"],
        isReverseRelationship: true
      },
    "attributes.items.genericMolecularAnalysisItemSummary.genericMolecularAnalysisSummary.analysisType":
      {
        fields: ["keyword"],
        isReverseRelationship: true,
        vocabularyEndpoint: `seqdb-api/controlled-vocabulary-item?filter[controlledVocabulary.uuid][EQ]=${SEQDB_MOLECULAR_ANALYSIS_TYPE_ID}`
      }
  },
  "quality-control": {
    "attributes.name": {
      isReverseRelationship: true
    },
    "attributes.qcType": {
      isReverseRelationship: true,
      vocabularyEndpoint: "seqdb-api/vocabulary/qualityControlType"
    }
  },
  "generic-molecular-analysis": {
    "attributes.name": {
      isReverseRelationship: true
    },
    "attributes.analysisType": {
      fields: ["keyword"],
      isReverseRelationship: true,
      vocabularyEndpoint: `seqdb-api/controlled-vocabulary-item?filter[controlledVocabulary.uuid][EQ]=${SEQDB_MOLECULAR_ANALYSIS_TYPE_ID}`
    }
  },
  collectingEvent: {
    "attributes.geographicThesaurus.preferredTerm": {
      fields: ["keyword"]
    },
    "attributes.geographicThesaurus.preferredParent": {
      fields: ["keyword"]
    },
    "attributes.geographicThesaurus.additionalParents": {
      fields: ["keyword"]
    },
    "attributes.geographicThesaurus.source": {
      fields: ["keyword"]
    }
  }
};

/**
 * Custom hook for retrieving the index mapping.
 *
 * The index mapping is used to get all of the fields supported for searching. Also contains
 * additional information on each field.
 *
 * @param indexName The index to retrieve. Example: `dina-material-sample-index`
 */
export function useIndexMapping({
  indexName,
  dynamicFieldMapping,
  enableRelationshipPresence
}: UseIndexMappingProps) {
  const { apiClient } = useApiClient();

  // State to store the index map after it has been retrieved.
  const [indexMap, setIndexMap] = useState<ESIndexMapping[]>();

  // Retrieve the index mapping on the first hook load.
  useEffect(() => {
    async function getIndexMapping() {
      try {
        const mapping = await fetchQueryFieldsByIndex();
        setIndexMap(mapping);
      } catch (error) {
        // Handle the error here, e.g., log it or display an error message.
        console.error(error);
      }
    }
    getIndexMapping();
  }, []);

  /**
   * The query builder options are generated from the elastic search index. This method will
   * request the mappings from the index.
   *
   * @param searchIndexName index to retrieve from.
   * @returns ESIndexMapping[]
   */
  async function fetchQueryFieldsByIndex() {
    try {
      const resp = await apiClient.axios.get("search-api/search-ws/mapping", {
        params: { indexName }
      });

      // Fields that are dynamic do not need to be listed here.
      const fieldAttributesToSkip =
        dynamicFieldMapping?.fields?.map<string>(
          (fieldMapping) => fieldMapping.path
        ) ?? [];
      const relationshipFieldsToSkip: Record<string, string[]> = {};
      dynamicFieldMapping?.relationshipFields?.forEach(
        (relationshipFieldMapping) => {
          (relationshipFieldsToSkip[relationshipFieldMapping.referencedBy] ??=
            []).push(relationshipFieldMapping.path);
        }
      );
      const fieldsToSkip = [
        ...fieldAttributesToSkip,
        ...Object.values(relationshipFieldsToSkip).flat()
      ];

      const result: ESIndexMapping[] = [];

      // Read index attributes.
      resp.data?.attributes
        ?.filter((key) => key.name !== "type")
        .map((key) => {
          const path = key.path;
          const prefix = "data.attributes";
          let attrPrefix;
          if (path && path.includes(prefix)) {
            attrPrefix = path.substring(prefix.length + 1);
          }

          const label = attrPrefix ? attrPrefix + "." + key.name : key.name;
          const options =
            overrideAttributeOptions[indexName]?.[path + "." + key.name];

          result.push({
            ...(options && {
              dynamicField: {
                type: "vocabulary",
                label,
                path: path + "." + key.name,
                options
              }
            }),
            label,
            value: key.path
              ? key.path + "." + key.name
              : key.name === "id"
              ? "data." + key.name
              : key.name,
            hideField: fieldsToSkip.some((skipPath) =>
              path.startsWith(skipPath)
            ),
            type: key.type,
            subType: key?.subtype ? key.subtype : undefined,
            path: key.path,

            // Additional options for the field:
            distinctTerm: key.distinct_term_agg,
            keywordMultiFieldSupport: key?.fields?.includes("keyword") ?? false,
            keywordNumericSupport:
              key?.fields?.includes("keyword_numeric") ?? false,
            optimizedPrefix: key?.fields?.includes("prefix") ?? false,
            containsSupport: key?.fields?.includes("infix") ?? false,
            endsWithSupport: key?.fields?.includes("prefix_reverse") ?? false
          });
        });

      // Read relationship attributes.
      resp.data?.relationships?.map((relationship) => {
        relationship?.attributes?.map((relationshipAttribute) => {
          // Check if the relationship attribute is overridden.
          const overrideConfig =
            overrideRelationshipConfig?.[relationship.referencedBy]?.[
              relationshipAttribute.path + "." + relationshipAttribute.name
            ];

          // This is the user-friendly label to display on the search dropdown.
          const attributeLabel =
            overrideConfig?.label ??
            (relationshipAttribute.path?.includes(".")
              ? relationshipAttribute.path.substring(
                  relationshipAttribute.path.indexOf(".") + 1
                ) +
                "." +
                relationshipAttribute.name
              : relationshipAttribute.name);

          const fullPath =
            relationship.path +
            "." +
            relationshipAttribute.path +
            "." +
            relationshipAttribute.name;

          const relationshipFields: string[] =
            overrideConfig?.fields ?? relationshipAttribute?.fields ?? [];

          result.push({
            label: attributeLabel,
            value: relationship.referencedBy + "." + attributeLabel,
            // Relationships searched in their own index only skip the dynamic fields of their own
            // relationship, other relationships skip by path.
            hideField: (dynamicFieldMapping?.relationshipLookups?.[
              relationship.referencedBy
            ]
              ? [
                  ...fieldAttributesToSkip,
                  ...(relationshipFieldsToSkip[relationship.referencedBy] ?? [])
                ]
              : fieldsToSkip
            ).some((skipPath) => fullPath.startsWith(skipPath)),
            ...(dynamicFieldMapping?.relationshipLookups?.[
              relationship.referencedBy
            ] && {
              lookup:
                dynamicFieldMapping.relationshipLookups[
                  relationship.referencedBy
                ]
            }),
            type: relationshipAttribute.type,
            subType: relationshipAttribute?.subtype
              ? relationshipAttribute.subtype
              : undefined,
            path: relationshipAttribute.path,
            parentName: relationship.referencedBy,
            parentType: relationship.value,
            parentPath: relationship.path,

            // Additional options for the field:
            distinctTerm:
              overrideConfig?.distinctTerm ??
              relationshipAttribute.distinct_term_agg,
            keywordMultiFieldSupport:
              relationshipFields?.includes("keyword") ?? false,
            keywordNumericSupport:
              relationshipFields?.includes("keyword_numeric") ?? false,
            optimizedPrefix: relationshipFields?.includes("prefix") ?? false,
            containsSupport: relationshipFields?.includes("infix") ?? false,
            endsWithSupport:
              relationshipFields?.includes("prefix_reverse") ?? false,
            isReverseRelationship:
              overrideConfig?.isReverseRelationship ?? false,

            // Check if it's a vocabulary endpoint.
            dynamicField: overrideConfig?.vocabularyEndpoint
              ? {
                  apiEndpoint: overrideConfig.vocabularyEndpoint,
                  label: attributeLabel,
                  path: fullPath,
                  type: "vocabulary"
                }
              : undefined
          });
        });
      });

      // Inject dynamic field mapping config into these.
      if (dynamicFieldMapping) {
        dynamicFieldMapping.fields.forEach((fieldMapping) => {
          if (fieldMapping.type !== "unsupported") {
            result.push({
              dynamicField: fieldMapping,
              value: fieldMapping.path,
              distinctTerm: false,
              label: fieldMapping.label,
              path: fieldMapping.path,
              type: fieldMapping.type,
              keywordMultiFieldSupport: false,
              keywordNumericSupport: false,
              optimizedPrefix: false,
              containsSupport: false,
              endsWithSupport: false,
              hideField: false
            });
          }
        });
        dynamicFieldMapping.relationshipFields.forEach(
          (relationshipFieldMapping) => {
            // Skip "relationshipAutocomplete" here since it's handled separately below.
            if (
              relationshipFieldMapping.type !== "unsupported" &&
              relationshipFieldMapping.type !== "relationshipAutocomplete"
            ) {
              result.push({
                dynamicField: relationshipFieldMapping,
                parentName: relationshipFieldMapping.referencedBy,
                parentPath: "included",
                parentType: relationshipFieldMapping.referencedType,
                value:
                  relationshipFieldMapping.path +
                  "_" +
                  relationshipFieldMapping.referencedBy,
                distinctTerm: false,
                label: relationshipFieldMapping.label,
                path: relationshipFieldMapping.path,
                type: relationshipFieldMapping.type,
                keywordMultiFieldSupport: false,
                keywordNumericSupport: false,
                optimizedPrefix: false,
                containsSupport: false,
                endsWithSupport: false,
                hideField: false,
                isReverseRelationship: false
              });
            }
          }
        );
      }

      // Add relationship presence to the query builder list.
      if (enableRelationshipPresence === true) {
        result.push({
          dynamicField: {
            apiEndpoint: RELATIONSHIP_PRESENCE_FIELDNAME,
            label: RELATIONSHIP_PRESENCE_FIELDNAME,
            path: RELATIONSHIP_PRESENCE_FIELDNAME,
            type: "relationshipPresence"
          },
          value: RELATIONSHIP_PRESENCE_FIELDNAME,
          distinctTerm: false,
          label: RELATIONSHIP_PRESENCE_FIELDNAME,
          path: RELATIONSHIP_PRESENCE_FIELDNAME,
          type: "relationshipPresence",
          keywordMultiFieldSupport: false,
          keywordNumericSupport: false,
          optimizedPrefix: false,
          containsSupport: false,
          endsWithSupport: false,
          hideField: false,
          isReverseRelationship: false
        });
      }

      // Add relationship autocomplete fields to the query builder list.
      // Each relationship autocomplete config gets its own field entry.
      const relationshipAutocompleteConfigs =
        dynamicFieldMapping?.relationshipFields?.filter(
          (field): field is RelationshipAutocompleteField =>
            field.type === "relationshipAutocomplete"
        ) ?? [];

      relationshipAutocompleteConfigs.forEach((config) => {
        result.push({
          value: `_relationshipAutocomplete_${config.label}`,
          label: config.label,
          type: "relationshipAutocomplete",
          keywordMultiFieldSupport: true,
          keywordNumericSupport: false,
          distinctTerm: false,
          optimizedPrefix: false,
          containsSupport: false,
          endsWithSupport: false,
          hideField: false,
          path: config.path,
          parentName: config.referencedBy,
          parentPath: "included",
          parentType: config.referencedType,
          relationshipAutocompleteConfig: config
        });
      });

      return result;
    } catch {
      return undefined;
    }
  }

  return { indexMap };
}
