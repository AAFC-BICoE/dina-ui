import _ from "lodash";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useSyncExternalStore
} from "react";
import { DinaMessage } from "../../intl/dina-ui-intl";
import { SeqdbMessage } from "../../intl/seqdb-intl";

/**
 * Holds the metadata IDs of the attachments selected for export. This is a store rather than React
 * state because state on the workflow page would reload every table on each tick.
 */
export function createAttachmentSelection() {
  let selectedIds: string[] = [];
  const listeners = new Set<() => void>();

  return {
    getSelectedIds: () => selectedIds,
    setSelectedIds(newIds: string[]) {
      selectedIds = newIds;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}

type AttachmentSelection = ReturnType<typeof createAttachmentSelection>;

/** Only the Results tab provides this, everywhere else the checkboxes below render nothing. */
export const AttachmentSelectionContext = createContext<
  AttachmentSelection | undefined
>(undefined);

const NO_SELECTED_IDS: string[] = [];
const subscribeToNothing = () => () => {};

/** The selected IDs, re-rendering the caller when they change. */
function useSelectedIds(selection?: AttachmentSelection) {
  const getSnapshot = () => selection?.getSelectedIds() ?? NO_SELECTED_IDS;
  return useSyncExternalStore(
    selection?.subscribe ?? subscribeToNothing,
    getSnapshot,
    getSnapshot
  );
}

/**
 * Unselects attachments that are no longer on the page, for example after "Detach All". Pass
 * undefined until everything has loaded, otherwise the whole selection would be dropped.
 */
export function useUnselectRemovedAttachments(attached?: { id?: string }[]) {
  const selection = useContext(AttachmentSelectionContext);

  useEffect(() => {
    if (!selection || !attached) {
      return;
    }
    // Deleted or unavailable attachments have no checkbox, so they can't stay selected.
    const availableIds = new Set(
      attached.filter((it) => !(it as any).issue).map((it) => it.id)
    );
    const selectedIds = selection.getSelectedIds();
    const remainingIds = selectedIds.filter((id) => availableIds.has(id));
    if (remainingIds.length !== selectedIds.length) {
      selection.setSelectedIds(remainingIds);
    }
  });
}

/** Checks when every id is selected, so it works for one file or as a "select all" header. */
export function AttachmentSelectCheckBox({
  ids,
  label
}: {
  ids: string[];
  label: string;
}) {
  const selection = useContext(AttachmentSelectionContext);
  const selectedIds = useSelectedIds(selection);
  if (!selection || ids.length === 0) {
    return null;
  }

  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={ids.every((id) => selectedIds.includes(id))}
      // Stops the click from sorting the column when used in a header.
      onClick={(e) => e.stopPropagation()}
      onChange={(e) =>
        selection.setSelectedIds(
          e.target.checked
            ? _.union(selectedIds, ids)
            : _.without(selectedIds, ...ids)
        )
      }
      style={{ width: "1rem", height: "1rem", margin: 0, flex: "none" }}
    />
  );
}

/** "Export Selected (N)" when attachments are selected, otherwise "Export". */
export function ExportButtonText({
  selection
}: {
  selection?: AttachmentSelection;
}) {
  const count = useSelectedIds(selection).length;
  return count > 0 ? (
    <DinaMessage id="exportSelectedAttachmentsButtonText" values={{ count }} />
  ) : (
    <SeqdbMessage id="exportButtonText" />
  );
}

/** One attachment in a cell: a checkbox line when selecting, otherwise the original comma list. */
export function SelectableAttachment({
  id,
  label,
  comma,
  children
}: {
  id: string;
  label: string;
  comma?: boolean;
  children: ReactNode;
}) {
  const selection = useContext(AttachmentSelectionContext);
  return selection ? (
    <div className="d-flex align-items-center gap-2">
      <AttachmentSelectCheckBox ids={[id]} label={label} />
      {children}
    </div>
  ) : (
    <>
      {children}
      {comma && ", "}
    </>
  );
}
