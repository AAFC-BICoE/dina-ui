import "@testing-library/jest-dom";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactNode } from "react";
import { DinaForm, mountWithAppContext } from "common-ui";
import { BulkActionsDropdown, BulkDeleteButtonProps } from "../bulk-buttons";

const mockPost = jest.fn();

jest.mock("next/router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const exportProps = {
  pathname: "/export",
  totalRecords: 326,
  query: {},
  uniqueName: "test",
  columns: [],
  dynamicFieldMapping: undefined,
  indexName: "idx",
  entityLink: "/collection"
} as any;

function mountMenu(
  itemIdsToSelect: Record<string, boolean>,
  accountContext: any = { isAdmin: false },
  del: BulkDeleteButtonProps = {
    typeName: "material-sample",
    apiBaseUrl: "/collection-api"
  },
  selectedActions?: {
    label: ReactNode;
    onClick: (selectedIds: string[]) => void;
  }[]
) {
  return mountWithAppContext(
    <DinaForm initialValues={{ itemIdsToSelect }}>
      <BulkActionsDropdown
        indexName="idx"
        edit={{ pathname: "/edit" }}
        split={{ pathname: "/split" }}
        del={del}
        dataExport={
          {
            pathname: "/export",
            totalRecords: 326,
            query: {},
            uniqueName: "test",
            columns: [],
            dynamicFieldMapping: undefined,
            indexName: "idx",
            entityLink: "/collection"
          } as any
        }
        selectedActions={selectedActions}
      />
    </DinaForm>,
    {
      apiContext: { apiClient: { axios: { post: mockPost } } } as any,
      accountContext
    }
  );
}

/**
 * Search aggregation returns one bucket per group; permission-check grants per the table.
 * Like the real API, it only reads the group from `groupAttribute`, otherwise the user can only read.
 */
function mockApi(
  permissionsByGroup: Record<string, string[]>,
  groupAttribute = "group"
) {
  mockPost.mockImplementation(async (url: string, body: any) => {
    // Small delay so the "checking" state is observable:
    await new Promise((resolve) => setTimeout(resolve, 50));
    return url.includes("permission-check")
      ? {
          data: {
            data: {
              attributes: {
                permissions: permissionsByGroup[
                  body.data.attributes[groupAttribute]
                ] ?? ["read"]
              }
            }
          }
        }
      : {
          data: {
            aggregations: {
              "sterms#groups": {
                buckets: Object.keys(permissionsByGroup).map((key) => ({ key }))
              }
            }
          }
        };
  });
}

const buttonNamed = (w: ReturnType<typeof mountMenu>, name: RegExp) =>
  w.getByRole("button", { name });

describe("BulkActionsDropdown", () => {
  it("Shows the molecular export only when configured, disabled until rows are selected.", () => {
    const mount = (selected: Record<string, boolean>, molecularExport?: any) =>
      mountWithAppContext(
        <DinaForm initialValues={{ itemIdsToSelect: selected }}>
          <BulkActionsDropdown
            dataExport={exportProps}
            molecularExport={molecularExport}
          />
        </DinaForm>
      );
    const alt = { ...exportProps, pathname: "/molecular" };

    const selectedName = "Export Selected Molecular Analysis";
    const allName = "Export All Matching Molecular Analysis";

    expect(mount({}).queryByText(selectedName)).not.toBeInTheDocument();
    expect(mount({}).queryByText(allName)).not.toBeInTheDocument();

    // Nothing selected: the selected option is disabled, the all matched one is not.
    const none = mount({}, alt);
    expect(none.getByRole("button", { name: selectedName })).toBeDisabled();
    expect(none.getByRole("button", { name: allName })).toBeEnabled();

    const some = mount({ a: true }, alt);
    // The first menu is still in the document, so take the last match.
    expect(
      some.getAllByRole("button", { name: selectedName }).pop()
    ).toBeEnabled();
  });

  it("Shows Export Selected Objects only when configured, disabled until rows are selected.", () => {
    const mount = (selected: Record<string, boolean>, objectExport?: any) =>
      mountWithAppContext(
        <DinaForm initialValues={{ itemIdsToSelect: selected }}>
          <BulkActionsDropdown
            dataExport={exportProps}
            objectExport={objectExport}
          />
        </DinaForm>
      );
    const name = "Export Selected Objects";

    expect(mount({}).queryByText(name)).not.toBeInTheDocument();

    expect(mount({}, exportProps).getByRole("button", { name })).toBeDisabled();
    // The earlier menus are still in the document, so take the last match.
    expect(
      mount({ a: true }, exportProps).getAllByRole("button", { name }).pop()
    ).toBeEnabled();

    // Search results: the all matching objects option ignores the checkboxes, with a note.
    const allName = "Export All Matching Objects";
    const noSelection = mount({}, exportProps);
    expect(
      noSelection.getAllByRole("button", { name: allName }).pop()
    ).toBeEnabled();
    expect(
      noSelection.getAllByText(
        /Applies to every record matching your current search/
      )
    ).not.toHaveLength(0);
  });

  it("Disables the selection items but not Export All Matching when nothing is selected.", () => {
    const w = mountMenu({});

    expect(w.getByText("Actions")).toBeInTheDocument();
    expect(w.getByText("Selected (0)")).toBeInTheDocument();
    for (const name of [
      /edit selected/i,
      /split selected/i,
      /export selected/i,
      /delete selected/i
    ]) {
      expect(buttonNamed(w, name)).toBeDisabled();
      expect(buttonNamed(w, name)).toHaveAttribute("aria-disabled", "true");
    }
    expect(
      w.getByText(/Tick the checkboxes in the table to choose records/)
    ).toBeInTheDocument();
    expect(w.getByText("Search results (326)")).toBeInTheDocument();
    expect(buttonNamed(w, /export all matching/i)).toBeEnabled();
  });

  it("Enables every item and shows the count when records are selected.", () => {
    const w = mountMenu({ a: true, b: true, c: true, d: false });

    expect(w.getByText("Actions on 3 selected")).toBeInTheDocument();
    expect(w.getByText("Selected (3)")).toBeInTheDocument();
    for (const name of [
      /edit selected/i,
      /split selected/i,
      /export selected/i,
      /delete selected/i,
      /export all matching/i
    ]) {
      expect(buttonNamed(w, name)).toBeEnabled();
    }
  });

  it("Enables custom selected actions only for selected records and passes their ids.", async () => {
    const onGenerateLabels = jest.fn();
    const selectedActions = [
      { label: "Generate Label", onClick: onGenerateLabels }
    ];
    const noSelection = mountMenu(
      {},
      { isAdmin: false },
      undefined,
      selectedActions
    );

    expect(buttonNamed(noSelection, /generate label/i)).toBeDisabled();
    noSelection.unmount();

    const withSelection = mountMenu(
      { sampleA: true, sampleB: false, sampleC: true },
      { isAdmin: false },
      undefined,
      selectedActions
    );
    const generateLabelsButton = buttonNamed(withSelection, /generate label/i);

    expect(generateLabelsButton).toBeEnabled();
    await userEvent.click(generateLabelsButton);

    expect(onGenerateLabels).toHaveBeenCalledWith(["sampleA", "sampleC"]);
  });

  beforeEach(jest.clearAllMocks);

  it("Warns on Edit/Delete rows when the API says a group lacks the permission.", async () => {
    mockApi({
      mine: ["read", "update", "delete"],
      guestGroup: ["read", "update"],
      readOnlyGroup: ["read"]
    });
    const w = mountMenu({ a: true, b: true });
    await userEvent.click(
      w.container.querySelector(".bulk-actions-dropdown > button")!
    );

    // Checking indicator first, rows locked until the check finishes:
    expect(w.getByRole("status")).toBeInTheDocument();
    expect(buttonNamed(w, /edit selected/i)).toBeDisabled();

    await waitFor(() =>
      expect(w.queryByRole("status")).not.toBeInTheDocument()
    );
    expect(buttonNamed(w, /edit selected/i)).toBeDisabled();
    // The warning icons show the Tooltip component's message on hover:
    await userEvent.hover(
      w.container.querySelector('[aria-describedby="noEditPermission"]')!
    );
    expect(
      await w.findByText(
        "You don't have permission to edit records in these groups: readOnlyGroup."
      )
    ).toBeInTheDocument();
    expect(buttonNamed(w, /delete selected/i)).toBeDisabled();
    await userEvent.hover(
      w.container.querySelector('[aria-describedby="noDeletePermission"]')!
    );
    expect(
      await w.findByText(
        "You don't have permission to delete records in these groups: guestGroup, readOnlyGroup."
      )
    ).toBeInTheDocument();
    // One muted line lists every group lacking a permission:
    expect(
      w.getByText("No permission for group: readOnlyGroup, guestGroup")
    ).toBeInTheDocument();
    // Other actions are unaffected:
    expect(buttonNamed(w, /split selected/i)).toBeEnabled();
  });

  it("Leaves Edit and Delete enabled with no warning when every group is permitted.", async () => {
    mockApi({ mine: ["read", "update", "delete"] });
    const w = mountMenu({ a: true });
    await userEvent.click(
      w.container.querySelector(".bulk-actions-dropdown > button")!
    );

    await waitFor(() => expect(buttonNamed(w, /edit selected/i)).toBeEnabled());
    expect(buttonNamed(w, /delete selected/i)).toBeEnabled();
    expect(
      w.container.querySelector("[aria-describedby$=Permission]")
    ).toBeNull();
    // One search plus one permission check for the single group:
    expect(mockPost).toHaveBeenCalledTimes(2);
    // The group is sent as "group" unless the target says otherwise:
    expect(mockPost).toHaveBeenCalledWith("/collection-api/permission-check", {
      data: { type: "material-sample", attributes: { group: "mine" } }
    });
  });

  it("Sends the group under the target's groupAttribute (object-store reads it from bucket).", async () => {
    mockApi({ mine: ["read", "update", "delete"] }, "bucket");
    const w = mountMenu(
      { a: true },
      { isAdmin: false },
      {
        typeName: "metadata",
        apiBaseUrl: "/objectstore-api",
        groupAttribute: "bucket"
      }
    );
    await userEvent.click(
      w.container.querySelector(".bulk-actions-dropdown > button")!
    );

    await waitFor(() => expect(buttonNamed(w, /edit selected/i)).toBeEnabled());
    expect(buttonNamed(w, /delete selected/i)).toBeEnabled();
    expect(mockPost).toHaveBeenCalledWith("/objectstore-api/permission-check", {
      data: { type: "metadata", attributes: { bucket: "mine" } }
    });
  });

  it("Makes no permission requests when nothing is selected.", async () => {
    const w = mountMenu({});
    await userEvent.click(
      w.container.querySelector(".bulk-actions-dropdown > button")!
    );
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("Makes no requests and enables everything for admins.", async () => {
    mockApi({ readOnlyGroup: ["read"] });
    const w = mountMenu({ a: true }, { isAdmin: true });
    await userEvent.click(
      w.container.querySelector(".bulk-actions-dropdown > button")!
    );

    expect(w.queryByRole("status")).not.toBeInTheDocument();
    expect(buttonNamed(w, /edit selected/i)).toBeEnabled();
    expect(buttonNamed(w, /delete selected/i)).toBeEnabled();
    expect(mockPost).not.toHaveBeenCalled();
  });
});
