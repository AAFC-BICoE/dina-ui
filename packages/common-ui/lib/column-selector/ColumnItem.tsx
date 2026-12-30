import { Button, Card, Stack } from "react-bootstrap";
import { FaArrowDown, FaArrowUp, FaTrash } from "react-icons/fa";
import { TableColumn } from "../list-page/types";
import { KitsuResource } from "kitsu";

export interface ColumnItemProps<TData extends KitsuResource> {
  column: TableColumn<TData>;
  onColumnItemDelete: (columnId: string) => void;
  onColumnItemChangeOrder: (direction: "up" | "down", columnId: string) => void;
  onColumnItemChangeHeader: (headerValue: string, columnId: string) => void;

  /** Used to determine if the sort up arrow should be disabled. */
  isTop: boolean;

  /** Used to determine if the sort down arrow should be disabled. */
  isBottom: boolean;

  /** Used to determine if the delete button should be disbaled. */
  isMandatoryField: boolean;

  /** Is the column item being displayed in export mode? (Displays the column header) */
  isExportMode: boolean;

  /** Should all the options on the column item be disabled. (Useful when exporting to prevent edits) */
  isDisabled: boolean;
}

export function ColumnItem<TData extends KitsuResource>({
  column,
  onColumnItemDelete,
  onColumnItemChangeOrder,
  onColumnItemChangeHeader,
  isTop,
  isBottom,
  isMandatoryField,
  isExportMode,
  isDisabled
}: ColumnItemProps<TData>) {
  const actions = (
    <>
      <Button
        variant="light"
        disabled={isTop || isDisabled}
        className={isExportMode ? "" : "ms-auto"}
        onClick={() => column.id && onColumnItemChangeOrder("up", column.id)}
      >
        <FaArrowUp />
      </Button>

      <Button
        className={isExportMode ? "" : "ms-1"}
        variant="light"
        disabled={isBottom || isDisabled}
        onClick={() => column.id && onColumnItemChangeOrder("down", column.id)}
      >
        <FaArrowDown />
      </Button>

      <Button
        className={isExportMode ? "" : "ms-1"}
        variant="danger"
        disabled={isMandatoryField || isDisabled}
        onClick={() => column.id && onColumnItemDelete(column.id)}
      >
        <FaTrash />
      </Button>
    </>
  );

  if (isExportMode) {
    return (
      <div className="row g-2 align-items-center mx-0 py-2 border-bottom">
        <div
          className="col-12 col-md-4"
          style={{ minWidth: 0, overflowWrap: "anywhere" }}
        >
          {(column as any)?.header()}
        </div>

        <div className="col" style={{ minWidth: 0 }}>
          <input
            type="text"
            className="form-control"
            value={column?.exportHeader ?? ""}
            placeholder={column.id}
            disabled={isDisabled}
            onChange={(e) =>
              column.id && onColumnItemChangeHeader(e.target.value, column.id)
            }
          />
        </div>

        <div className="col-auto d-flex gap-2">{actions}</div>
      </div>
    );
  }

  return (
    <Card className="mt-2">
      <Card.Body style={{ padding: "0.5rem 0.5rem" }}>
        <Card.Text>
          <Stack direction="horizontal" gap={1}>
            <p
              className="mt-0 mb-0"
              style={{
                textOverflow: "ellipsis",
                overflow: "hidden",
                whiteSpace: "nowrap"
              }}
            >
              {(column as any)?.header()}
            </p>
            {actions}
          </Stack>
        </Card.Text>
      </Card.Body>
    </Card>
  );
}
