import { useState } from "react";
import { SimpleSearchFilterBuilder, useAccount, useQuery } from "common-ui";
import { ReportTemplate } from "../../../types/dina-export-api";

export interface ReportTemplateOption {
  label: string;
  value: string;
  includesBarcode?: boolean;
}

/**
 * Loads the report templates belonging to the user's groups (no other filtering) and
 * selects the first one by default.
 */
export function useReportTemplateOptions() {
  const [reportTemplate, setReportTemplate] = useState<
    ReportTemplateOption | undefined
  >();
  const [reportTemplateOptions, setReportTemplateOptions] = useState<
    ReportTemplateOption[]
  >([]);
  const { groupNames } = useAccount();
  const reportTemplateQuery = useQuery<ReportTemplate[]>(
    {
      path: "dina-export-api/report-template",
      filter: SimpleSearchFilterBuilder.create<ReportTemplate>()
        .whereIn("group", groupNames)
        .build()
    },
    {
      onSuccess: ({ data }) => {
        const generatedOptions = data.map((template) => ({
          label: template?.name ?? "",
          value: template?.id ?? "",
          includesBarcode: template.includesBarcode
        }));
        setReportTemplateOptions(generatedOptions);

        if (generatedOptions.length > 0) {
          setReportTemplate(generatedOptions[0]);
        }
      }
    }
  );

  return {
    groupNames,
    reportTemplate,
    setReportTemplate,
    reportTemplateOptions,
    reportTemplateQuery
  };
}
