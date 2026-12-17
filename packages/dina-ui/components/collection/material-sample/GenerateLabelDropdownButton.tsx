import { DinaMessage } from "../../../intl/dina-ui-intl";
import Dropdown from "react-bootstrap/Dropdown";
import Button from "react-bootstrap/Button";
import React, { useState } from "react";
import Select from "react-select";
import { downloadBlobFile, useApiClient, Z_INDEX } from "common-ui";
import { FaTag } from "react-icons/fa6";
import { createReportRequestPayload } from "./reportRequestPayload";
import {
  ReportTemplateOption,
  useReportTemplateOptions
} from "./useReportTemplateOptions";

export type CustomMenuProps = {
  children?: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  labelledBy?: string;
};

interface GenerateLabelDropdownButtonProps {
  resource: any;
}

export function GenerateLabelDropdownButton({
  resource
}: GenerateLabelDropdownButtonProps) {
  const [generatingReport, setGeneratingReport] = useState<boolean>(false);
  const {
    groupNames,
    reportTemplate,
    setReportTemplate,
    reportTemplateOptions
  } = useReportTemplateOptions();
  const { apiClient } = useApiClient();

  /**
   * Asynchronous POST request to retrieve PDF
   */
  async function generateLabel() {
    if (!reportTemplate) {
      return;
    }
    setGeneratingReport(true);

    const postPayload = createReportRequestPayload({
      group: groupNames?.[0],
      reportTemplateUUID: reportTemplate.value,
      resources: [resource],
      includesBarcode: reportTemplate.includesBarcode
    });

    try {
      const reportTemplatePostResponse = await apiClient.axios.post(
        "dina-export-api/report-request",
        postPayload,
        {
          headers: {
            "Content-Type": "application/vnd.api+json"
          }
        }
      );
      const reportRequestGetResponse = await apiClient.axios.get(
        `dina-export-api/file/${reportTemplatePostResponse?.data?.data?.id}`,
        { responseType: "blob" }
      );

      // Generate the file name and file extension.
      const filePath = reportRequestGetResponse?.config?.url;
      const fileName = !filePath
        ? "report"
        : filePath.substring(filePath.lastIndexOf("/") + 1);
      const fullName = `${
        resource.materialSampleName
          ? resource.materialSampleName
          : resource.name
          ? resource.name
          : fileName
      }_${reportTemplate.label}`;

      // Download file
      downloadBlobFile(reportRequestGetResponse?.data, fullName);

      setGeneratingReport(false);
    } catch (error) {
      setGeneratingReport(false);
      return error;
    }
  }

  const CustomMenu = React.forwardRef(
    (props: CustomMenuProps, ref: React.Ref<HTMLDivElement>) => {
      return (
        <div
          ref={ref}
          style={{
            ...props.style,
            width: "400px",
            padding: "20px"
          }}
          className={props.className}
          aria-labelledby={props.labelledBy}
        >
          <strong>
            <DinaMessage id="selectTemplate" />
          </strong>
          <Select<ReportTemplateOption>
            styles={{ menu: (base) => ({ ...base, zIndex: Z_INDEX.dropdown }) }}
            className="mt-2"
            name="template"
            options={reportTemplateOptions}
            onChange={(selection) => selection && setReportTemplate(selection)}
            autoFocus={true}
            isClearable={true}
            value={reportTemplate}
          />
          <Button
            onClick={generateLabel}
            className="mt-3"
            disabled={reportTemplate === undefined || generatingReport}
          >
            {generatingReport ? (
              <DinaMessage id="generatingReport" />
            ) : (
              <DinaMessage id="generateLabel" />
            )}
          </Button>
        </div>
      );
    }
  );

  return (
    <Dropdown aria-label="Generate Label Dropdown">
      <Dropdown.Toggle aria-label="Generate Label Toggle">
        <FaTag className="me-2" />
        <DinaMessage id="generateLabel" />
      </Dropdown.Toggle>
      <Dropdown.Menu
        as={CustomMenu}
        aria-label="Generate Label Dropdown Menu"
      />
    </Dropdown>
  );
}
