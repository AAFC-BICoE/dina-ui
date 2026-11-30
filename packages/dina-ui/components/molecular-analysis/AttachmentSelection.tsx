import _ from "lodash";
import {
  createContext,
  Dispatch,
  ReactNode,
  SetStateAction,
  useContext
} from "react";

/**
 * Metadata IDs of the attachments selected for export. Only the Results tab provides this
 * context, everywhere else the checkboxes below render nothing.
 */
export interface AttachmentSelectionValue {
  selectedIds: string[];
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
}

export const AttachmentSelectionContext = createContext<
  AttachmentSelectionValue | undefined
>(undefined);

/** Checks when every id is selected, so it works for one file or as a "select all" header. */
export function AttachmentSelectCheckBox({
  ids,
  label
}: {
  ids: string[];
  label: string;
}) {
  const selection = useContext(AttachmentSelectionContext);
  if (!selection || ids.length === 0) {
    return null;
  }

  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={ids.every((id) => selection.selectedIds.includes(id))}
      // Stops the click from sorting the column when used in a header.
      onClick={(e) => e.stopPropagation()}
      onChange={(e) =>
        selection.setSelectedIds((prev) =>
          e.target.checked
            ? _.union(prev, ids)
            : prev.filter((id) => !ids.includes(id))
        )
      }
      style={{ width: "1rem", height: "1rem", margin: 0, flex: "none" }}
    />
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
