import { TAXONOMIC_RANK_VOCABULARY_PATH } from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";
import { Row } from "@tanstack/react-table";
import {
  ButtonBar,
  ColumnDefinition,
  CreateButton,
  dateCell,
  DeleteButton,
  FieldHeader,
  FilterAttribute,
  ListPageLayout,
  QueryPage,
  SimpleSearchFilterBuilder,
  stringArrayCell,
  useApiClient,
  useModal,
  ListViewTab,
  TaxonomyTreeTab,
  QueryPageTabConfig,
  TaxonomicChartsTab,
  MaterialSampleVisualizationTab,
  MaterialSampleMapTab
} from "common-ui";
import { PersistedResource } from "kitsu";
import Link from "next/link";
import {
  DynamicFieldsMappingConfig,
  ESIndexMapping,
  RelationshipAutocompleteField,
  TableColumn
} from "../../../../common-ui/lib/list-page/types";
import { useState, CSSProperties } from "react";
import { Footer, GroupSelectField, Head, Nav } from "../../../components";
import { DinaMessage, useDinaIntl } from "../../../intl/dina-ui-intl";
import {
  MaterialSample,
  MATERIAL_SAMPLE_CASCADE_DELETE
} from "../../../types/collection-api";
import { MdOutlineLibraryAdd } from "react-icons/md";
import { FaTag } from "react-icons/fa6";
import { GenerateLabelBulkModal } from "../../../components/collection/material-sample/GenerateLabelBulkModal";
export const MATERIAL_SAMPLE_NON_EXPORTABLE_COLUMNS: string[] = [
  "selectColumn",
  "assemblages.",
  "projects.",
  "organism."
];

/**
 * Columns only available when exporting. They are not in the index, the export api resolves them
 * (e.g. collectors are only indexed as UUIDs, their names are fetched from the agent api).
 */
export const MATERIAL_SAMPLE_EXPORT_ONLY_COLUMNS: ESIndexMapping[] = [
  {
    label: "collectors",
    value: "collectingEvent.collectors.displayName",
    path: "attributes",
    type: "text",
    parentName: "collectingEvent",
    parentType: "collecting-event",
    parentPath: "included",
    hideField: false,
    distinctTerm: false,
    keywordMultiFieldSupport: false,
    keywordNumericSupport: false,
    optimizedPrefix: false,
    containsSupport: false,
    endsWithSupport: false
  }
];

export interface SampleListLayoutProps {
  onSelect?: (sample: PersistedResource<MaterialSample>) => void;
  classNames?: string;
  btnMsg?: string;
  hideTopPagination?: boolean;
  hideGroupFilter?: boolean;
  showBulkActions?: boolean;
}

/**
 * This getColumnDefinition is used for the QueryTable, not the new elastic search stuff.
 *
 * The old version of the listing is still when searching for associated samples.
 */
export const getColumnDefinition: () => ColumnDefinition<MaterialSample>[] =
  () => {
    return [
      {
        cell: ({
          row: {
            original: { id, materialSampleName, dwcOtherCatalogNumbers }
          }
        }) => (
          <Link
            href={`/collection/material-sample/view?id=${id}`}
            passHref={true}
          >
            {materialSampleName || dwcOtherCatalogNumbers?.join?.(", ") || id}
          </Link>
        ),
        accessorKey: "materialSampleName"
      },
      {
        cell: ({
          row: {
            original: { collection }
          }
        }) =>
          collection?.id ? (
            <Link href={`/collection/collection/view?id=${collection?.id}`}>
              {collection?.name}
            </Link>
          ) : null,
        accessorKey: "collection.name",
        enableSorting: false
      },
      stringArrayCell("dwcOtherCatalogNumbers"),
      { accessorKey: "materialSampleType" },
      "createdBy",
      dateCell("createdOn")
    ];
  };

export function SampleListLayout({
  onSelect,
  classNames,
  btnMsg,
  hideTopPagination,
  hideGroupFilter,
  showBulkActions
}: SampleListLayoutProps) {
  const { formatMessage } = useDinaIntl();
  const MATERIAL_SAMPLE_FILTER_ATTRIBUTES: FilterAttribute[] = [
    "materialSampleName",
    "dwcOtherCatalogNumbers",
    "createdBy",
    "collection.name",
    "collection.code",
    "materialSampleType",
    {
      name: "createdOn",
      type: "DATE"
    }
  ];
  const [queryKey, setQueryKey] = useState("");

  // The old style columns, but add the action buttons at the end.
  const columns: ColumnDefinition<MaterialSample>[] = [
    ...getColumnDefinition(),
    ...(onSelect
      ? [
          {
            cell: ({ row: { original: sample } }) => (
              <div className="d-flex">
                <button
                  type="button"
                  className={classNames}
                  onClick={() => onSelect(sample)}
                >
                  {btnMsg}
                </button>
              </div>
            ),
            header: formatMessage("actions"),
            enableSorting: false
          }
        ]
      : [
          {
            cell: ({ row: { original: sample } }) => (
              <div className="d-flex">
                <Link
                  href={`/collection/material-sample/view?id=${sample.id}`}
                  className="btn btn-link"
                >
                  <DinaMessage id="view" />
                </Link>
                <Link
                  href={`/collection/material-sample/edit?id=${sample.id}`}
                  className="btn btn-link"
                >
                  <DinaMessage id="editButtonText" />
                </Link>
                <DeleteButton
                  replaceClassName="btn btn-link"
                  type="material-sample"
                  id={sample.id}
                  options={{ apiBaseUrl: "/collection-api" }}
                  cascadeDelete={MATERIAL_SAMPLE_CASCADE_DELETE}
                  onDeleted={() => setQueryKey(String(Math.random()))}
                />
              </div>
            ),
            header: "",
            enableSorting: false
          }
        ])
  ];
  return (
    <ListPageLayout
      additionalFilters={(filterForm) =>
        SimpleSearchFilterBuilder.create<MaterialSample>()
          .whereProvided("group", "EQ", filterForm.group)
          .build()
      }
      filterAttributes={MATERIAL_SAMPLE_FILTER_ATTRIBUTES}
      id="material-sample-list"
      queryTableProps={{
        columns,
        path: "collection-api/material-sample",
        include: "collection",
        hideTopPagination,
        deps: [queryKey]
      }}
      filterFormchildren={({ submitForm }) =>
        !hideGroupFilter ? (
          <div className="mb-3">
            <div style={{ width: "300px" }}>
              <GroupSelectField
                onChange={() => setImmediate(submitForm)}
                name="group"
                showAnyOption={true}
              />
            </div>
          </div>
        ) : (
          <></>
        )
      }
      bulkDeleteButtonProps={
        showBulkActions
          ? {
              typeName: "material-sample",
              apiBaseUrl: "/collection-api",
              cascadeDelete: MATERIAL_SAMPLE_CASCADE_DELETE
            }
          : undefined
      }
      bulkEditPath={
        showBulkActions ? "/collection/material-sample/bulk-edit" : undefined
      }
    />
  );
}

export const dynamicFieldMappingForMaterialSample: DynamicFieldsMappingConfig =
  {
    fields: [
      // Material Sample - Managed Attributes
      {
        type: "managedAttribute",
        label: "materialSampleManagedAttributes",
        component: "MATERIAL_SAMPLE",
        path: "data.attributes.managedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item"
      },

      // Material Sample - Field Extensions
      {
        type: "fieldExtension",
        label: "fieldExtensions",
        component: "MATERIAL_SAMPLE",
        path: "data.attributes.extensionValues",
        apiEndpoint: "collection-api/extension"
      },

      // Material Sample - Identifiers
      {
        type: "identifier",
        label: "otherIdentifiers",
        component: "MATERIAL_SAMPLE",
        path: "data.attributes.identifiers",
        apiEndpoint: `collection-api/controlled-vocabulary-item`
      },

      // Preparation - Managed Attributes
      {
        type: "managedAttribute",
        label: "preparationManagedAttributes",
        component: "PREPARATION",
        path: "data.attributes.preparationManagedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item"
      },

      // Organism Managed Attributes
      {
        type: "managedAttribute",
        label: "targetIdentifiableEntitySummary.managedAttributes",
        component: "ORGANISM",
        path: "data.attributes.targetIdentifiableEntitySummary.managedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item"
      },

      // Determination Managed Attributes
      {
        type: "managedAttribute",
        label:
          "targetIdentifiableEntitySummary.primaryDetermination.managedAttributes",
        component: "DETERMINATION",
        path: "data.attributes.targetIdentifiableEntitySummary.primaryDetermination.managedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item"
      },

      // Restrictions
      {
        type: "fieldExtension",
        label: "restrictions",
        component: "RESTRICTION",
        path: "data.attributes.restrictionFieldsExtension",
        apiEndpoint: "collection-api/extension"
      },

      // Classification
      {
        type: "classification",
        label:
          "targetIdentifiableEntitySummary.primaryDetermination.classification",
        component: "MATERIAL_SAMPLE",
        path: "data.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification",
        apiEndpoint: TAXONOMIC_RANK_VOCABULARY_PATH
      }
    ],
    relationshipFields: [
      // Assemblage
      {
        type: "managedAttribute",
        label: "managedAttributes",
        component: "ASSEMBLAGE",
        path: "included.attributes.managedAttributes",
        referencedBy: "assemblages",
        referencedType: "assemblage",
        apiEndpoint: "collection-api/controlled-vocabulary-item"
      },

      // Collecting Event Managed Attributes
      {
        type: "managedAttribute",
        label: "managedAttributes",
        component: "COLLECTING_EVENT",
        path: "included.attributes.managedAttributes",
        referencedBy: "collectingEvent",
        referencedType: "collecting-event",
        apiEndpoint: "collection-api/controlled-vocabulary-item"
      },

      // Collecting Event Field Extensions
      {
        type: "fieldExtension",
        label: "fieldExtensions",
        component: "COLLECTING_EVENT",
        path: "included.attributes.extensionValues",
        referencedBy: "collectingEvent",
        referencedType: "collecting-event",
        apiEndpoint: "collection-api/extension"
      },

      // Attachment
      {
        type: "managedAttribute",
        label: "managedAttributes",
        path: "included.attributes.managedAttributes",
        apiEndpoint: "objectstore-api/controlled-vocabulary-item",
        component: "ENTITY",
        referencedBy: "attachment",
        referencedType: "metadata"
      },

      // Parent Material Sample - Material Sample - Managed Attributes
      {
        type: "managedAttribute",
        label: "materialSampleManagedAttributes",
        path: "included.attributes.managedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item",
        component: "MATERIAL_SAMPLE",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Parent Material Sample - Preparation - Managed Attributes
      {
        type: "managedAttribute",
        label: "preparationManagedAttributes",
        path: "included.attributes.preparationManagedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item",
        component: "PREPARATION",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Organism Managed Attributes
      {
        type: "managedAttribute",
        label: "targetIdentifiableEntitySummary.managedAttributes",
        component: "ORGANISM",
        path: "included.attributes.targetIdentifiableEntitySummary.managedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Determination Managed Attributes
      {
        type: "managedAttribute",
        label:
          "targetIdentifiableEntitySummary.primaryDetermination.managedAttributes",
        component: "DETERMINATION",
        path: "included.attributes.targetIdentifiableEntitySummary.primaryDetermination.managedAttributes",
        apiEndpoint: "collection-api/controlled-vocabulary-item",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Parent Material Sample - Material Sample - Field Extensions
      {
        type: "fieldExtension",
        label: "fieldExtensions",
        component: "MATERIAL_SAMPLE",
        path: "included.attributes.extensionValues",
        apiEndpoint: "collection-api/extension",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Parent Material Sample - Material Sample - Restrictions
      {
        type: "fieldExtension",
        label: "restrictions",
        component: "RESTRICTION",
        path: "included.attributes.restrictionFieldsExtension",
        apiEndpoint: "collection-api/extension",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Parent Material Sample - Material Sample - Identifiers
      {
        type: "identifier",
        label: "otherIdentifiers",
        component: "MATERIAL_SAMPLE",
        path: "included.attributes.identifiers",
        apiEndpoint: `collection-api/controlled-vocabulary-item`,
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample"
      },

      // Parent Material Sample - Classification (hidden, not possible)
      {
        type: "unsupported",
        label:
          "targetIdentifiableEntitySummary.primaryDetermination.classification",
        component: "MATERIAL_SAMPLE",
        path: "included.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification",
        referencedBy: "parentMaterialSample",
        referencedType: "material-sample",
        apiEndpoint: TAXONOMIC_RANK_VOCABULARY_PATH
      },

      // Collecting Event - Collectors (Relationship Autocomplete)
      {
        type: "relationshipAutocomplete",
        label: "collectingEventCollectors",
        path: "included.relationships.collectors.data",
        referencedBy: "collectingEvent",
        referencedType: "collecting-event",
        apiEndpoint: "agent-api/person",
        optionLabel: "displayName",
        optionDescription: "email",
        elasticSearchRelationshipPath:
          "included.relationships.collectors.data.id"
      } as RelationshipAutocompleteField,

      // Collecting Event - Expeditions (Relationship Autocomplete)
      {
        type: "relationshipAutocomplete",
        label: "Expedition",
        path: "included.relationships.expedition.data",
        referencedBy: "collectingEvent",
        referencedType: "collecting-event",
        apiEndpoint: "collection-api/expedition",
        optionLabel: "name",
        optionDescription: "group",
        elasticSearchRelationshipPath:
          "included.relationships.expedition.data.id"
      } as RelationshipAutocompleteField
    ]
  };

export default function MaterialSampleListPage() {
  const { formatMessage } = useDinaIntl();
  const { bulkGet, bulkDeleteResources } = useApiClient();
  const { openModal } = useModal();

  const handleBeforeMaterialSampleDelete = async (resourceIds: string[]) => {
    // Fetch the resources with their relationships BEFORE deletion
    const materialSamples = await bulkGet<MaterialSample>(
      resourceIds.map(
        (id) => `/material-sample/${id}?include=storageUnitUsage`
      ),
      { apiBaseUrl: "/collection-api" }
    );

    return materialSamples;
  };

  const handleAfterMaterialSampleDelete = async (
    _resourceIds: string[],
    materialSamples: PersistedResource<MaterialSample>[]
  ) => {
    // Delete resources linked to the deleted material samples
    if (materialSamples && materialSamples.length > 0) {
      const storageUnitUsageIds = materialSamples
        .filter((materialSample) => !!materialSample?.storageUnitUsage?.id)
        .map((materialSample) => materialSample.storageUnitUsage!.id as string);

      if (storageUnitUsageIds.length > 0) {
        await bulkDeleteResources(storageUnitUsageIds, {
          apiBaseUrl: "/collection-api",
          resourceType: "storage-unit-usage"
        });
      }
    }
  };

  // Columns for the elastic search list page.
  const columns: TableColumn<any>[] = [
    // Material Sample Name
    {
      id: "materialSampleName",
      cell: ({
        row: {
          original: { id, data }
        }
      }) => (
        <Link
          href={`/collection/material-sample/view?id=${id}`}
          passHref={true}
        >
          {data?.attributes?.materialSampleName ||
            data?.attributes?.dwcOtherCatalogNumbers?.join?.(", ") ||
            id}
        </Link>
      ),
      header: () => <FieldHeader name="materialSampleName" />,
      accessorKey: "data.attributes.materialSampleName",
      isKeyword: true,
      isKeywordNumeric: true
    },

    // Collection Name (External Relationship)
    {
      id: "collection.name",
      cell: ({
        row: {
          original: { included }
        }
      }) =>
        included?.collection?.id ? (
          <Link
            href={`/collection/collection/view?id=${included?.collection?.id}`}
          >
            {included?.collection?.attributes?.name}
          </Link>
        ) : null,
      header: () => <FieldHeader name="collection.name" />,
      accessorKey: "included.attributes.name",
      relationshipType: "collection",
      isKeyword: true
    },

    // List of catalogue numbers
    stringArrayCell(
      "dwcOtherCatalogNumbers",
      "data.attributes.dwcOtherCatalogNumbers"
    ),

    // Material Sample Type
    {
      id: "materialSampleType",
      header: () => <FieldHeader name="materialSampleType" />,
      accessorKey: "data.attributes.materialSampleType",
      isKeyword: true
    },

    // Material Sample State
    {
      id: "materialSampleState",
      header: () => <FieldHeader name="materialSampleState" />,
      accessorKey: "data.attributes.materialSampleState",
      isKeyword: true
    },

    // Group
    {
      id: "group",
      header: () => <FieldHeader name="group" />,
      accessorKey: "data.attributes.group"
    },

    // Created By
    {
      id: "createdBy",
      header: () => <FieldHeader name="createdBy" />,
      accessorKey: "data.attributes.createdBy",
      isKeyword: true
    },

    // Created On
    dateCell("createdOn", "data.attributes.createdOn")
  ];

  const rowStyling = (row: Row<any>): CSSProperties | undefined => {
    if (row?.original?.data?.attributes?.materialSampleState) {
      return { opacity: 0.4 };
    }
    return undefined;
  };

  const MATERIAL_SAMPLE_TABS: QueryPageTabConfig<MaterialSample>[] = [
    {
      id: "list",
      labelKey: "listView",
      component: ListViewTab
    },
    {
      id: "taxonomy",
      labelKey: "taxonomy",
      showActionButtons: false,
      component: TaxonomicChartsTab
    },
    {
      id: "visualization",
      labelKey: "visualization",
      showActionButtons: false,
      component: MaterialSampleVisualizationTab
    },
    {
      id: "map",
      labelKey: "mapView",
      showActionButtons: false,
      component: MaterialSampleMapTab
    },
    {
      id: "taxonomyTree",
      labelKey: "taxonomyTreeView",
      showActionButtons: false,
      component: TaxonomyTreeTab
    }
  ];

  return (
    <div>
      <Head title={formatMessage("materialSampleListTitle")} />
      <Nav marginBottom={false} />
      <ButtonBar>
        <div className="col-md-12 d-flex gap-2">
          <div className="ms-auto" />
          <CreateButton entityLink="/collection/material-sample" />
          <Link
            href={`/collection/material-sample/bulk-create`}
            className="btn btn-primary"
          >
            <MdOutlineLibraryAdd className="me-2" />
            <DinaMessage id="bulkCreate" />
          </Link>
        </div>
      </ButtonBar>
      <main className="container-fluid">
        <h1 id="wb-cont">
          <DinaMessage id="materialSampleListTitle" />
        </h1>
        <QueryPage
          rowStyling={rowStyling}
          indexName={"dina_material_sample_index"}
          uniqueName="material-sample-list"
          reactTableProps={{
            enableSorting: true,
            enableMultiSort: true
          }}
          enableRelationshipPresence={true}
          dynamicFieldMapping={dynamicFieldMappingForMaterialSample}
          columns={columns}
          mandatoryDisplayedColumns={["selectColumn", "materialSampleName"]}
          nonExportableColumns={MATERIAL_SAMPLE_NON_EXPORTABLE_COLUMNS}
          bulkDeleteButtonProps={{
            typeName: "material-sample",
            apiBaseUrl: "/collection-api",
            cascadeDelete: MATERIAL_SAMPLE_CASCADE_DELETE
          }}
          bulkEditPath="/collection/material-sample/bulk-edit"
          dataExportProps={{
            dataExportPath: "/export/data-export/export",
            entityLink: "/collection/material-sample"
          }}
          selectedActions={[
            {
              label: (
                <>
                  <FaTag className="me-2" />
                  <DinaMessage id="generateLabelsForSelected" />
                </>
              ),
              onClick: (resourceIds) =>
                openModal(<GenerateLabelBulkModal resourceIds={resourceIds} />)
            }
          ]}
          molecularExportPath="/export/molecular-analysis-export/export"
          bulkSplitPath="/collection/material-sample/bulk-split"
          tabs={MATERIAL_SAMPLE_TABS}
          defaultTab="list"
        />
      </main>
      <Footer />
    </div>
  );
}
