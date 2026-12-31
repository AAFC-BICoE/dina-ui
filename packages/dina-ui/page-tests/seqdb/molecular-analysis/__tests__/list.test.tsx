import "@testing-library/jest-dom";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mountWithAppContext } from "common-ui";
import MolecularAnalysisListPage from "../../../../pages/seqdb/molecular-analysis/list";

const INDEX_NAME = "dina_molecular_analysis_run_item_index";

const MAPPING = {
  data: {
    indexName: INDEX_NAME,
    attributes: [
      { name: "name", type: "text", path: "data.attributes" },
      { name: "usageType", type: "keyword", path: "data.attributes" }
    ],
    // Fields of the run can have the same name as the fields of the run item.
    relationships: [
      {
        referencedBy: "generic-molecular-analysis",
        name: "type",
        path: "included",
        value: "generic-molecular-analysis",
        // Searched with a dropdown, it must still be displayed as a column.
        attributes: [{ name: "analysisType", type: "text", path: "attributes" }]
      },
      {
        referencedBy: "run",
        name: "type",
        path: "included",
        value: "molecular-analysis-run",
        attributes: [
          { name: "name", type: "text", path: "attributes" },
          { name: "createdOn", type: "date", path: "attributes" }
        ]
      }
    ]
  }
};

const SEARCH_RESPONSE = {
  data: {
    hits: {
      total: { value: 1 },
      hits: [
        {
          _source: {
            data: {
              id: "item-1",
              type: "molecular-analysis-run-item",
              attributes: {
                name: "Run item A1",
                usageType: "quality-control",
                createdBy: "test-user"
              },
              relationships: {
                run: { data: { id: "run-1", type: "molecular-analysis-run" } }
              }
            },
            included: [
              {
                id: "run-1",
                type: "molecular-analysis-run",
                attributes: { name: "First run", group: "cnc" }
              },
              {
                id: "analysis-1",
                type: "generic-molecular-analysis",
                attributes: { name: "HPLC analysis", analysisType: "hplc" }
              },
              {
                id: "qc-1",
                type: "quality-control",
                attributes: { name: "Blank control", qcType: "reserpine" }
              }
            ]
          }
        }
      ]
    }
  }
};

let mockWorkflows: any[] = [];
let mockItemsError: Error | undefined;

const mockGet = jest.fn<any, any>(async (path) => {
  switch (path) {
    case "search-api/search-ws/mapping":
      return MAPPING;
    case "seqdb-api/generic-molecular-analysis":
      return { data: mockWorkflows, meta: { totalResourceCount: 2 } };
    case "/seqdb-api/generic-molecular-analysis-item":
      if (mockItemsError) {
        throw mockItemsError;
      }
      return { data: [] };
    case "seqdb-api/vocabulary/qualityControlType":
      return {
        data: {
          vocabularyElements: [
            {
              key: "reserpine",
              multilingualTitle: {
                titles: [{ lang: "en", title: "Reserpine Standard" }]
              }
            }
          ]
        }
      };
    default:
      return { data: [] };
  }
});

const mockPost = jest.fn<any, any>(async () => SEARCH_RESPONSE);
const mockDelete = jest.fn<any, any>(async () => ({}));

const apiContext: any = {
  apiClient: {
    get: mockGet,
    axios: { get: mockGet, post: mockPost, delete: mockDelete }
  }
};

const mockPush = jest.fn();
let mockQuery: Record<string, string> = {};

jest.mock("next/router", () => ({
  ...jest.requireActual<object>("next/router"),
  useRouter: () => ({
    pathname: "/seqdb/molecular-analysis/list",
    query: mockQuery,
    isReady: true,
    push: mockPush,
    replace: jest.fn()
  })
}));

describe("Molecular analysis list page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    mockQuery = { tab: "search" };
    mockWorkflows = [];
    mockItemsError = undefined;
  });

  it("Displays the run item with its run and the records linked to it", async () => {
    const wrapper = mountWithAppContext(<MolecularAnalysisListPage />, {
      apiContext
    });

    await waitFor(() =>
      expect(wrapper.getByText("Run item A1")).toBeInTheDocument()
    );

    expect(wrapper.getByRole("link", { name: "First run" })).toHaveAttribute(
      "href",
      "/seqdb/molecular-analysis-run/view?id=run-1"
    );
    expect(
      wrapper.getByRole("link", { name: "HPLC analysis" })
    ).toHaveAttribute(
      "href",
      "/seqdb/molecular-analysis-workflow/run?genericMolecularAnalysisId=analysis-1"
    );
    expect(wrapper.getByText("Blank control")).toBeInTheDocument();
    expect(wrapper.getByText("Analysis Type")).toBeInTheDocument();
    expect(wrapper.getByText("hplc")).toBeInTheDocument();
    await waitFor(() =>
      expect(wrapper.getByText("Reserpine Standard")).toBeInTheDocument()
    );
  });

  it("Filters the search by the group of the run", async () => {
    mountWithAppContext(<MolecularAnalysisListPage />, {
      apiContext,
      accountContext: { groupNames: ["cnc"] }
    });

    await waitFor(() => expect(mockPost).toHaveBeenCalled());

    const [path, query, config] = mockPost.mock.calls[0];
    expect(path).toEqual("search-api/search-ws/search");
    expect(config).toEqual({ params: { indexName: INDEX_NAME } });
    expect(query.query.bool.must).toContainEqual({
      nested: {
        path: "included",
        query: {
          bool: {
            must: [
              { term: { "included.attributes.group": "cnc" } },
              { term: { "included.type": "molecular-analysis-run" } }
            ]
          }
        }
      }
    });
  });

  it("Displays the workflows by default and can switch to the search", async () => {
    mockQuery = {};
    const wrapper = mountWithAppContext(<MolecularAnalysisListPage />, {
      apiContext,
      accountContext: { rolesPerGroup: { aafc: ["user"] } }
    });

    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith(
        "seqdb-api/generic-molecular-analysis",
        expect.anything()
      )
    );
    expect(mockPost).not.toHaveBeenCalled();
    expect(
      wrapper.getByRole("link", { name: "Start New Workflow" })
    ).toHaveAttribute("href", "/seqdb/molecular-analysis-workflow/run");
    expect(
      wrapper.getByRole("button", { name: /Delete Selected/i })
    ).toBeInTheDocument();

    await userEvent.click(wrapper.getByRole("tab", { name: "Search" }));
    expect(mockPush).toHaveBeenCalledWith(
      { pathname: "/seqdb/molecular-analysis/list", query: { tab: "search" } },
      undefined,
      { shallow: true }
    );
  });

  it("Hides the start and delete buttons without the user or super-user role", async () => {
    mockQuery = {};
    const wrapper = mountWithAppContext(<MolecularAnalysisListPage />, {
      apiContext,
      accountContext: { rolesPerGroup: { aafc: ["read-only"] } }
    });

    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith(
        "seqdb-api/generic-molecular-analysis",
        expect.anything()
      )
    );
    expect(
      wrapper.queryByRole("link", { name: "Start New Workflow" })
    ).not.toBeInTheDocument();
    expect(
      wrapper.queryByRole("button", { name: /Delete Selected/i })
    ).not.toBeInTheDocument();
  });

  it("Shows the start and delete buttons to admins without the user or super-user role", async () => {
    mockQuery = {};
    const wrapper = mountWithAppContext(<MolecularAnalysisListPage />, {
      apiContext,
      accountContext: { isAdmin: true, rolesPerGroup: { aafc: ["read-only"] } }
    });

    await waitFor(() =>
      expect(
        wrapper.getByRole("button", { name: /Delete Selected/i })
      ).toBeInTheDocument()
    );
    expect(
      wrapper.getByRole("link", { name: "Start New Workflow" })
    ).toBeInTheDocument();
  });

  /** Selects both workflows and confirms the bulk delete. */
  async function deleteAllWorkflows() {
    mockQuery = {};
    mockWorkflows = [
      { id: "wf-1", type: "generic-molecular-analysis", name: "Allowed wf" },
      { id: "wf-2", type: "generic-molecular-analysis", name: "Denied wf" }
    ];
    const wrapper = mountWithAppContext(<MolecularAnalysisListPage />, {
      apiContext,
      accountContext: { rolesPerGroup: { aafc: ["user"] } }
    });
    await wrapper.findByText("Denied wf");
    await userEvent.click(wrapper.getByTestId("checkbox-wf-1"));
    await userEvent.click(wrapper.getByTestId("checkbox-wf-2"));
    await userEvent.click(
      wrapper.getByRole("button", { name: /Delete Selected/i })
    );
    await userEvent.click(wrapper.getByRole("button", { name: /yes/i }));
    return wrapper;
  }

  it("Deletes the permitted workflows and reports the ones without permission", async () => {
    mockDelete.mockImplementation(async (path: string) => {
      if (path.endsWith("wf-2")) {
        throw { response: { status: 403 } };
      }
      return {};
    });

    const wrapper = await deleteAllWorkflows();

    await waitFor(() =>
      expect(
        wrapper.getByText(/You don't have permissions to delete/i)
      ).toBeInTheDocument()
    );
    expect(wrapper.getByText("Deleted 1 of 2 records.")).toBeInTheDocument();
    expect(mockDelete.mock.calls.map(([path]) => path)).toEqual([
      "/seqdb-api/generic-molecular-analysis/wf-1",
      "/seqdb-api/generic-molecular-analysis/wf-2"
    ]);
    mockDelete.mockImplementation(async () => ({}));
  });

  it("Shows the error instead of hanging when cleaning up the linked records fails", async () => {
    mockItemsError = new Error("Service unavailable");

    const wrapper = await deleteAllWorkflows();

    await waitFor(() =>
      expect(wrapper.getByText("Service unavailable")).toBeInTheDocument()
    );
    expect(wrapper.getAllByText("Something went wrong").length).toBeGreaterThan(
      0
    );
    expect(wrapper.getByText("Deleted 0 of 2 records.")).toBeInTheDocument();
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
