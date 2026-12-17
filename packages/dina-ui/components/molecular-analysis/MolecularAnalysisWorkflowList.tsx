import {
  ColumnDefinition,
  dateCell,
  FieldHeader,
  FilterAttribute,
  ListPageLayout,
  LoadingSpinner,
  SimpleSearchFilterBuilder
} from "common-ui";
import Link from "next/link";
import { GenericMolecularAnalysis } from "../../types/seqdb-api/resources/GenericMolecularAnalysis";
import useVocabularyOptions from "../collection/useVocabularyOptions";
import { SEQDB_MOLECULAR_ANALYSIS_TYPE_ID } from "../controlled-vocabulary/controlledVocabularyItemUtils";
import { groupCell } from "../group-select/GroupFieldView";
import { GroupSelectField } from "../group-select/GroupSelectField";
import { useDeleteMolecularAnalysisWorkflows } from "./MolecularAnalysisUtils";

const FILTER_ATTRIBUTES: FilterAttribute[] = [
  "name",
  {
    name: "createdOn",
    type: "DATE"
  },
  "createdBy"
];

export interface MolecularAnalysisWorkflowListProps {
  /** Shows the row checkboxes and the delete selected button. */
  canDelete?: boolean;
}

/** Lists the molecular analysis workflows, including the ones without a run yet. */
export function MolecularAnalysisWorkflowList({
  canDelete = true
}: MolecularAnalysisWorkflowListProps) {
  const { vocabOptions, loading } = useVocabularyOptions({
    path: `seqdb-api/controlled-vocabulary-item?filter[controlledVocabulary.uuid][EQ]=${SEQDB_MOLECULAR_ANALYSIS_TYPE_ID}`
  });

  const { handleDeleteMolecularAnalysisWorkflows, reloadResource } =
    useDeleteMolecularAnalysisWorkflows();

  const TABLE_COLUMNS: ColumnDefinition<GenericMolecularAnalysis>[] = [
    {
      cell: ({
        row: {
          original: { id, name }
        }
      }) => (
        <Link
          href={`/seqdb/molecular-analysis-workflow/run?genericMolecularAnalysisId=${id}`}
        >
          {name || id}
        </Link>
      ),
      accessorKey: "name",
      header: () => <FieldHeader name="molecularAnalysisName" />
    },
    {
      cell: ({
        row: {
          original: { analysisType }
        }
      }) => (
        <>
          {loading ? (
            <LoadingSpinner loading={true} />
          ) : (
            <>
              {vocabOptions.find((option) => option.value === analysisType)
                ?.label ?? analysisType}
            </>
          )}
        </>
      ),
      accessorKey: "analysisType",
      header: () => <FieldHeader name="analysisType" />
    },
    groupCell("group"),
    {
      id: "createdBy",
      header: () => <FieldHeader name="createdBy" />,
      accessorKey: "data.attributes.createdBy",
      isKeyword: true
    },
    dateCell("createdOn")
  ];

  return (
    <ListPageLayout
      bulkDeleteButtonProps={
        canDelete
          ? {
              apiBaseUrl: "/seqdb-api",
              typeName: "generic-molecular-analysis",
              beforeDelete: handleDeleteMolecularAnalysisWorkflows
            }
          : undefined
      }
      additionalFilters={(filterForm) =>
        SimpleSearchFilterBuilder.create<GenericMolecularAnalysis>()
          .whereProvided("group", "EQ", filterForm.group)
          .build()
      }
      filterAttributes={FILTER_ATTRIBUTES}
      id="molecular-analysis-workflow-list"
      queryTableProps={{
        columns: TABLE_COLUMNS,
        path: "seqdb-api/generic-molecular-analysis",
        deps: [reloadResource]
      }}
      filterFormchildren={({ submitForm }) => (
        <div className="mb-3">
          <div style={{ width: "300px" }}>
            <GroupSelectField
              onChange={() => setImmediate(submitForm)}
              name="group"
              showAnyOption={true}
            />
          </div>
        </div>
      )}
    />
  );
}
