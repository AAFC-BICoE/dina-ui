import { dateCell, FieldHeader, QueryPage } from "common-ui";
import _ from "lodash";
import Link from "next/link";
import { createContext, useContext } from "react";
import useVocabularyOptions from "../collection/useVocabularyOptions";
import { VocabularyOption } from "../collection/VocabularySelectField";
import {
  SEQDB_MOLECULAR_ANALYSIS_TYPE_ID,
  SEQDB_TABULAR_RESULT_VOCABULARY_ID
} from "../controlled-vocabulary/controlledVocabularyItemUtils";
import { GroupLabel } from "../group-select/GroupFieldView";
import {
  DynamicFieldsMappingConfig,
  TableColumn
} from "../../../common-ui/lib/list-page/types";
import { DinaMessage, useDinaIntl } from "../../intl/dina-ui-intl";

const RUN_TYPE = "molecular-analysis-run";
const ANALYSIS_TYPE = "generic-molecular-analysis";
const QUALITY_CONTROL_TYPE = "quality-control";

/** Included resources pointing to the run item, they are not part of its relationships. */
const REVERSE_RELATIONSHIP_TYPES = [
  ANALYSIS_TYPE,
  QUALITY_CONTROL_TYPE,
  "generic-molecular-analysis-item"
];

/** The columns of the tabular results are the items of a controlled vocabulary. */
const DYNAMIC_FIELD_MAPPING: DynamicFieldsMappingConfig = {
  fields: [],
  relationshipFields: [
    {
      type: "managedAttribute",
      label: "tabularResults",
      path: "included.attributes.tabularResults.records",
      referencedBy: "result",
      referencedType: "molecular-analysis-result",
      apiEndpoint: "seqdb-api/controlled-vocabulary-item",
      controlledVocabularyId: SEQDB_TABULAR_RESULT_VOCABULARY_ID,
      nestedRows: true
    }
  ]
};

interface VocabularyContextValue {
  analysisTypes: VocabularyOption[];
  qualityControlTypes: VocabularyOption[];
}

/**
 * Provides the vocabularies to the table cells. The columns are kept by the QueryPage, so the cells
 * cannot rely on values captured when the columns were created.
 */
const VocabularyContext = createContext<VocabularyContextValue>({
  analysisTypes: [],
  qualityControlTypes: []
});

/** Returns the included resources of a result, there can be none, one or many. */
function includedResources(original: any, key: string): any[] {
  return _.compact(_.castArray(original?.included?.[key]));
}

function UsageTypeCell({ usageType }: { usageType?: string }) {
  const { messages, formatMessage } = useDinaIntl();
  if (!usageType) {
    return null;
  }
  const messageKey = `molecularAnalysisRunItemUsageType_${usageType}`;
  return (
    <>
      {messages[messageKey]
        ? formatMessage(messageKey as any)
        : _.startCase(usageType)}
    </>
  );
}

function VocabularyCell({
  values,
  vocabulary
}: {
  values: string[];
  vocabulary: keyof VocabularyContextValue;
}) {
  const options = useContext(VocabularyContext)[vocabulary];
  return (
    <>
      {values
        .map(
          (value) =>
            options.find((option) => option.value === value)?.label ?? value
        )
        .join(", ")}
    </>
  );
}

export const MOLECULAR_ANALYSIS_RUN_ITEM_COLUMNS: TableColumn<any>[] = [
  {
    id: "name",
    header: () => <FieldHeader name="molecularAnalysisRunItemName" />,
    cell: ({ row: { original } }) => <>{original.data?.attributes?.name}</>,
    accessorKey: "data.attributes.name",
    isKeyword: true
  },
  {
    id: "run.name",
    header: () => <FieldHeader name="molecularAnalysisRunName" />,
    cell: ({ row: { original } }) => {
      const run = original.included?.run;
      return run ? (
        <Link href={`/seqdb/molecular-analysis-run/view?id=${run.id}`}>
          {run.attributes?.name || run.id}
        </Link>
      ) : null;
    },
    accessorKey: "included.attributes.name",
    relationshipType: RUN_TYPE,
    isKeyword: true
  },
  {
    id: "run.group",
    header: () => <DinaMessage id="field_group" />,
    cell: ({ row: { original } }) => {
      const group = original.included?.run?.attributes?.group;
      return group ? <GroupLabel groupName={group} /> : null;
    },
    accessorKey: "included.attributes.group",
    relationshipType: RUN_TYPE
  },
  {
    id: "usageType",
    header: () => <FieldHeader name="usageType" />,
    cell: ({ row: { original } }) => (
      <UsageTypeCell usageType={original.data?.attributes?.usageType} />
    ),
    accessorKey: "data.attributes.usageType"
  },
  {
    id: "generic-molecular-analysis.name",
    header: () => <FieldHeader name="molecularAnalysisName" />,
    cell: ({ row: { original } }) => (
      <div className="d-flex flex-column">
        {includedResources(original, ANALYSIS_TYPE).map((analysis) => (
          <Link
            key={analysis.id}
            href={`/seqdb/molecular-analysis-workflow/run?genericMolecularAnalysisId=${analysis.id}`}
          >
            {analysis.attributes?.name || analysis.id}
          </Link>
        ))}
      </div>
    ),
    accessorKey: "included.attributes.name",
    relationshipType: ANALYSIS_TYPE,
    isKeyword: true
  },
  {
    id: "generic-molecular-analysis.analysisType",
    header: () => <FieldHeader name="analysisType" />,
    cell: ({ row: { original } }) => (
      <VocabularyCell
        vocabulary="analysisTypes"
        values={_.compact(
          includedResources(original, ANALYSIS_TYPE).map(
            (analysis) => analysis.attributes?.analysisType
          )
        )}
      />
    ),
    accessorKey: "included.attributes.analysisType",
    relationshipType: ANALYSIS_TYPE,
    isKeyword: true
  },
  {
    id: "quality-control.name",
    header: () => <FieldHeader name="qualityControlName" />,
    cell: ({ row: { original } }) => (
      <>
        {includedResources(original, QUALITY_CONTROL_TYPE)
          .map((qualityControl) => qualityControl.attributes?.name)
          .join(", ")}
      </>
    ),
    accessorKey: "included.attributes.name",
    relationshipType: QUALITY_CONTROL_TYPE,
    isKeyword: true
  },
  {
    id: "quality-control.qcType",
    header: () => <FieldHeader name="qualityControlType" />,
    cell: ({ row: { original } }) => (
      <VocabularyCell
        vocabulary="qualityControlTypes"
        values={_.compact(
          includedResources(original, QUALITY_CONTROL_TYPE).map(
            (qualityControl) => qualityControl.attributes?.qcType
          )
        )}
      />
    ),
    accessorKey: "included.attributes.qcType",
    relationshipType: QUALITY_CONTROL_TYPE
  },
  {
    id: "createdBy",
    header: () => <FieldHeader name="createdBy" />,
    cell: ({ row: { original } }) => (
      <>{original.data?.attributes?.createdBy}</>
    ),
    accessorKey: "data.attributes.createdBy",
    isKeyword: true
  },
  dateCell("createdOn", "data.attributes.createdOn")
];

/** Advanced search of the indexed molecular analysis run items and the records linked to them. */
export function MolecularAnalysisRunItemSearch() {
  const { vocabOptions: analysisTypes } = useVocabularyOptions({
    path: `seqdb-api/controlled-vocabulary-item?filter[controlledVocabulary.uuid][EQ]=${SEQDB_MOLECULAR_ANALYSIS_TYPE_ID}`
  });
  const { vocabOptions: qualityControlTypes } = useVocabularyOptions({
    path: "seqdb-api/vocabulary/qualityControlType"
  });

  return (
    <VocabularyContext.Provider value={{ analysisTypes, qualityControlTypes }}>
      <QueryPage
        enableRelationshipPresence={true}
        indexName="dina_molecular_analysis_run_item_index"
        uniqueName="molecular-analysis-run-item-list"
        columns={MOLECULAR_ANALYSIS_RUN_ITEM_COLUMNS}
        dynamicFieldMapping={DYNAMIC_FIELD_MAPPING}
        groupRelationshipType={RUN_TYPE}
        reverseRelationshipTypes={REVERSE_RELATIONSHIP_TYPES}
        defaultSort={[{ id: "createdOn", desc: true }]}
      />
    </VocabularyContext.Provider>
  );
}
