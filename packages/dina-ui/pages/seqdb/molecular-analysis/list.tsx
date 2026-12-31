import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-tabs";
import { MolecularAnalysisRunItemSearch } from "../../../components/molecular-analysis/MolecularAnalysisRunItemSearch";
import { MolecularAnalysisWorkflowList } from "../../../components/molecular-analysis/MolecularAnalysisWorkflowList";
import PageLayout from "../../../components/page/PageLayout";
import { DinaMessage } from "../../../intl/dina-ui-intl";
import { SeqdbMessage } from "../../../intl/seqdb-intl";
import { useAccount } from "common-ui";

/** The tabs of the page, in order. The value is used in the "tab" URL parameter. */
const TABS = ["workflows", "search"];

/** Roles allowed to start and delete workflows. */
const EDITOR_ROLES = ["user", "super-user"];

export default function MolecularAnalysisListPage() {
  const { isAdmin, rolesPerGroup } = useAccount();
  const canEdit =
    !!isAdmin ||
    Object.values(rolesPerGroup ?? {}).some((roles) =>
      roles?.some((role) => EDITOR_ROLES.includes(role))
    );

  const router = useRouter();
  const { tab, queryTree } = router.query;

  // A link to a search only contains the query, keep the search tab opened if the query is reset.
  useEffect(() => {
    if (queryTree && !tab) {
      router.replace(
        {
          pathname: router.pathname,
          query: { ...router.query, tab: "search" }
        },
        undefined,
        { shallow: true }
      );
    }
  }, [queryTree, tab]);

  const currentTab = tab ?? (queryTree ? "search" : TABS[0]);
  const selectedIndex = Math.max(TABS.indexOf(String(currentTab)), 0);

  function onSelectTab(index: number) {
    router.push(
      { pathname: router.pathname, query: { tab: TABS[index] } },
      undefined,
      { shallow: true }
    );
  }

  return (
    <PageLayout
      titleId="molecularAnalysis"
      buttonBarContent={
        <div className="flex d-flex">
          {canEdit && (
            <Link
              href="/seqdb/molecular-analysis-workflow/run"
              className="btn btn-primary ms-auto"
            >
              <SeqdbMessage id="startNewWorkflow" />
            </Link>
          )}
        </div>
      }
    >
      <Tabs selectedIndex={selectedIndex} onSelect={onSelectTab}>
        <TabList>
          <Tab>
            <SeqdbMessage id="molecularAnalysisWorkflowsTab" />
          </Tab>
          <Tab>
            <DinaMessage id="search" />
          </Tab>
        </TabList>
        <TabPanel>
          <MolecularAnalysisWorkflowList canDelete={canEdit} />
        </TabPanel>
        <TabPanel>
          <MolecularAnalysisRunItemSearch />
        </TabPanel>
      </Tabs>
    </PageLayout>
  );
}
