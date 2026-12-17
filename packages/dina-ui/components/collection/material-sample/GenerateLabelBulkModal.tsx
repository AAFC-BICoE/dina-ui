import Button from "react-bootstrap/Button";
import Select from "react-select";
import { PersistedResource } from "kitsu";
import { useState } from "react";
import {
  downloadBlobFile,
  useApiClient,
  useBulkGet,
  useModal,
  Z_INDEX
} from "common-ui";
import { DinaMessage } from "../../../intl/dina-ui-intl";
import { MaterialSample } from "../../../types/collection-api";
import { createReportRequestPayload } from "./reportRequestPayload";
import {
  MATERIAL_SAMPLE_INCLUDES,
  withOrganismEditorValues
} from "./useMaterialSample";
import { useReportTemplateOptions } from "./useReportTemplateOptions";

interface GenerateLabelBulkModalProps {
  resourceIds: string[];
}

export function GenerateLabelBulkModal({
  resourceIds
}: GenerateLabelBulkModalProps) {
  const { closeModal } = useModal();
  const { apiClient } = useApiClient();
  const {
    groupNames,
    reportTemplate,
    setReportTemplate,
    reportTemplateOptions,
    reportTemplateQuery
  } = useReportTemplateOptions();
  const {
    dataWithNullForMissing: resourcesWithMissing,
    error: resourcesError,
    loading: resourcesLoading
  } = useBulkGet<MaterialSample>({
    ids: resourceIds,
    listPath: `collection-api/material-sample?include=${MATERIAL_SAMPLE_INCLUDES}`,
    disabled: resourceIds.length === 0
  });
  const [generatingReport, setGeneratingReport] = useState(false);
  const [generationError, setGenerationError] = useState(false);

  // Never generate a partial file: any selected sample that failed to load blocks generation.
  const hasMissingResources =
    !resourcesLoading &&
    (!resourcesWithMissing ||
      resourcesWithMissing.length !== resourceIds.length ||
      resourcesWithMissing.some((resource) => !resource));
  const resources = resourcesWithMissing?.filter(
    (resource): resource is PersistedResource<MaterialSample> => !!resource
  );
  const canGenerate =
    !!reportTemplate &&
    !!resources?.length &&
    resources.length === resourceIds.length &&
    !resourcesLoading &&
    !resourcesError &&
    !hasMissingResources &&
    !reportTemplateQuery.loading &&
    !reportTemplateQuery.error &&
    !generatingReport;

  async function generateLabels() {
    if (!reportTemplate || !resources || !canGenerate) {
      return;
    }

    setGeneratingReport(true);
    setGenerationError(false);
    try {
      const reportRequestResponse = await apiClient.axios.post(
        "dina-export-api/report-request",
        createReportRequestPayload({
          group: groupNames?.[0],
          reportTemplateUUID: reportTemplate.value,
          // Report templates iterate identifiers as a list, but the API returns a keyed map.
          resources: resources.map((resource) => {
            const { identifiers, ...sample } =
              withOrganismEditorValues(resource);
            return {
              ...sample,
              identifiers: Object.entries(identifiers ?? {}).map(
                ([type, value]) => ({ type, value })
              )
            };
          }),
          includesBarcode: reportTemplate.includesBarcode
        }),
        {
          headers: {
            "Content-Type": "application/vnd.api+json"
          }
        }
      );
      const fileResponse = await apiClient.axios.get(
        `dina-export-api/file/${reportRequestResponse?.data?.data?.id}`,
        { responseType: "blob" }
      );

      const filePath = fileResponse?.config?.url;
      const fileName = !filePath
        ? "report"
        : filePath.substring(filePath.lastIndexOf("/") + 1);
      const recordName =
        resources.length === 1
          ? resources[0].materialSampleName || fileName
          : `labels_${resources.length}`;

      downloadBlobFile(
        fileResponse?.data,
        `${recordName}_${reportTemplate.label}`
      );
      closeModal();
    } catch (error) {
      console.error("Error generating labels:", error);
      setGenerationError(true);
    } finally {
      setGeneratingReport(false);
    }
  }

  return (
    <div className="modal-content">
      <div className="modal-header">
        <h2 className="modal-title">
          <DinaMessage id="generateLabel" />
        </h2>
      </div>
      <div className="modal-body">
        <strong>
          <DinaMessage id="selectTemplate" />
        </strong>
        <Select
          styles={{ menu: (base) => ({ ...base, zIndex: Z_INDEX.dropdown }) }}
          className="mt-2"
          name="template"
          options={reportTemplateOptions}
          onChange={(selection) => selection && setReportTemplate(selection)}
          value={reportTemplate}
          isLoading={reportTemplateQuery.loading}
          isDisabled={
            reportTemplateQuery.loading || !!reportTemplateQuery.error
          }
        />
        {resourcesLoading && (
          <div className="mt-3" role="status">
            <span className="spinner-border spinner-border-sm" />
            <DinaMessage id="loading" />
          </div>
        )}
        {!resourcesLoading && (resourcesError || hasMissingResources) && (
          <div className="alert alert-danger mt-3" role="alert">
            <DinaMessage id="selectedSamplesForLabelError" />
          </div>
        )}
        {!reportTemplateQuery.loading &&
          !reportTemplateQuery.error &&
          !reportTemplateOptions.length && (
            <div className="alert alert-warning mt-3" role="alert">
              <DinaMessage id="noReportTemplatesAvailable" />
            </div>
          )}
        {(generationError || reportTemplateQuery.error) && (
          <div className="alert alert-danger mt-3" role="alert">
            <DinaMessage id="generateLabelError" />
          </div>
        )}
      </div>
      <div className="modal-footer">
        <Button variant="secondary" onClick={closeModal}>
          <DinaMessage id="close" />
        </Button>
        <Button
          onClick={generateLabels}
          disabled={!canGenerate}
          aria-disabled={!canGenerate}
        >
          {generatingReport ? (
            <DinaMessage id="generatingReport" />
          ) : (
            <DinaMessage id="generateLabel" />
          )}
        </Button>
      </div>
    </div>
  );
}
