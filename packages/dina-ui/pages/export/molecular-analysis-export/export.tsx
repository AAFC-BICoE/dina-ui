import {
  BackButton,
  DinaForm,
  LoadingSpinner,
  MAX_OBJECT_EXPORT_TOTAL,
  SubmitButton,
  TextField
} from "common-ui";
import PageLayout from "../../../components/page/PageLayout";
import { DinaMessage } from "../../../intl/dina-ui-intl";
import { useRouter } from "next/router";
import Link from "next/link";
import { Alert, Card } from "react-bootstrap";
import useMolecularAnalysisExportAPI from "../../../components/export/useMolecularAnalysisExportAPI";
import React, { useRef } from "react";
import { FaCheckSquare, FaHistory, FaRegSquare } from "react-icons/fa";
import { ExportPopup } from "@dina-ui/components/export/ExportPopup";
import {
  MolecularAnalysisExportSelection,
  visibleItems
} from "../../../components/export/MolecularAnalysisExportSelection";

export default function ExportMolecularAnalysisPage() {
  const router = useRouter();

  // Determines where the back button should link to.
  const entityLink = String(router.query.entityLink);

  const submitButtonRef = useRef(null);

  // Hook responsible for performing all the network calls required for retriving the run and run items.
  const {
    selectedAttachmentCount,
    runSummaries,
    setRunSummaries,
    totalAttachments,
    loadQualityControls,
    setLoadQualityControls,
    networkLoading,
    exportLoading,
    dataExportError,
    performExport,
    exportRequestSubmitted,
    setExportRequestSubmitted
  } = useMolecularAnalysisExportAPI();

  // Every file that is shown, quality controls only when they are included.
  const availableAttachments = runSummaries.reduce(
    (count, runSummary) =>
      count +
      (runSummary.attachments?.length ?? 0) +
      visibleItems(runSummary, loadQualityControls).reduce(
        (itemCount, item) => itemCount + (item.attachments?.length ?? 0),
        0
      ),
    0
  );

  // Checks or clears every file that is shown.
  function setAllFiles(checked: boolean) {
    runSummaries.forEach((runSummary) => {
      [
        ...(runSummary.attachments ?? []),
        ...visibleItems(runSummary, loadQualityControls).flatMap(
          (item) => item.attachments ?? []
        )
      ].forEach((file) => {
        file.enabled = checked;
      });
    });
    setRunSummaries([...runSummaries]);
  }

  const disableObjectExportButton =
    exportLoading ||
    networkLoading ||
    totalAttachments === 0 ||
    totalAttachments > MAX_OBJECT_EXPORT_TOTAL;

  return (
    <PageLayout
      titleId="molecularAnalysisExport"
      buttonBarContent={
        <>
          <div className="col-md-6 col-sm-12 mt-2">
            <BackButton
              className="me-auto"
              entityLink={entityLink}
              byPassView={true}
            />
          </div>
          <div className="col-md-6 col-sm-12 d-flex">
            <Link
              href={`/export/data-export/list?entityLink=${entityLink}`}
              className="btn btn-primary ms-auto"
            >
              <FaHistory className="me-2" />
              <DinaMessage id="viewExportHistoryButton" />
            </Link>
          </div>
        </>
      }
    >
      <DinaForm initialValues={{}}>
        {dataExportError}

        {/* If the total attachments exceeds the max, show an error alert. */}
        {totalAttachments > MAX_OBJECT_EXPORT_TOTAL && (
          <Alert variant="danger" className="mb-2">
            <DinaMessage
              id="molecularAnalysisExportMaxObjectError"
              values={{ limit: MAX_OBJECT_EXPORT_TOTAL }}
            />
          </Alert>
        )}

        {selectedAttachmentCount > 0 && (
          <Alert variant="info" className="mb-2">
            <DinaMessage
              id="molecularAnalysisExportSelectedBanner"
              values={{ count: selectedAttachmentCount }}
            />
          </Alert>
        )}

        <div className="col-md-12">
          <h4 className="mt-3">
            <DinaMessage id="runItemSelection" />
          </h4>
          <Card>
            <Card.Body>
              <div className="row">
                {networkLoading ? (
                  <LoadingSpinner loading={true} additionalClassNames="ms-3" />
                ) : (
                  <>
                    {runSummaries.length === 0 && (
                      <Alert variant="info" className="mb-0">
                        <DinaMessage id="molecularAnalysisExportNoRuns" />
                      </Alert>
                    )}
                    <MolecularAnalysisExportSelection
                      runSummaries={runSummaries}
                      setRunSummaries={setRunSummaries}
                      loadQualityControls={loadQualityControls}
                      disabled={exportLoading}
                      openSelected={selectedAttachmentCount > 0}
                    />
                    <p className="mt-4 mb-0">
                      <strong>
                        <DinaMessage id="totalAttachments" />
                      </strong>
                      {" " + totalAttachments}{" "}
                      <DinaMessage
                        id="totalAttachmentsAvailable"
                        values={{ available: availableAttachments }}
                      />
                    </p>
                  </>
                )}
              </div>
            </Card.Body>
            <Card.Footer className="d-flex">
              <div className="me-auto">
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setAllFiles(true);
                  }}
                  disabled={exportLoading}
                >
                  <FaCheckSquare className="me-2" />
                  <DinaMessage id="selectAll" />
                </button>
                <button
                  className="btn btn-primary ms-2"
                  onClick={() => {
                    setAllFiles(false);
                  }}
                  disabled={exportLoading}
                >
                  <FaRegSquare className="me-2" />
                  <DinaMessage id="deselectAll" />
                </button>
              </div>
            </Card.Footer>
          </Card>
        </div>

        <div className="col-md-12">
          <h4 className="mt-3">
            <DinaMessage id="settingLabel" />
          </h4>
          <Card>
            <Card.Body>
              <div className="row">
                <div className="col-md-4">
                  <TextField
                    name={"name"}
                    customName="exportName"
                    disabled={exportLoading}
                  />
                </div>
                <div className="col-md-4">
                  <div>
                    <strong>
                      <DinaMessage id="field_includeQualityControls" />
                    </strong>
                  </div>
                  <input
                    type="checkbox"
                    name="includeQualityControls"
                    data-testid="includeQualityControls"
                    style={{
                      height: "30px",
                      width: "30px",
                      marginTop: "8px"
                    }}
                    disabled={exportLoading}
                    checked={loadQualityControls}
                    onChange={() => setLoadQualityControls((prev) => !prev)}
                  />
                </div>
              </div>
            </Card.Body>
            <Card.Footer className="d-flex">
              <div className="me-auto" ref={submitButtonRef}>
                <SubmitButton
                  buttonProps={(formik) => ({
                    style: { width: "8rem" },
                    disabled:
                      disableObjectExportButton || exportRequestSubmitted,
                    onClick: () => {
                      performExport(formik);
                    }
                  })}
                >
                  {exportLoading ? (
                    <LoadingSpinner
                      loading={true}
                      additionalClassNames="spinner-border-sm"
                    />
                  ) : (
                    <DinaMessage id="exportButtonText" />
                  )}
                </SubmitButton>
                <ExportPopup
                  target={submitButtonRef.current}
                  show={exportRequestSubmitted}
                  onClose={() => setExportRequestSubmitted(false)}
                />
              </div>
            </Card.Footer>
          </Card>
        </div>
        <div className="mt-3">{dataExportError}</div>
      </DinaForm>
    </PageLayout>
  );
}
