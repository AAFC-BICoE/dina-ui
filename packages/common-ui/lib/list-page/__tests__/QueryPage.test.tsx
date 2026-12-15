import "@testing-library/jest-dom";
import {
  DinaForm,
  mountWithAppContext,
  waitForLoadingToDisappear
} from "common-ui";
import { mockResponses, mockResponsesTabs } from "../__mocks__/QueryPageMocks";
import { act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MaterialSampleListPage from "@dina-ui/pages/collection/material-sample/list";
import CollectingEventListPage from "@dina-ui/pages/collection/collecting-event/list";
import "@testing-library/jest-dom";
import { QueryPage } from "common-ui";
import { KitsuResource } from "kitsu";
import React from "react";
import { QueryPageTabProps } from "../QueryPage";
import { writeStorage } from "@rehooks/local-storage";

const mockGet = jest.fn<any, any>(async (path) => {
  return mockResponses[path] ?? { data: [] };
});

const mockPost = jest.fn<any, any>(async (path) => {
  return mockResponses[path];
});

const mockBulkGet = jest.fn<any, any>(async (paths) => {
  return paths.map((path) => mockResponses[path] ?? { data: [] });
});

// Mock Next.js router
const mockReload = jest.fn();
const mockPush = jest.fn();
const mockRouter: any = {
  push: mockPush,
  reload: mockReload,
  pathname: "/collection/material-sample/list",
  query: {},
  asPath: "/collection/material-sample/list"
};

jest.mock("next/router", () => ({
  useRouter: () => mockRouter
}));

const mockDelete = jest.fn();
const mockBulkDeleteResources = jest.fn();

const testCtx = {
  apiContext: {
    apiClient: {
      get: mockGet,
      axios: {
        post: mockPost,
        get: mockGet,
        delete: mockDelete
      }
    },
    bulkGet: mockBulkGet,
    bulkDeleteResources: mockBulkDeleteResources
  }
} as any;

interface TestResource extends KitsuResource {
  id: string;
  name: string;
}

// Simple mock tab components
const Tab1 = ({ data }: QueryPageTabProps<TestResource>) => (
  <div data-testid="tab-1-content">Tab 1 - {data?.length || 0} items</div>
);

const Tab2 = ({ data }: QueryPageTabProps<TestResource>) => (
  <div data-testid="tab-2-content">Tab 2 - {data?.length || 0} items</div>
);

describe("QueryPage test", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPost.mockImplementationOnce(async (path) => mockResponses[path]);
    localStorage.clear();
  });

  it("Render QueryPage for material-samples", async () => {
    const component = mountWithAppContext(
      <DinaForm initialValues={{}}>
        <MaterialSampleListPage />
      </DinaForm>,
      testCtx
    );
    const reactTable = await component.findByTestId("ReactTable");
    expect(reactTable).toBeInTheDocument();
    expect(reactTable.querySelectorAll("table tbody tr").length).toBe(2);
    expect(
      reactTable.querySelectorAll("table tbody tr")[0].getAttribute("style")
    ).toBeNull();

    // Samples with a material sample state should be styled with reduced opacity
    expect(
      reactTable.querySelectorAll("table tbody tr")[1].getAttribute("style")
    ).toEqual("opacity: 0.4;");
  });

  it("Bulk Delete button works for material-samples", async () => {
    const wrapper = mountWithAppContext(
      <DinaForm initialValues={{}}>
        <MaterialSampleListPage />
      </DinaForm>,
      testCtx
    );
    await waitForLoadingToDisappear();

    const reactTable = await wrapper.findByTestId("ReactTable");
    expect(reactTable).toBeInTheDocument();

    // Click the "Select All" checkbox to select all items
    await userEvent.click(
      wrapper.getByRole("checkbox", {
        name: /check all/i
      })
    );

    // Click the Bulk Delete button (inside the Actions dropdown)
    await userEvent.click(
      wrapper.container.querySelector(".bulk-actions-dropdown button")!
    );
    await userEvent.click(
      wrapper.getByRole("button", {
        name: /delete selected/i
      })
    );

    await waitForLoadingToDisappear();
    await waitFor(() => {
      expect(wrapper.getByText(/delete selected \(2\)/i)).toBeInTheDocument();
    });
    await userEvent.click(wrapper.getByRole("button", { name: /yes/i }));
    await waitForLoadingToDisappear();

    // Verify both material samples are deleted
    expect(mockDelete).toHaveBeenNthCalledWith(
      1,
      "/collection-api/material-sample/074e745e-7ef1-449c-965a-9a4dc754391f"
    );
    expect(mockDelete).toHaveBeenNthCalledWith(
      2,
      "/collection-api/material-sample/7c2b6795-02bb-4edd-97af-589527ef3e7f"
    );

    // Verify each sample's organisms and storage unit usage were deleted
    const organismOptions = {
      apiBaseUrl: "/collection-api",
      resourceType: "organism"
    };
    expect(mockBulkDeleteResources.mock.calls).toEqual([
      [["organism-1", "organism-2"], organismOptions],
      [["organism-3"], organismOptions],
      [
        ["01919485-ed65-7a79-9080-91445b897ef4"],
        { apiBaseUrl: "/collection-api", resourceType: "storage-unit-usage" }
      ]
    ]);

    await waitFor(() => {
      expect(
        wrapper.getByText(/records have been successfully deleted\./i)
      ).toBeInTheDocument();
    });

    // Click the "Close" button.
    await userEvent.click(wrapper.getByRole("button", { name: /close/i }));

    // Verify router.reload() is called at the very end
    await waitFor(() => {
      expect(mockReload).toHaveBeenCalledTimes(1);
    });
  });

  it("Bulk Delete cleans up the material samples deleted before a failure", async () => {
    mockDelete
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce({ response: { status: 403 } });
    const wrapper = mountWithAppContext(
      <DinaForm initialValues={{}}>
        <MaterialSampleListPage />
      </DinaForm>,
      testCtx
    );
    await waitForLoadingToDisappear();

    await userEvent.click(
      wrapper.getByRole("checkbox", { name: /check all/i })
    );
    await userEvent.click(
      wrapper.container.querySelector(".bulk-actions-dropdown button")!
    );
    await userEvent.click(
      wrapper.getByRole("button", { name: /delete selected/i })
    );
    await userEvent.click(wrapper.getByRole("button", { name: /yes/i }));

    // Only the first sample was deleted, so only its organisms are removed
    await waitFor(() => expect(mockDelete).toHaveBeenCalledTimes(2));
    expect(mockBulkDeleteResources.mock.calls).toEqual([
      [
        ["organism-1", "organism-2"],
        { apiBaseUrl: "/collection-api", resourceType: "organism" }
      ]
    ]);
  });

  it("Clears the checked rows when the selected groups change", async () => {
    mockPost.mockImplementation(async (path) => mockResponses[path]);
    const wrapper = mountWithAppContext(
      <DinaForm initialValues={{}}>
        <MaterialSampleListPage />
      </DinaForm>,
      testCtx
    );
    await waitForLoadingToDisappear();
    await wrapper.findByTestId("ReactTable");

    await userEvent.click(
      wrapper.getByRole("checkbox", { name: /check all/i })
    );
    await waitFor(() => {
      expect(
        wrapper.getByText(/matched records.*2 selected/i)
      ).toBeInTheDocument();
    });

    // Change the group to trigger the clearing of checked rows.
    act(() => {
      writeStorage("material-sample-list_groupStorage", ["cnc"]);
    });

    await waitFor(() => {
      expect(
        wrapper.getByText(/matched records.*0 selected/i)
      ).toBeInTheDocument();
    });
  });

  it("Keeps the checked rows when the page or sort changes", async () => {
    writeStorage("material-sample-list-last-used-page-size", 1);
    mockPost.mockImplementation(async (path) => mockResponses[path]);
    const wrapper = mountWithAppContext(
      <DinaForm initialValues={{}}>
        <MaterialSampleListPage />
      </DinaForm>,
      testCtx
    );
    await waitForLoadingToDisappear();
    await wrapper.findByTestId("ReactTable");

    await userEvent.click(
      wrapper.getByRole("checkbox", { name: /check all/i })
    );
    await waitFor(() => {
      expect(
        wrapper.getByText(/matched records.*2 selected/i)
      ).toBeInTheDocument();
    });

    const searchCountBeforePaging = mockPost.mock.calls.length;
    await userEvent.click(
      wrapper.container.querySelectorAll<HTMLElement>(".-next button")[0]
    );
    await waitFor(() => {
      expect(mockPost.mock.calls.length).toBeGreaterThan(
        searchCountBeforePaging
      );
    });

    const searchCountBeforeSorting = mockPost.mock.calls.length;
    await userEvent.click(
      wrapper
        .getByTestId("ReactTable")
        .querySelector<HTMLElement>("thead th.-cursor-pointer")!
    );
    await waitFor(() => {
      expect(mockPost.mock.calls.length).toBeGreaterThan(
        searchCountBeforeSorting
      );
    });

    await waitFor(() => {
      expect(
        wrapper.getByText(/matched records.*2 selected/i)
      ).toBeInTheDocument();
    });
  });

  it("Query URL with a managed attribute performs the search once the managed attribute is loaded", async () => {
    const managedAttribute = {
      id: "8504783b-cf16-4702-b2fe-88c2db2ee475",
      type: "controlled-vocabulary-item",
      name: "Field Number",
      key: "field_number",
      group: "other-group",
      vocabularyElementType: "STRING",
      acceptedValues: null
    };
    mockGet.mockImplementation(async (path, params) => {
      if (
        path === "collection-api/controlled-vocabulary-item" &&
        params?.filter?.uuid?.EQ === managedAttribute.id
      ) {
        return { data: [managedAttribute] };
      }
      return mockResponses[path] ?? { data: [] };
    });
    mockRouter.query = {
      queryTree: JSON.stringify({
        c: "a",
        p: [
          {
            f: "data.attributes.managedAttributes",
            o: "exactMatch",
            v: "F-043134",
            t: "managedAttribute",
            d: managedAttribute.id
          }
        ]
      })
    };

    try {
      mountWithAppContext(
        <DinaForm initialValues={{}}>
          <MaterialSampleListPage />
        </DinaForm>,
        testCtx
      );

      // Without any user interaction, a search including the managed attribute should be made.
      await waitFor(() => {
        const searchesWithManagedAttribute = mockPost.mock.calls.filter(
          ([path, query]) =>
            path === "search-api/search-ws/search" &&
            JSON.stringify(query).includes(
              "data.attributes.managedAttributes.field_number"
            )
        );
        expect(searchesWithManagedAttribute.length).toBeGreaterThan(0);
        expect(JSON.stringify(searchesWithManagedAttribute[0][1])).toContain(
          "F-043134"
        );
      });
    } finally {
      mockRouter.query = {};
      mockGet.mockImplementation(
        async (path) => mockResponses[path] ?? { data: [] }
      );
    }
  });

  it("Site geo-shape filter on collecting events searches the site index first and filters events by the site ids", async () => {
    const searchPath = "search-api/search-ws/search";
    const searchShape = [
      [
        [-76, 45],
        [-75, 45],
        [-75, 46],
        [-76, 46],
        [-76, 45]
      ]
    ];
    mockPost.mockReset();
    mockPost.mockImplementation(async (path, _query, config) => {
      if (
        path === searchPath &&
        config?.params?.indexName === "dina_site_index"
      ) {
        return {
          data: {
            hits: {
              total: { relation: "eq", value: 2 },
              hits: [
                { _source: { data: { id: "site-1" } } },
                { _source: { data: { id: "site-2" } } }
              ]
            }
          }
        };
      }
      return mockResponses[path];
    });
    mockRouter.query = {
      queryTree: JSON.stringify({
        c: "a",
        p: [
          {
            f: "included.attributes.siteGeom_site",
            o: "noOperator",
            v: JSON.stringify({ selectedOperator: "intersects", searchShape }),
            t: "geoShape"
          }
        ]
      })
    };

    try {
      mountWithAppContext(
        <DinaForm initialValues={{}}>
          <CollectingEventListPage />
        </DinaForm>,
        testCtx
      );

      await waitFor(() => {
        const searches = mockPost.mock.calls.filter(
          ([path]) => path === searchPath
        );
        const siteSearches = searches.filter(
          ([, , config]) => config?.params?.indexName === "dina_site_index"
        );
        const eventSearches = searches.filter(
          ([, query, config]) =>
            config?.params?.indexName === "dina_collecting_event_index" &&
            JSON.stringify(query).includes("data.relationships.site.data.id")
        );

        expect(siteSearches.length).toBeGreaterThan(0);
        expect(siteSearches[0][1].query).toEqual({
          geo_shape: {
            "data.attributes.siteGeom": {
              shape: { type: "polygon", coordinates: searchShape },
              relation: "intersects"
            }
          }
        });

        expect(eventSearches.length).toBeGreaterThan(0);
        const eventQuery = JSON.stringify(eventSearches[0][1]);
        expect(eventQuery).toContain(
          JSON.stringify({
            terms: { "data.relationships.site.data.id": ["site-1", "site-2"] }
          })
        );
        expect(eventQuery).not.toContain("siteGeom");
      });
    } finally {
      mockRouter.query = {};
      mockPost.mockImplementation(async (path) => mockResponses[path]);
    }
  });

  it("Ignores the response of an older search that arrives after a newer one", async () => {
    const searchPath = "search-api/search-ws/search";
    const managedAttribute = {
      id: "8504783b-cf16-4702-b2fe-88c2db2ee475",
      type: "controlled-vocabulary-item",
      name: "Field Number",
      key: "field_number",
      group: "other-group",
      vocabularyElementType: "STRING",
      acceptedValues: null
    };
    let searchCount = 0;
    mockPost.mockReset();
    mockPost.mockImplementation(async (path) => {
      if (path !== searchPath) {
        return mockResponses[path];
      }
      // The first (unfiltered) search is slow, so its response arrives after the filtered one.
      if (searchCount++ === 0) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        return mockResponses[searchPath];
      }
      return {
        data: { hits: { total: { relation: "eq", value: 0 }, hits: [] } }
      };
    });
    mockGet.mockImplementation(async (path, params) => {
      if (params?.filter?.uuid?.EQ === managedAttribute.id) {
        return { data: [managedAttribute] };
      }
      return mockResponses[path] ?? { data: [] };
    });
    mockRouter.query = {
      queryTree: JSON.stringify({
        c: "a",
        p: [
          {
            f: "data.attributes.managedAttributes",
            o: "exactMatch",
            v: "F-043134",
            t: "managedAttribute",
            d: managedAttribute.id
          }
        ]
      })
    };

    try {
      const wrapper = mountWithAppContext(
        <DinaForm initialValues={{}}>
          <MaterialSampleListPage />
        </DinaForm>,
        testCtx
      );
      await waitFor(() => expect(searchCount).toBeGreaterThan(1));
      await new Promise((resolve) => setTimeout(resolve, 800));

      expect(wrapper.queryByText("Sample 1")).not.toBeInTheDocument();
    } finally {
      mockRouter.query = {};
      mockPost.mockImplementation(async (path) => mockResponses[path]);
      mockGet.mockImplementation(
        async (path) => mockResponses[path] ?? { data: [] }
      );
    }
  });

  describe("QueryPage Tab Functionality", () => {
    const COLUMNS = [
      {
        id: "name",
        header: "Name",
        accessorKey: "name"
      }
    ];

    beforeEach(() => {
      jest.clearAllMocks();
      mockPost.mockImplementationOnce(async (path) => mockResponsesTabs[path]);
      localStorage.clear();
    });

    describe("Without Tabs", () => {
      it("Should render normal table when tabs are not provided", async () => {
        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-list"
              columns={COLUMNS as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        expect(component.queryByRole("tablist")).not.toBeInTheDocument();
        expect(component.getByTestId("ReactTable")).toBeInTheDocument();
      });

      it("Should not render tab navigation when tabs array is empty", async () => {
        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-list"
              columns={COLUMNS as any}
              tabs={[]}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        expect(component.queryByRole("tablist")).not.toBeInTheDocument();
        expect(component.getByTestId("ReactTable")).toBeInTheDocument();
      });
    });

    it("Should reset pagination when the stored page is outside the available results", async () => {
      const uniqueName = "test-invalid-page-offset";
      const pageOffsetKey = `${uniqueName}-last-used-page-offset`;

      writeStorage(pageOffsetKey, 50);

      mockPost.mockImplementation(
        async (path) => mockResponsesTabs[path] ?? { data: [] }
      );

      mountWithAppContext(
        <DinaForm initialValues={{}}>
          <QueryPage<TestResource>
            indexName="test_index"
            uniqueName={uniqueName}
            columns={COLUMNS as any}
          />
        </DinaForm>,
        testCtx
      );

      await waitForLoadingToDisappear();

      await waitFor(() => {
        expect(JSON.parse(localStorage.getItem(pageOffsetKey) ?? "null")).toBe(
          0
        );
      });

      await waitFor(() => {
        const searchRequests = mockPost.mock.calls.filter(
          ([path]) => path === "search-api/search-ws/search"
        );

        expect(searchRequests.length).toBeGreaterThanOrEqual(2);
        expect(searchRequests[0][1].from).toBe(50);
        expect(searchRequests.at(-1)?.[1].from).toBe(0);
      });
    });

    describe("Tab Rendering", () => {
      it("Should render all tabs when provided", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-tabs-list"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        expect(component.getByRole("tablist")).toBeInTheDocument();
        expect(
          component.getByRole("tab", { name: /list/i })
        ).toBeInTheDocument();
        expect(
          component.getByRole("tab", { name: /gallery/i })
        ).toBeInTheDocument();
      });

      it("Should render single tab", async () => {
        const tabs = [{ id: "tab1", labelKey: "listView", component: Tab1 }];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-single-tab-list"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        expect(component.getByRole("tablist")).toBeInTheDocument();
        expect(
          component.getByRole("tab", { name: /list/i })
        ).toBeInTheDocument();
        expect(component.getByTestId("tab-1-content")).toBeInTheDocument();
      });
    });

    describe("Default Tab Selection", () => {
      it("Should display first tab by default", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-default-first-tab"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        const firstTab = component.getByRole("tab", { name: /list/i });

        expect(firstTab).toHaveClass("react-tabs__tab--selected");
        expect(component.getByTestId("tab-1-content")).toBeInTheDocument();
        expect(
          component.queryByTestId("tab-2-content")
        ).not.toBeInTheDocument();
      });

      it("Should display specified default tab", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-default-tab2"
              columns={COLUMNS as any}
              tabs={tabs as any}
              defaultTab="tab2"
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        const secondTab = component.getByRole("tab", { name: /gallery/i });
        expect(secondTab).toHaveClass("react-tabs__tab--selected");
        expect(component.getByTestId("tab-2-content")).toBeInTheDocument();
        expect(
          component.queryByTestId("tab-1-content")
        ).not.toBeInTheDocument();
      });

      it("Should fall back to first tab if invalid default tab is specified", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-invalid-default-tab"
              columns={COLUMNS as any}
              tabs={tabs as any}
              defaultTab="invalid-tab"
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        const firstTab = component.getByRole("tab", { name: /list/i });

        expect(firstTab).toHaveClass("react-tabs__tab--selected");
        expect(component.getByTestId("tab-1-content")).toBeInTheDocument();
      });
    });

    describe("Tab Clicking", () => {
      it("Should switch to tab 2 when clicked", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-click-tab2"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        expect(component.getByTestId("tab-1-content")).toBeInTheDocument();

        const tab2Button = component.getByRole("tab", { name: /gallery/i });
        await userEvent.click(tab2Button);

        await waitFor(() => {
          expect(tab2Button).toHaveClass("react-tabs__tab--selected");
          expect(component.getByTestId("tab-2-content")).toBeInTheDocument();
          expect(
            component.queryByTestId("tab-1-content")
          ).not.toBeInTheDocument();
        });
      });

      it("Should switch between tabs multiple times", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-multiple-clicks"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        const tab2Button = component.getByRole("tab", { name: /gallery/i });
        await userEvent.click(tab2Button);

        await waitFor(() => {
          expect(component.getByTestId("tab-2-content")).toBeInTheDocument();
        });

        const tab1Button = component.getByRole("tab", { name: /list/i });
        await userEvent.click(tab1Button);

        await waitFor(() => {
          expect(component.getByTestId("tab-1-content")).toBeInTheDocument();
        });
      });
    });

    describe("Tab Props Passing", () => {
      it("Should pass data to tab component", async () => {
        const tabs = [{ id: "tab1", labelKey: "listView", component: Tab1 }];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-data-passing"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        expect(component.getByTestId("tab-1-content")).toHaveTextContent(
          "Tab 1 - 2 items"
        );
      });
    });

    describe("Tab Persistence", () => {
      it("Should persist selected tab in localStorage", async () => {
        const tabs = [
          { id: "tab1", labelKey: "listView", component: Tab1 },
          { id: "tab2", labelKey: "galleryView", component: Tab2 }
        ];

        const component = mountWithAppContext(
          <DinaForm initialValues={{}}>
            <QueryPage<TestResource>
              indexName="test_index"
              uniqueName="test-persistence"
              columns={COLUMNS as any}
              tabs={tabs as any}
            />
          </DinaForm>,
          testCtx
        );

        await waitForLoadingToDisappear();

        const tab2Button = component.getByRole("tab", { name: /gallery/i });
        await userEvent.click(tab2Button);

        await waitFor(() => {
          expect(component.getByTestId("tab-2-content")).toBeInTheDocument();
        });

        const storedTabIndex = localStorage.getItem(
          "test-persistence-active-tab-index"
        );
        expect(storedTabIndex).toBe("1");
      });
    });
  });
});
