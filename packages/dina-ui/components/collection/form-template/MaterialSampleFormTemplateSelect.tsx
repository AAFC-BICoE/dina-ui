import { SimpleSearchFilterBuilder, useAccount, useQuery } from "common-ui";
import { PersistedResource } from "kitsu";
import _ from "lodash";
import Link from "next/link";
import RcTooltip from "rc-tooltip";
import { useRef, useState } from "react";
import { Dropdown, Spinner } from "react-bootstrap";
import { FaCheck, FaFilePen } from "react-icons/fa6";
import { useDebounce } from "use-debounce";
import { Z_INDEX } from "../../../../common-ui/lib/z-index/zIndex";
import { DinaMessage, useDinaIntl } from "../../../intl/dina-ui-intl";
import { FormTemplate } from "../../../types/collection-api";

export interface MaterialSampleFormTemplateSelectProps {
  value?: PersistedResource<FormTemplate>;
  onChange: (newValue: string) => void;
  className?: string;
}

const PAGE_LIMIT = 20;

/** Button bar dropdown to choose the material sample form template. */
export function MaterialSampleFormTemplateSelect({
  onChange,
  value,
  className
}: MaterialSampleFormTemplateSelectProps) {
  const { formatMessage } = useDinaIntl();
  const [open, setOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const labelRef = useRef<HTMLSpanElement>(null);
  const name = value
    ? value.name || value.id
    : formatMessage("formTemplateNone");

  /** The tooltip is only useful when the button cuts the name off. */
  function onTooltipChange(visible: boolean) {
    const label = labelRef.current;
    setShowTooltip(visible && !!label && label.scrollWidth > label.clientWidth);
  }

  return (
    <Dropdown
      className={className}
      show={open}
      onToggle={(show) => {
        setOpen(show);
        setShowTooltip(false);
      }}
    >
      <RcTooltip
        overlay={<div style={{ maxWidth: "25rem" }}>{name}</div>}
        placement="bottom"
        trigger={["hover", "focus"]}
        visible={showTooltip && !open}
        onVisibleChange={onTooltipChange}
        zIndex={Z_INDEX.tooltip}
      >
        <span className="d-inline-block">
          <Dropdown.Toggle
            variant="form-template"
            className="form-template-toggle d-flex align-items-center gap-2"
          >
            <FaFilePen className="flex-shrink-0" />
            <span className="form-template-text">
              <small>
                <DinaMessage id="formTemplateButtonLabel" />
              </small>
              <span ref={labelRef} className="text-truncate">
                {name}
              </span>
            </span>
          </Dropdown.Toggle>
        </span>
      </RcTooltip>
      <Dropdown.Menu style={{ width: "20rem" }}>
        {open && <FormTemplateOptions value={value} onChange={onChange} />}
      </Dropdown.Menu>
    </Dropdown>
  );
}

/** Menu contents, only mounted (and only fetching) while the menu is open. */
function FormTemplateOptions({
  value,
  onChange
}: MaterialSampleFormTemplateSelectProps) {
  const { isAdmin, groupNames, username } = useAccount();
  const { formatMessage } = useDinaIntl();
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const [search] = useDebounce(input, 250);

  const filter = _.omitBy(
    SimpleSearchFilterBuilder.create<FormTemplate>()
      .searchFilter("name", search)
      .where(
        "viewConfiguration.type" as any,
        "EQ",
        "material-sample-form-template"
      )
      .when(!isAdmin, (builder) => builder.whereIn("group", groupNames))
      .build(),
    (val) => val === "" || val === undefined
  );

  const { loading, response, error } = useQuery<
    FormTemplate[],
    { totalResourceCount: number }
  >({
    path: "collection-api/form-template",
    filter,
    sort: "-createdOn",
    page: { limit: PAGE_LIMIT }
  });

  const templates = _.sortBy(
    (response?.data ?? []).filter(
      (item) =>
        item.restrictToCreatedBy === false || item.createdBy === username
    ),
    (item) => item.name?.toLowerCase()
  );

  const option = (
    key: string,
    label: React.ReactNode,
    selected: boolean,
    id: string | null
  ) => (
    <Dropdown.Item
      as="button"
      type="button"
      key={key}
      aria-current={selected}
      className="d-flex align-items-center justify-content-between gap-2 py-2 text-wrap text-break"
      onClick={() => onChange(id as string)}
    >
      <span>{label}</span>
      {selected && <FaCheck className="flex-shrink-0" />}
    </Dropdown.Item>
  );

  return (
    <>
      <div className="px-2 pb-2">
        <input
          autoFocus={true}
          className="form-control"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            // Enter must not submit a surrounding form
            if (event.key === "Enter") {
              event.preventDefault();
            }
            // Move into the list, where the dropdown handles the arrow keys
            if (event.key === "ArrowDown") {
              event.preventDefault();
              listRef.current?.querySelector("button")?.focus();
            }
          }}
          aria-label={formatMessage("formTemplateSearch")}
          placeholder={formatMessage("formTemplateSearch")}
        />
      </div>
      <div
        ref={listRef}
        style={{
          maxHeight: "max(3rem, min(20rem, 100vh - 25rem))",
          overflowY: "auto"
        }}
      >
        {option(
          "none",
          <DinaMessage id="formTemplateNoneOption" />,
          !value,
          null
        )}
        {templates.map((item) =>
          option(item.id, item.name || item.id, item.id === value?.id, item.id)
        )}
        {loading && (
          <div className="text-center py-2">
            <Spinner animation="border" size="sm" />
          </div>
        )}
        {error && (
          <div className="px-3 py-2 text-danger">
            {error.errors?.map((it) => it.detail).join("\n")}
          </div>
        )}
      </div>
      {(response?.meta?.totalResourceCount ?? 0) > PAGE_LIMIT && (
        <div className="px-3 pt-2 small text-muted">
          <DinaMessage id="formTemplateMoreResults" />
        </div>
      )}
      <Dropdown.Divider />
      <Link href="/collection/form-template/list" className="dropdown-item">
        <DinaMessage id="manageFormTemplates" />
      </Link>
    </>
  );
}
