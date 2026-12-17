import { checkboxProps } from "common-ui";
import { useRef, useState } from "react";
import { FaChevronRight } from "react-icons/fa";
import { DinaMessage, useDinaIntl } from "../../intl/dina-ui-intl";
import { ExportFile } from "./useMolecularAnalysisExportAPI";

export interface MolecularAnalysisExportSelectionProps {
  runSummaries: any[];
  setRunSummaries: (runSummaries: any[]) => void;
  loadQualityControls: boolean;
  disabled?: boolean;
  /** Open the run items that have a pre-selected file, otherwise only the run starts open. */
  openSelected?: boolean;
}

/** Every run item or control shown, quality controls only when they are included. */
export function visibleItems(runSummary: any, loadQualityControls: boolean) {
  return (runSummary.attributes?.items ?? []).filter(
    (item) => !item.isQualityControl || loadQualityControls
  );
}

function summarize(files: ExportFile[]) {
  const selected = files.filter((file) => file.enabled).length;
  return {
    selected,
    total: files.length,
    all: files.length > 0 && selected === files.length,
    some: selected > 0 && selected < files.length
  };
}

/**
 * The run is the parent row, its run items and controls are indented beneath it. Every file can
 * be checked on its own, and the checkbox on a row selects or clears all of the files under it.
 */
export function MolecularAnalysisExportSelection({
  runSummaries,
  setRunSummaries,
  loadQualityControls,
  disabled,
  openSelected
}: MolecularAnalysisExportSelectionProps) {
  const { formatMessage } = useDinaIntl();

  // Rows the user opened or closed, rows not in here use their default.
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});

  const refresh = () => setRunSummaries([...runSummaries]);

  // The default is fixed the first time a row is shown, so unticking its last file doesn't close it.
  const firstDefaults = useRef<Record<string, boolean>>({});
  const isOpen = (key: string, defaultOpen: boolean) => {
    if (!(key in firstDefaults.current)) {
      firstDefaults.current[key] = defaultOpen;
    }
    return openRows[key] ?? firstDefaults.current[key];
  };

  function renderGroupRow({
    rowKey,
    defaultOpen,
    files,
    name,
    kind,
    testId,
    expandable,
    onCheck
  }: {
    rowKey: string;
    defaultOpen: boolean;
    files: ExportFile[];
    name: React.ReactNode;
    kind: string;
    testId: string;
    expandable: boolean;
    onCheck: (checked: boolean) => void;
  }) {
    const { selected, total, all, some } = summarize(files);
    const open = expandable && isOpen(rowKey, defaultOpen);
    return (
      <div className="d-flex align-items-center mt-2">
        <button
          type="button"
          className="btn btn-link p-0 me-2"
          aria-expanded={open}
          aria-label={formatMessage("molecularAnalysisExportShowFiles")}
          disabled={!expandable}
          onClick={() => setOpenRows({ ...openRows, [rowKey]: !open })}
        >
          <FaChevronRight
            style={{ transform: open ? "rotate(90deg)" : undefined }}
          />
        </button>
        <input
          type="checkbox"
          name={testId}
          data-testid={testId}
          aria-label={formatMessage("molecularAnalysisExportSelectAllFiles")}
          checked={all}
          ref={(element) => {
            if (element) element.indeterminate = some;
          }}
          disabled={disabled || total === 0}
          style={checkboxProps.style}
          onChange={(e) => onCheck(e.target.checked)}
        />
        <strong className="ms-2">{name}</strong>
        <span className="badge bg-light text-dark border ms-2">{kind}</span>
        <span className="badge bg-secondary ms-2">
          {total === 0 ? (
            <DinaMessage
              id="numberOfAttachments"
              values={{ totalAttachments: 0 }}
            />
          ) : (
            <DinaMessage
              id="molecularAnalysisExportSelectedCount"
              values={{ selected, total }}
            />
          )}
        </span>
      </div>
    );
  }

  function renderFileRows(files: ExportFile[]) {
    return (
      <div className="ms-4 ps-3 border-start">
        {files.map((file) => (
          <label key={file.id} className="d-flex align-items-center py-1">
            <input
              type="checkbox"
              data-testid={`exportFile[${file.id}]`}
              aria-label={formatMessage("selectAttachment", {
                filename: file.name
              })}
              checked={file.enabled}
              disabled={disabled}
              style={checkboxProps.style}
              onChange={(e) => {
                file.enabled = e.target.checked;
                refresh();
              }}
            />
            <span className="ms-2">{file.name}</span>
          </label>
        ))}
      </div>
    );
  }

  const setAll = (files: ExportFile[], checked: boolean) => {
    files.forEach((file) => (file.enabled = checked));
    refresh();
  };

  return (
    <>
      {runSummaries.map((runSummary, runIndex) => {
        const items = visibleItems(runSummary, loadQualityControls);
        const runFiles: ExportFile[] = runSummary.attachments ?? [];
        const everyFile = [
          ...runFiles,
          ...items.flatMap((item) => item.attachments ?? [])
        ];
        const runKey = `run-${runSummary.id}`;

        return (
          <div key={runSummary.id ?? runIndex} className="mb-2">
            {renderGroupRow({
              rowKey: runKey,
              defaultOpen: true,
              files: everyFile,
              name: runSummary.attributes?.name,
              kind: formatMessage("molecularAnalysisExportKind_run"),
              testId: `runSelected[${runIndex}]`,
              expandable: true,
              onCheck: (checked) => setAll(everyFile, checked)
            })}
            {isOpen(runKey, true) && (
              <>
                {runFiles.length > 0 && (
                  <div className="ms-4 ps-3 border-start mt-1">
                    <small className="text-muted text-uppercase">
                      <DinaMessage id="molecularAnalysisExportRunAttachments" />
                    </small>
                    {renderFileRows(runFiles)}
                  </div>
                )}
                <div className="ms-4 ps-3 border-start">
                  {items.map((item, itemIndex) => {
                    const files: ExportFile[] = item.attachments ?? [];
                    const itemKey = `item-${runSummary.id}-${itemIndex}`;
                    return (
                      <div key={itemKey}>
                        {renderGroupRow({
                          rowKey: itemKey,
                          defaultOpen:
                            !!openSelected &&
                            files.some((file) => file.enabled),
                          files,
                          name: item?.genericMolecularAnalysisItemSummary
                            ?.name ?? (
                            <i style={{ color: "gray" }}>Empty Name</i>
                          ),
                          kind: formatMessage(
                            item.isQualityControl
                              ? "molecularAnalysisExportKind_control"
                              : "molecularAnalysisExportKind_runItem"
                          ),
                          testId: `runItemSelected[${itemIndex}]`,
                          expandable: files.length > 0,
                          onCheck: (checked) => setAll(files, checked)
                        })}
                        {files.length > 0 &&
                          isOpen(
                            itemKey,
                            !!openSelected && files.some((file) => file.enabled)
                          ) &&
                          renderFileRows(files)}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        );
      })}
    </>
  );
}
