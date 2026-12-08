import { useRouter } from "next/router";
import { useEffect } from "react";

/** This list is now a tab of the molecular analysis page, redirect existing links to it. */
export default function MolecularAnalysisWorkflowListPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/seqdb/molecular-analysis/list?tab=workflows");
  }, []);

  return null;
}
