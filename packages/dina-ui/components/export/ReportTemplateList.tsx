import {
  ColumnDefinition,
  dateCell,
  FieldHeader,
  FilterAttribute,
  ListPageLayout,
  SimpleSearchFilterBuilder
} from "common-ui";
import Link from "next/link";
import { ReportTemplate } from "../../types/dina-export-api";
import { groupCell } from "../group-select/GroupFieldView";
import { GroupSelectField } from "../group-select/GroupSelectField";

const FILTER_ATTRIBUTES: FilterAttribute[] = [
  "name",
  "reportType",
  {
    name: "createdOn",
    type: "DATE"
  },
  "createdBy"
];

const TABLE_COLUMNS: ColumnDefinition<ReportTemplate>[] = [
  {
    cell: ({
      row: {
        original: { id, name }
      }
    }) => (
      <Link href={`/export/report-template/view?id=${id}`}>{name || id}</Link>
    ),
    accessorKey: "name",
    header: () => <FieldHeader name="name" />
  },
  groupCell("group"),
  "reportType",
  "createdBy",
  dateCell("createdOn")
];

export function ReportTemplateList() {
  return (
    <ListPageLayout<ReportTemplate>
      additionalFilters={(filterForm) =>
        SimpleSearchFilterBuilder.create<ReportTemplate>()
          .whereProvided("group", "EQ", filterForm.group)
          .build()
      }
      filterAttributes={FILTER_ATTRIBUTES}
      id="report-template-list"
      queryTableProps={{
        columns: TABLE_COLUMNS,
        path: "dina-export-api/report-template",
        defaultSort: [{ id: "name", desc: false }]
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
