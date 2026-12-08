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

const mockGet = jest.fn<any, any>(async (path) => {
  switch (path) {
    case "search-api/search-ws/mapping":
      return MAPPING;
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

const apiContext: any = {
  apiClient: { get: mockGet, axios: { get: mockGet, post: mockPost } }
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
      apiContext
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

    await userEvent.click(wrapper.getByRole("tab", { name: "Search" }));
    expect(mockPush).toHaveBeenCalledWith(
      { pathname: "/seqdb/molecular-analysis/list", query: { tab: "search" } },
      undefined,
      { shallow: true }
    );
  });
});
