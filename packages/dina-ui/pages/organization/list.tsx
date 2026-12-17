import {
  ColumnDefinition,
  CreateButton,
  ListPageLayout,
  dateCell,
  stringArrayCell
} from "common-ui";
import Link from "next/link";
import { Organization } from "../../types/agent-api";
import PageLayout from "packages/dina-ui/components/page/PageLayout";

const ORGANIZATION_FILTER_ATTRIBUTES = ["createdBy"];
const ORGANIZATION_TABLE_COLUMNS: ColumnDefinition<Organization>[] = [
  {
    cell: ({
      row: {
        original: { id, names }
      }
    }) => (
      <Link href={`/organization/view?id=${id}`}>
        {[...(names ?? [])]
          .sort((a, b) => {
            const order = ["EN", "FR", "DE"];
            const rank = (code: string) =>
              order.includes(code) ? order.indexOf(code) : order.length;
            return rank(a.languageCode) - rank(b.languageCode);
          })
          .map(({ languageCode, name }) => `${languageCode}: ${name}`)
          .join(" | ")}
      </Link>
    ),
    accessorKey: "name",
    enableSorting: false
  },
  stringArrayCell("aliases"),
  "createdBy",
  dateCell("createdOn")
];

export default function OrganizationListPage() {
  const buttonBarContent = (
    <div className="flex d-flex ms-auto">
      <CreateButton entityLink="/organization" />
    </div>
  );

  return (
    <PageLayout
      titleId="organizationListTitle"
      buttonBarContent={buttonBarContent}
    >
      <ListPageLayout
        filterAttributes={ORGANIZATION_FILTER_ATTRIBUTES}
        id="organization-list"
        queryTableProps={{
          columns: ORGANIZATION_TABLE_COLUMNS,
          path: "agent-api/organization"
        }}
      />
    </PageLayout>
  );
}
