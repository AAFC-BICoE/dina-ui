import { InputResource, KitsuResourceLink, PersistedResource } from "kitsu";
import { MaterialSampleForm, nextSampleInitialValues } from "../../..";
import {
  __resetUnsavedWarningState,
  mountWithAppContext,
  waitForLoadingToDisappear,
  clearAndType
} from "common-ui";
import {
  ASSOCIATIONS_COMPONENT_NAME,
  CITATIONS_COMPONENT_NAME,
  COLLECTING_EVENT_COMPONENT_NAME,
  MANAGED_ATTRIBUTES_COMPONENT_NAME,
  blankMaterialSample,
  CollectingEvent,
  FormTemplate,
  MaterialSample
} from "../../../../types/collection-api";
import { waitFor, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { useSearchWsCustomQuery } from "../../../../../common-ui/lib/search/useSearchWsCustomQuery";
import MaterialSampleEditPage from "@dina-ui/pages/collection/material-sample/edit";
import { useRouter } from "next/router";

// Mock out the dynamic component, which should only be rendered in the browser
jest.mock("next/dynamic", () => () => {
  return function MockDynamicComponent() {
    return <div>Mock dynamic component</div>;
  };
});

const routerPushMock = jest.fn();

// Mock the next router
jest.mock("next/router", () => ({
  useRouter: jest.fn()
}));

/**
 * Reusable mock block for tests that render components using `useSearchWsCustomQuery`.
 * Copy this block into other test files to avoid real search-ws API calls.
 */
jest.mock("../../../../../common-ui/lib/search/useSearchWsCustomQuery", () => {
  const actual = jest.requireActual(
    "../../../../../common-ui/lib/search/useSearchWsCustomQuery"
  );
  return {
    ...actual,
    useSearchWsCustomQuery: jest
      .fn()
      .mockReturnValue({ loading: false, response: { data: [] } })
  };
});

function mockUseSearchWsResults(data: unknown[] = []) {
  (useSearchWsCustomQuery as jest.Mock).mockReturnValue({
    loading: false,
    response: { data }
  });
}

function testCollectionEvent(): Partial<CollectingEvent> {
  return {
    startEventDateTime: "2021-04-13",
    verbatimEventDateTime: "2021-04-13",
    id: "1",
    type: "collecting-event",
    group: "test group",
    meta: {
      permissionsProvider: "GroupAuthorizationService",
      permissions: ["create", "update", "delete"]
    }
  };
}

function testCollectionEventWithGeographicalPlace(): Partial<CollectingEvent> {
  return {
    id: "2",
    type: "collecting-event",
    group: "test group",
    dwcCountry: "Canada",
    dwcStateProvince: "Ontario",
    geographicPlaceNameSourceDetail: {
      sourceUrl:
        "https://nominatim.openstreetmap.org/ui/details.html?osmtype=W&osmid=12345",
      selectedGeographicPlace: {
        id: "12345",
        element: "W",
        placeType: "building",
        name: "Test Building",
        shortId: 0,
        type: "place-section"
      },
      country: {
        code: "ca",
        name: "Canada"
      },
      recordedOn: "2022-03-02T17:41:53.968198Z",
      type: ""
    }
  };
}

function testCollectionEventWithPermissions(): Partial<CollectingEvent> {
  return {
    id: "3",
    type: "collecting-event",
    group: "test group",
    meta: {
      permissionsProvider: "GroupAuthorizationService",
      permissions: []
    },
    startEventDateTime: "2025-05-19"
  };
}

function testCollectionEventWithGeographicalPlaceCustomPlaceName(): Partial<CollectingEvent> {
  return {
    id: "4",
    type: "collecting-event",
    group: "test group",
    geographicPlaceNameSourceDetail: {
      sourceUrl:
        "https://nominatim.openstreetmap.org/ui/details.html?osmtype=W&osmid=12345",
      customGeographicPlace: "Custom Place Name",
      higherGeographicPlaces: [
        {
          id: "1",
          element: "W",
          placeType: "building",
          name: "Test Building 1"
        },
        {
          id: "2",
          element: "R",
          placeType: "building",
          name: "Test Building 2"
        }
      ],
      country: {
        code: "ca",
        name: "Canada"
      },
      recordedOn: "2022-03-02T17:41:53.968198Z",
      type: ""
    }
  };
}

function testCollectingEventWithManualGeographicPlace(): Partial<CollectingEvent> {
  return {
    id: "5",
    type: "collecting-event",
    group: "test group",
    dwcCountry: "Germany",
    dwcStateProvince: "Bavaria"
  };
}

function testCollectingEventWithExtensionValues(): Partial<CollectingEvent> {
  return {
    id: "6",
    type: "collecting-event",
    group: "test group",
    extensionValues: {
      mixs_water_v4: { alkalinity: "A1" }
    }
  };
}

function testCollectingEventWithMultipleExtensions(): Partial<CollectingEvent> {
  return {
    id: "7",
    type: "collecting-event",
    group: "test group",
    extensionValues: {
      mixs_water_v4: { alkalinity: "A1", ammonium: "A2" },
      mixs_plant_associated_v4: { air_temp_regm: "B1" }
    }
  };
}

function testMaterialSample(): InputResource<MaterialSample> {
  return {
    id: "1",
    type: "material-sample",
    group: "test group",
    materialSampleName: "my-sample-name",
    collectingEvent: {
      id: "1",
      type: "collecting-event"
    },
    attachment: [{ id: "attach-1", type: "metadata" }],
    ...blankMaterialSample()
  };
}

function testCopiedMaterialSample(): InputResource<MaterialSample> {
  return {
    id: "2",
    type: "material-sample",
    group: "test group",
    materialSampleName: "Sample1",
    collectingEvent: {
      id: "1",
      type: "collecting-event"
    },
    ...blankMaterialSample()
  };
}

function testMaterialSampleNoCollectingEvent(): InputResource<MaterialSample> {
  return {
    id: "1",
    type: "material-sample",
    group: "test group",
    materialSampleName: "my-sample-name",
    ...blankMaterialSample()
  };
}

const mockGeographicSearchResults = [
  {
    place_id: 342812712,
    licence:
      "Data © OpenStreetMap contributors, ODbL 1.0. http://osm.org/copyright",
    osm_type: "relation",
    osm_id: 4136816,
    lat: "45.4208777",
    lon: "-75.6901106",
    category: "boundary",
    type: "administrative",
    place_rank: 12,
    importance: 0.7151190250609533,
    addresstype: "city",
    name: "Ottawa",
    display_name: "Ottawa, Eastern Ontario, Ontario, Canada",
    address: {
      city: "Ottawa",
      state_district: "Eastern Ontario",
      state: "Ontario",
      "ISO3166-2-lvl4": "CA-ON",
      country: "Canada",
      country_code: "ca"
    },
    boundingbox: ["44.9617738", "45.5376502", "-76.3555857", "-75.2465783"]
  }
];

/**
 * A Form Template used to test "applying" a saved Form Template when creating a new Material
 * Sample: both the default value population (useMaterialSampleFormTemplateSelectState /
 * useMaterialSampleFormTemplateProps) and the field-visibility hiding (FieldWrapper's
 * disabledByFormTemplate) driven by the same FormTemplate resource.
 *
 * Deliberately mixes visible:true/visible:false on sibling fields within the same section
 * (e.g. expedition shown but site hidden) to prove per-field granularity works.
 */
const TEST_APPLY_FORM_TEMPLATE_ID = "test-apply-form-template-uuid";
const TEST_APPLY_FORM_TEMPLATE: PersistedResource<FormTemplate> = {
  id: TEST_APPLY_FORM_TEMPLATE_ID,
  type: "form-template",
  name: "Test Apply Form Template",
  group: "aafc",
  viewConfiguration: { type: "material-sample-form-template" } as any,
  components: [
    {
      name: MANAGED_ATTRIBUTES_COMPONENT_NAME,
      visible: true,
      order: 0,
      sections: [
        {
          name: "managed-attributes-section",
          visible: true,
          items: [
            {
              name: "managedAttributes",
              visible: true,
              defaultValue: { attribute_1: "default attribute 1 value" }
            },
            {
              name: "managedAttributesOrder",
              visible: true,
              defaultValue: ["attribute_1", "attribute_2"]
            }
          ]
        }
      ]
    },
    {
      name: COLLECTING_EVENT_COMPONENT_NAME,
      visible: true,
      order: 1,
      sections: [
        {
          name: "collecting-event-details",
          visible: true,
          items: [
            {
              name: "expedition",
              visible: true,
              defaultValue: {
                id: "expedition-1",
                type: "expedition",
                name: "Test Expedition"
              }
            },
            // Site is intentionally left hidden, to prove per-field granularity
            // within the same section as the (visible) expedition field above:
            { name: "site", visible: false }
          ]
        },
        {
          // Nothing in Georeferencing is checked: every field is hidden
          name: "georeferencing-section",
          visible: true,
          items: [
            {
              name: "geoReferenceAssertions[0].dwcDecimalLatitude",
              visible: false
            },
            {
              name: "geoReferenceAssertions[0].dwcDecimalLongitude",
              visible: false
            },
            { name: "geoReferenceAssertions", visible: false }
          ]
        }
      ]
    },
    {
      name: ASSOCIATIONS_COMPONENT_NAME,
      visible: true,
      order: 2,
      sections: [
        {
          name: "associations-material-sample-section",
          visible: true,
          items: [
            {
              name: "associations[0].associationType",
              visible: true,
              defaultValue: "host"
            },
            { name: "associations[0].associatedSample", visible: false },
            { name: "associations[0].remarks", visible: false }
          ]
        }
      ]
    },
    {
      name: CITATIONS_COMPONENT_NAME,
      visible: true,
      order: 3,
      sections: [
        {
          name: "citations-add-section",
          visible: true,
          items: [
            {
              name: "citation.title",
              visible: true,
              defaultValue: "Default Paper Title"
            },
            { name: "citation.doi", visible: false }
          ]
        }
      ]
    },
    {
      name: "material-sample-attachments-component",
      visible: true,
      order: 4,
      sections: [
        {
          name: "material-sample-attachments-sections",
          visible: true,
          items: [
            {
              name: "attachmentsConfig.allowNew",
              visible: true,
              defaultValue: true
            },
            {
              name: "attachmentsConfig.allowExisting",
              visible: true,
              defaultValue: false
            }
          ]
        }
      ]
    }
  ]
};

const mockGet = jest.fn<any, any>(async (path, params) => {
  switch (path) {
    case "collection-api/controlled-vocabulary-item":
      // Handle filter-based lookups used by useBulkManagedAttributes
      if (params?.filter?.key?.EQ || params?.filter?.key?.IN) {
        const keys = params.filter.key.EQ
          ? [params.filter.key.EQ]
          : params.filter.key.IN.split(",");
        return Promise.resolve({
          data: keys.map((key) => ({
            id: key.replace("attribute_", ""),
            key,
            name: `Attribute ${key.replace("attribute_", "")}`
          }))
        });
      }
      // return all for the multiselect dropdown
      return { data: [], meta: { totalResourceCount: 0 } };
    case "collection-api/collecting-event":
      return {
        data: [
          testCollectionEvent(),
          testCollectionEventWithGeographicalPlace()
        ]
      };
    case "collection-api/collecting-event/1?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return { data: testCollectionEvent() };
    case "collection-api/collecting-event/2?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return { data: testCollectionEventWithGeographicalPlace() };
    case "collection-api/collecting-event/3?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return { data: testCollectionEventWithPermissions() };
    case "collection-api/collecting-event/4?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return {
        data: testCollectionEventWithGeographicalPlaceCustomPlaceName()
      };
    case "collection-api/collecting-event/5?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return {
        data: testCollectingEventWithManualGeographicPlace()
      };
    case "collection-api/collecting-event/6?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return { data: testCollectingEventWithExtensionValues() };
    case "collection-api/collecting-event/7?include=collectors,attachment,collectionMethod,protocol,expedition,site":
      return { data: testCollectingEventWithMultipleExtensions() };
    case "collection-api/material-sample/1":
      return { data: testMaterialSample() };
    case "collection-api/material-sample/2":
      return { data: testCopiedMaterialSample() };
    case "collection-api/material-sample":
      return {
        data: [
          { id: "1", materialSampleName: "test name", type: "material-sample" }
        ]
      };
    case "user-api/group":
      return {
        data: [
          {
            id: "1",
            type: "group",
            name: "aafc",
            path: "/aafc",
            labels: { en: "AAFC", fr: "AAC" }
          }
        ]
      };
    case "agent-api/person":
      return {
        data: [
          {
            id: "person-2-uuid",
            type: "person",
            displayName: "Person 2"
          }
        ]
      };
    case "collection-api/collection":
      return {
        data: [
          {
            id: "collection-1-uuid",
            type: "collection",
            name: "Collection 1",
            code: "COLL",
            group: "test group"
          }
        ]
      };
    case `collection-api/form-template/${TEST_APPLY_FORM_TEMPLATE_ID}`:
      return { data: TEST_APPLY_FORM_TEMPLATE };
    default:
      return { data: [], meta: { totalResourceCount: 0 } };
  }
});

const mockSave = jest.fn<any, any>(async (saves) => {
  return saves.map((save) => {
    // Test duplicate name error:
    if (
      save.type === "material-sample" &&
      save.resource.materialSampleName === "test-duplicate-name" &&
      !save.resource.allowDuplicateName
    ) {
      throw new Error(
        "Data integrity violation: could not execute statement; SQL [n/a]; constraint [material_sample_name_unique]; nested exception is org.hibernate.exception.ConstraintViolationException: could not execute statement"
      );
    }
    return {
      ...save.resource,
      id: save.resource.id ?? "11111111-1111-1111-1111-111111111111"
    };
  });
});

const mockAxiosGet = jest.fn<any, any>(async () => ({
  data: { hits: { total: { value: 0 }, hits: [] } }
}));
const mockAxiosPost = jest.fn<any, any>(async () => ({
  data: { hits: { total: { value: 0 }, hits: [] } }
}));

const testCtx = {
  apiContext: {
    save: mockSave,
    apiClient: {
      get: mockGet,
      axios: {
        get: mockAxiosGet,
        post: mockAxiosPost
      }
    }
  }
} as any;

const mockOnSaved = jest.fn();

const mockFetchResponse = (data) => {
  return {
    json: jest.fn().mockResolvedValue(data),
    ok: true,
    status: 200
  };
};

describe("Material Sample Edit Page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSearchWsResults();

    window.fetch = jest
      .fn()
      .mockResolvedValue(mockFetchResponse(mockGeographicSearchResults));

    (useRouter as jest.Mock).mockReturnValue({
      query: {},
      push: routerPushMock,
      pathname: "/collection/material-sample/edit"
    });
  });

  it("Submits a new material-sample with a new CollectingEvent.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitFor(() => expect(wrapper.container).toBeInTheDocument());

    // Enable the collecting event section:
    const collectingEventToggle = wrapper.container.querySelectorAll(
      ".enable-collecting-event .react-switch-bg"
    );
    if (!collectingEventToggle) {
      throw new Error("Collecting event toggle needs to exist at this point.");
    }
    await userEvent.click(collectingEventToggle[0]);
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByLabelText(/verbatim event datetime/i)
      ).toBeInTheDocument()
    );

    await userEvent.type(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );
    await userEvent.type(
      wrapper.getByRole("textbox", { name: /verbatim event datetime/i }),
      "2019-12-21T16:00"
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));

    // Saves the Collecting Event and the Material Sample:
    expect(mockSave.mock.calls).toEqual([
      [
        // New collecting-event:
        [
          {
            resource: {
              dwcVerbatimCoordinateSystem: null,
              dwcVerbatimSRS: "WGS84 (EPSG:4326)",
              group: "aafc",
              geoReferenceAssertions: [
                {
                  isPrimary: true
                }
              ],
              verbatimEventDateTime: "2019-12-21T16:00",
              publiclyReleasable: false, // Default value
              type: "collecting-event"
            },
            type: "collecting-event"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ],
      [
        // New material-sample:
        [
          {
            resource: {
              relationships: {
                collectingEvent: {
                  data: {
                    id: "11111111-1111-1111-1111-111111111111",
                    type: "collecting-event"
                  }
                }
              },
              materialSampleName: "test-material-sample-id",
              publiclyReleasable: false, // Default value
              type: "material-sample"
            },
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Preserves an explicitly-selected Verbatim Coordinate System on a new CollectingEvent even when no coordinates are entered.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitFor(() => expect(wrapper.container).toBeInTheDocument());

    // Enable the collecting event section:
    const collectingEventToggle = wrapper.container.querySelectorAll(
      ".enable-collecting-event .react-switch-bg"
    );
    if (!collectingEventToggle) {
      throw new Error("Collecting event toggle needs to exist at this point.");
    }
    await userEvent.click(collectingEventToggle[0]);
    await waitForLoadingToDisappear();

    await userEvent.type(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    // Set the Verbatim Coordinate System without entering any verbatim
    // coordinates / latitude / longitude:
    const coordinateSystemField = wrapper.getByRole("textbox", {
      name: /verbatim coordinate system/i
    });
    await userEvent.clear(coordinateSystemField);
    await userEvent.click(coordinateSystemField);
    await userEvent.paste("Custom System");

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));

    // The explicitly-selected value should be submitted, not nulled out:
    const collectingEventSaveCall = mockSave.mock.calls[0][0][0];
    expect(
      collectingEventSaveCall.resource.dwcVerbatimCoordinateSystem
    ).toEqual("Custom System");
  });

  it("Shows a blank Verbatim Coordinate System by default on a new CollectingEvent.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitFor(() => expect(wrapper.container).toBeInTheDocument());

    // Enable the collecting event section:
    const collectingEventToggle = wrapper.container.querySelectorAll(
      ".enable-collecting-event .react-switch-bg"
    );
    if (!collectingEventToggle) {
      throw new Error("Collecting event toggle needs to exist at this point.");
    }
    await userEvent.click(collectingEventToggle[0]);
    await waitForLoadingToDisappear();

    // The field should be blank, not pre-filled with "decimal degrees":
    expect(
      wrapper.getByRole("textbox", { name: /verbatim coordinate system/i })
    ).toHaveDisplayValue("");

    await userEvent.type(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));

    // Nothing was selected, so no value should be submitted:
    const collectingEventSaveCall = mockSave.mock.calls[0][0][0];
    expect(
      collectingEventSaveCall.resource.dwcVerbatimCoordinateSystem
    ).toEqual(null);
  });

  it("Assigns a parent material sample and saves the relationship", async () => {
    // Mock the search-ws results to return a single parent sample option.
    mockUseSearchWsResults([
      {
        id: "parent-1",
        type: "material-sample",
        materialSampleName: "parent-sample-name"
      }
    ]);

    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );

    await waitFor(() => expect(wrapper.container).toBeInTheDocument());

    // Find the parent select field container and its combobox input.
    const parentField = wrapper.container.querySelector(
      ".parent-material-sample-field"
    );
    if (!parentField) {
      throw new Error("Parent select field not found in form.");
    }

    const combo = within(parentField as any).getByRole("combobox");

    // Open the dropdown and type to trigger the custom query (debounced in component).
    await userEvent.click(combo);
    await userEvent.type(combo, "parent");

    // Select the mocked parent option.
    // The search text is bolded within the label, so match on the whole option's text.
    const option = await within(parentField as any).findByText(
      (_content, element) =>
        !!element?.classList.contains("react-select__option") &&
        /parent-sample-name/i.test(element.textContent ?? "")
    );
    await userEvent.click(option);

    // Save the form.
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

    // Expect save to be called and include the parentMaterialSample relationship.
    await waitFor(() => expect(mockSave).toHaveBeenCalled());

    const firstCallSaves = mockSave.mock.calls[0][0];
    // The save payloads are arrays of save objects; find the material-sample save.
    const msSave = firstCallSaves.find(
      (s: any) => s.type === "material-sample"
    );
    expect(msSave).toBeDefined();
    expect(msSave.resource.parentMaterialSample).toBeDefined();
    expect(msSave.resource.parentMaterialSample.id).toEqual("parent-1");
  });

  it("Submits a new material-sample linked to an existing CollectingEvent.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitForLoadingToDisappear();

    // Enable the collecting event section:
    const collectingEventToggle = wrapper.container.querySelectorAll(
      ".enable-collecting-event .react-switch-bg"
    );
    if (!collectingEventToggle) {
      throw new Error("Collecting event toggle needs to exist at this point.");
    }
    await userEvent.click(collectingEventToggle[0]);
    await waitForLoadingToDisappear();

    // Click the link existing option instead of creating a new one.
    await userEvent.click(wrapper.getByRole("tab", { name: /link existing/i }));
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getAllByRole("button", { name: /select/i })[0]
      ).toBeInTheDocument()
    );

    await userEvent.type(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    // Select an existing collecting event.
    await userEvent.click(
      wrapper.getAllByRole("button", { name: /select/i })[0]
    );
    await waitFor(() =>
      expect(wrapper.getByRole("button", { name: /save/i })).toBeInTheDocument()
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

    // Saves the Collecting Event and the Material Sample:
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              type: "material-sample",
              publiclyReleasable: false,
              materialSampleName: "test-material-sample-id",
              relationships: {
                collectingEvent: {
                  data: {
                    id: "1",
                    type: "collecting-event"
                  }
                }
              }
            },
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Lets the collecting event tabs be changed with the arrow keys.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();
    await waitFor(() =>
      expect(
        wrapper.getByRole("tab", { name: /create new/i })
      ).toBeInTheDocument()
    );

    const createNewTab = wrapper.getByRole("tab", { name: /create new/i });
    await userEvent.click(createNewTab);
    await userEvent.keyboard("{ArrowRight}");

    const linkExistingTab = wrapper.getByRole("tab", {
      name: /link existing/i
    });
    await waitFor(() =>
      expect(linkExistingTab).toHaveAttribute("aria-selected", "true")
    );
    expect(linkExistingTab).toHaveFocus();
    // Only the selected tab is in the Tab order:
    expect(createNewTab).toHaveAttribute("tabindex", "-1");
  });

  it("Keeps the sidebar sub-links in sync with the collecting event cards on the page.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();
    await waitFor(() =>
      expect(
        wrapper.getByRole("tab", { name: /create new/i })
      ).toBeInTheDocument()
    );
    const identifiersLink = () =>
      wrapper.container.querySelector('.sub-nav-list a[href="#identifiers"]');

    await waitFor(() => expect(identifiersLink()).toBeInTheDocument());

    // Take the card out and put it back without React re-rendering the sidebar
    // (like a tab switch or async load elsewhere on the page):
    const card = document.getElementById("identifiers")!;
    const parent = card.parentNode!;
    const nextSibling = card.nextSibling;
    card.remove();
    await waitFor(() => expect(identifiersLink()).not.toBeInTheDocument());

    parent.insertBefore(card, nextSibling);
    await waitFor(() => expect(identifiersLink()).toBeInTheDocument());
  });

  it("Discards create-new collecting event changes and links to existing collecting event when toggled back.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByRole("tab", { name: /create new/i })
      ).toBeInTheDocument()
    );

    // Click "Create new" tab/button for a collecting event
    await userEvent.click(wrapper.getByRole("tab", { name: /create new/i }));
    await waitFor(() =>
      expect(
        wrapper.getByLabelText(/verbatim event datetime/i)
      ).toBeInTheDocument()
    );

    // Type some values into the create new form fields (2nd input since it's the create new form.)
    await userEvent.type(
      wrapper.getByLabelText(/verbatim event datetime/i),
      "2026-06-06T12:00"
    );

    // Switch back to the existing collecting event selection view
    const selectExistingButton = wrapper.getByRole("tab", {
      name: /linked collecting event/i
    });
    await userEvent.click(selectExistingButton);

    // Make an unrelated change to the material sample.
    await clearAndType(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    // Save the material sample form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

    // Verify that it only saves the material-sample linked to the *existing* collecting event
    // and ignores/discards the stale "2026-06-06T12:00" verbatimEventDateTime data.
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              type: "material-sample",
              id: "1",
              materialSampleName: "test-material-sample-id"
            },
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Collecting event exists already, create a new one and replace the collecting event link", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByRole("tab", { name: /create new/i })
      ).toBeInTheDocument()
    );

    // Click "Create new" tab/button for a collecting event
    await userEvent.click(wrapper.getByRole("tab", { name: /create new/i }));

    // Ensure the warning message is appearing to indiciate that this action will override the existing
    // collecting event link.
    expect(
      wrapper.getByText(
        /creating a new collecting event to link to this material sample will replace any currently linked collecting events upon saving\./i
      )
    ).toBeInTheDocument();

    // Enter a new collection number for this record.
    const collectionNumberField = wrapper.getAllByRole("textbox", {
      name: /collection number/i
    })[1];
    await clearAndType(collectionNumberField, "new collection number 123");

    // Save the material sample form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));

    // New collecting event should be created.
    // Then attach that new collecting event to the material sample, replacing the existing link.
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              dwcVerbatimCoordinateSystem: null,
              dwcVerbatimSRS: "WGS84 (EPSG:4326)",
              geoReferenceAssertions: [
                {
                  isPrimary: true
                }
              ],
              group: "aafc",
              publiclyReleasable: false,
              otherRecordNumbers: ["new collection number 123"],
              type: "collecting-event"
            },
            type: "collecting-event"
          }
        ],
        {
          apiBaseUrl: "/collection-api"
        }
      ],
      [
        [
          {
            resource: {
              relationships: {
                collectingEvent: {
                  data: {
                    id: "11111111-1111-1111-1111-111111111111",
                    type: "collecting-event"
                  }
                }
              },
              id: "1",
              type: "material-sample"
            },
            type: "material-sample"
          }
        ],
        {
          apiBaseUrl: "/collection-api"
        }
      ]
    ]);
  });

  it("Collecting event exists already, attach an existing one and replace the collecting event link", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByRole("tab", { name: /create new/i })
      ).toBeInTheDocument()
    );

    // Click "Link existing" tab/button for a collecting event
    await userEvent.click(wrapper.getByRole("tab", { name: /link existing/i }));
    await waitForLoadingToDisappear();

    // Click "Select" to attach that specific collecting event to this material sample.
    await userEvent.click(
      wrapper.getAllByRole("button", { name: /select/i })[1]
    );

    // Should see message indicating that it will replace the previously linked collecting event.
    await waitFor(() => {
      expect(
        wrapper.getByText(
          /the selected collecting event will replace the previously linked collecting event for this material sample when saved\./i
        )
      ).toBeInTheDocument();
    });

    // Should also be in read only mode:
    await waitFor(() => {
      expect(wrapper.getAllByText(/linked to/i)[0]).toBeInTheDocument();
    });

    // Save the material sample form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

    // Expect the collecting event to be linked to that collecting event selected.
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "1",
              relationships: {
                collectingEvent: {
                  data: {
                    id: "2",
                    type: "collecting-event"
                  }
                }
              },
              type: "material-sample"
            },
            type: "material-sample"
          }
        ],
        {
          apiBaseUrl: "/collection-api"
        }
      ]
    ]);
  });

  it("Edits an existing material-sample", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    const editAllVerbatimEventDateTime = wrapper.getAllByRole("textbox", {
      name: /verbatim event datetime/i
    })[0];
    await waitFor(() =>
      expect(editAllVerbatimEventDateTime).toHaveDisplayValue("2021-04-13")
    );

    // Existing CollectingEvent should show up:
    expect(editAllVerbatimEventDateTime).toHaveDisplayValue("2021-04-13");

    // Update the Primary ID.
    await clearAndType(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "1",
              type: "material-sample",
              materialSampleName: "test-material-sample-id"
            },
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Edits an existing material sample to add a collecting event", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSampleNoCollectingEvent()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() => expect(wrapper.container).toBeInTheDocument());

    // Enable the collecting event section:
    const collectingEventToggle = wrapper.container.querySelectorAll(
      ".enable-collecting-event .react-switch-bg"
    );
    if (!collectingEventToggle) {
      throw new Error("Collecting event toggle needs to exist at this point.");
    }
    await userEvent.click(collectingEventToggle[0]);
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByRole("textbox", { name: /verbatim event datetime/i })
      ).toBeInTheDocument()
    );

    // Set the new Collecting Event's verbatimEventDateTime:
    await userEvent.type(
      wrapper.getByRole("textbox", { name: /verbatim event datetime/i }),
      "2019-12-21T16:00"
    );
    await clearAndType(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));

    // Saves the Collecting Event and the Material Sample:
    expect(mockSave.mock.calls).toEqual([
      [
        // New collecting-event created:
        [
          {
            resource: {
              group: "aafc",
              dwcVerbatimCoordinateSystem: null,
              dwcVerbatimSRS: "WGS84 (EPSG:4326)",
              geoReferenceAssertions: [
                {
                  isPrimary: true
                }
              ],
              verbatimEventDateTime: "2019-12-21T16:00",
              publiclyReleasable: false, // Default Value
              type: "collecting-event"
            },
            type: "collecting-event"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ],
      [
        // Existing material-sample updated:
        [
          {
            resource: {
              relationships: {
                collectingEvent: {
                  data: {
                    id: "11111111-1111-1111-1111-111111111111",
                    type: "collecting-event"
                  }
                }
              },
              id: "1",
              materialSampleName: "test-material-sample-id",
              type: "material-sample"
            },
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Lets you unlink the attached Collecting Event.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={testMaterialSample()}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getAllByRole("textbox", { name: /verbatim event datetime/i })[0]
      ).toHaveDisplayValue("2021-04-13")
    );

    // Existing CollectingEvent should show up:
    expect(
      wrapper.getAllByRole("textbox", { name: /verbatim event datetime/i })[0]
    ).toHaveDisplayValue("2021-04-13");

    // Remove the existing Collecting Event.
    await userEvent.click(wrapper.getByRole("button", { name: /unlink/i }));

    // Are you sure?
    expect(
      wrapper.getByText(/unlink collecting events\?/i)
    ).toBeInTheDocument();
    await userEvent.click(wrapper.getByRole("button", { name: /yes/i }));

    // Message to indicating that the collecting event will be unlinked.
    expect(
      wrapper.getByText(
        /collecting event\(s\) will be unlinked from the material samples when the form is saved\./i
      )
    ).toBeInTheDocument();

    // Save
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

    // Expect the network request to unlink the record.
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "1",
              relationships: {
                collectingEvent: {
                  data: null
                }
              },
              type: "material-sample"
            },
            type: "material-sample"
          }
        ],
        {
          apiBaseUrl: "/collection-api"
        }
      ]
    ]);
  });

  it("Saves the attached Collecting Event's remaining field extensions when one field is removed.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          ...testMaterialSample(),
          collectingEvent: { id: "7", type: "collecting-event" }
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await wrapper.findAllByRole("button", { name: /remove extension/i });
    const extensionSection = within(
      wrapper.container.querySelector<HTMLElement>(
        "#collectingEventFieldExtensions"
      )!
    );
    await userEvent.click(
      extensionSection.getAllByRole("button", { name: /^remove$/i })[0]
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockOnSaved).toHaveBeenCalledTimes(1));

    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "7",
              type: "collecting-event",
              extensionValues: {
                mixs_water_v4: { ammonium: "A2" },
                mixs_plant_associated_v4: { air_temp_regm: "B1" }
              }
            },
            type: "collecting-event"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Saves the attached Collecting Event's remaining field extensions when one extension is removed.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          ...testMaterialSample(),
          collectingEvent: { id: "7", type: "collecting-event" }
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await userEvent.click(
      (
        await wrapper.findAllByRole("button", { name: /remove extension/i })
      )[1]
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockOnSaved).toHaveBeenCalledTimes(1));

    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "7",
              type: "collecting-event",
              extensionValues: {
                mixs_water_v4: { alkalinity: "A1", ammonium: "A2" }
              }
            },
            type: "collecting-event"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Saves the attached Collecting Event when its last field extension is removed.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          ...testMaterialSample(),
          collectingEvent: { id: "6", type: "collecting-event" }
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await userEvent.click(
      await wrapper.findByRole("button", { name: /remove extension/i })
    );
    await waitFor(() =>
      expect(
        wrapper.queryByRole("button", { name: /remove extension/i })
      ).not.toBeInTheDocument()
    );

    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockOnSaved).toHaveBeenCalledTimes(1));

    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "6",
              type: "collecting-event",
              extensionValues: {}
            },
            type: "collecting-event"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Renders an existing Material Sample with the Preparations section enabled.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          materialSampleName: "test-ms",
          preparationType: {
            id: "65765",
            type: "preparation-type",
            name: "test-prep-type"
          } as KitsuResourceLink
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelector(".enable-catalogue-info input")
      ).toHaveAttribute("aria-checked", "true")
    );

    // Preparations are enabled:
    expect(
      wrapper.container.querySelector(".enable-catalogue-info input")
    ).toHaveAttribute("aria-checked", "true");
  });

  it("Renders an existing Material Sample with the Storage section enabled.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          materialSampleName: "test-ms",
          storageUnitUsage: {
            id: "76575",
            type: "storage-unit-usage"
          } as KitsuResourceLink
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() => {
      expect(
        wrapper.container.querySelector(".enable-storage input")
      ).toHaveAttribute("aria-checked", "true");
      expect(
        wrapper.getByRole("heading", { name: /storage/i })
      ).toBeInTheDocument();
    });

    // Storage is enabled:
    expect(
      wrapper.container.querySelector(".enable-storage input")
    ).toHaveAttribute("aria-checked", "true");
    expect(
      wrapper.getByRole("heading", { name: /storage/i })
    ).toBeInTheDocument();
  });

  it("Renders an existing Material Sample with the Organisms section enabled.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          materialSampleName: "test-ms",
          organism: [
            {
              type: "organism",
              determination: [
                { verbatimScientificName: "test verbatim scientific name" }
              ]
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelector(".enable-organisms input")
      ).toHaveAttribute("aria-checked", "true")
    );

    // Determinations are enabled:
    expect(
      wrapper.container.querySelector(".enable-organisms input")
    ).toHaveAttribute("aria-checked", "true");
    expect(
      wrapper.getByRole("heading", { name: /organisms/i })
    ).toBeInTheDocument();
  });

  it("Renders an existing Material Sample with the Association section enabled.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          materialSampleName: "test-ms",
          associations: [
            {
              type: "association",
              associatedSample: { id: "1", type: "material-sample" },
              sample: { id: "333", type: "material-sample" },
              associationType: "host",
              id: "assocation-1"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelector(".enable-associations input")
      ).toHaveAttribute("aria-checked", "true")
    );

    // Associations are enabled:
    expect(
      wrapper.container.querySelector(".enable-associations input")
    ).toHaveAttribute("aria-checked", "true");
    expect(
      wrapper.getByRole("heading", { name: /associations/i })
    ).toBeInTheDocument();
  });

  it("Save association with uuid mapped correctly for saving.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          ...testMaterialSample(),
          id: "333",
          materialSampleName: "test-ms",
          associations: [
            {
              type: "association",
              associatedSample: {
                id: "1",
                type: "material-sample",
                materialSampleName: "My sample name"
              },
              sample: { id: "333", type: "material-sample" },
              associationType: "host",
              id: "assocation-1"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByRole("link", { name: /my sample name/i })
      ).toBeInTheDocument()
    );

    // Expect to the associated sample:
    expect(
      wrapper.getByRole("link", { name: /my sample name/i })
    ).toBeInTheDocument();

    // Change the remark text.
    await userEvent.type(
      wrapper.getAllByRole("textbox", { name: /remarks/i })[4],
      "New Remark"
    );

    // Save
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

    // Saves the Material Sample:
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: {
              id: "assocation-1",
              type: "association",
              associationType: "host",
              remarks: "New Remark",
              relationships: {
                associatedSample: {
                  data: { id: "1", type: "material-sample" }
                },
                sample: {
                  data: { id: "333", type: "material-sample" }
                }
              }
            },
            type: "association"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Renders an existing Material Sample with all toggleable data components disabled.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          materialSampleName: "test-ms",
          attachment: [],
          organism: []
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );

    // Data components are disabled:
    await waitFor(() => {
      expect(
        wrapper.container.querySelector(".enable-collecting-event input")
      ).toHaveAttribute("aria-checked", "false");
      expect(
        wrapper.container.querySelector(".enable-organisms input")
      ).toHaveAttribute("aria-checked", "false");
      expect(
        wrapper.container.querySelector(".enable-storage input")
      ).toHaveAttribute("aria-checked", "false");
      expect(
        wrapper.container.querySelector(".enable-scheduled-actions input")
      ).toHaveAttribute("aria-checked", "false");
      expect(
        wrapper.container.querySelector(".enable-restrictions input")
      ).toHaveAttribute("aria-checked", "false");
      expect(
        wrapper.container.querySelector(".enable-associations input")
      ).toHaveAttribute("aria-checked", "false");
    });
  });

  it("Renders an existing Material Sample with the managed attribute when there is selected attribute with assinged value", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          ...testMaterialSample(),
          id: "333",
          materialSampleName: "test-ms",
          managedAttributes: {
            test_attr: "do the test"
          }
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );

    await waitFor(() => {
      expect(
        wrapper.getByRole("button", { name: /save/i })
      ).toBeInTheDocument();
    });

    // Save
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

    // Nothing has changed, no requests expected.
    await waitFor(() => {
      expect(mockSave.mock.calls).toEqual([]);
    });
  });

  it("Submits a new Material Sample with 3 Determinations.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );

    // Set the group:
    await waitFor(() =>
      expect(
        wrapper.getByRole("combobox", { name: /group select\.\.\./i })
      ).toBeInTheDocument()
    );

    // Wait for a moment before clicking for stability.
    await new Promise((resolve) => setTimeout(resolve, 50));

    await userEvent.click(
      wrapper.getByRole("combobox", { name: /group select\.\.\./i })
    );

    // Select the option.
    await waitFor(() =>
      expect(wrapper.getByRole("option", { name: /aafc/i })).toBeInTheDocument()
    );
    await userEvent.click(wrapper.getByRole("option", { name: /aafc/i }));

    // Set the Primary ID.
    await userEvent.type(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-material-sample-id"
    );

    // Enable the Organisms form section:
    const organismToggle = wrapper.container.querySelectorAll(
      ".enable-organisms .react-switch-bg"
    );
    if (!organismToggle) {
      throw new Error("organism toggle needs to exist at this point.");
    }
    await userEvent.click(organismToggle[0]);
    await waitFor(() =>
      expect(
        wrapper.getByRole("button", { name: /add new determination/i })
      ).toBeInTheDocument()
    );

    // Add a determination:
    await userEvent.click(
      wrapper.getByRole("button", { name: /add new determination/i })
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("textbox", {
          name: /verbatim scientific name/i
        })
      ).toBeInTheDocument()
    );

    async function fillOutDetermination(num: number) {
      await userEvent.type(
        wrapper.getByRole("textbox", {
          name: /verbatim scientific name/i
        }),
        `test-name-${num}`
      );
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /verbatim determiner/i }),
        `test-agent-${num}`
      );
    }

    // Enter the first determination:
    await fillOutDetermination(1);

    // Enter the second determination:
    await waitFor(() => wrapper.getByTestId("add-another-button"));
    await userEvent.click(wrapper.getByTestId("add-another-button"));
    await fillOutDetermination(2);

    // Enter the third determination:
    await waitFor(() => wrapper.getByTestId("add-another-button"));
    await userEvent.click(wrapper.getByTestId("add-another-button"));
    await fillOutDetermination(3);

    await waitFor(() => wrapper.getByRole("button", { name: /save/i }));
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockOnSaved).toHaveBeenCalled());

    // Saves the Material Sample:
    expect(mockSave.mock.calls).toEqual([
      // First submits the organism in one transaction:
      [
        [
          {
            resource: {
              determination: [
                {
                  verbatimDeterminer: "test-agent-1",
                  verbatimScientificName: "test-name-1"
                },
                {
                  verbatimDeterminer: "test-agent-2",
                  verbatimScientificName: "test-name-2"
                },
                {
                  verbatimDeterminer: "test-agent-3",
                  verbatimScientificName: "test-name-3"
                }
              ],
              // The organism should get the same group as the Material Sample:
              group: "aafc",
              type: "organism"
            },
            type: "organism"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ],
      // Submits the sample with the linked organism:
      [
        [
          {
            resource: expect.objectContaining({
              group: "aafc",
              relationships: expect.objectContaining({
                organism: {
                  data: [
                    {
                      id: "11111111-1111-1111-1111-111111111111",
                      type: "organism"
                    }
                  ]
                }
              }),
              type: "material-sample"
            }),
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Creates the next material sample based on the original sample's values.", () => {
    expect(
      nextSampleInitialValues({
        id: "123",
        type: "material-sample",
        createdBy: "Mat",
        createdOn: "2020-05-04",
        materialSampleName: "MY-SAMPLE-001"
      })
    ).toEqual({
      // Omits id/createdBy/createdOn, increments the name:
      initialValues: {
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-002"
      },
      notCopiedOverWarnings: []
    });

    expect(
      nextSampleInitialValues({
        id: "123",
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-9"
      })
    ).toEqual({
      // Increments the name:
      initialValues: {
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-10"
      },
      notCopiedOverWarnings: []
    });

    expect(
      nextSampleInitialValues({
        id: "123",
        type: "material-sample",
        materialSampleName: "1-MY-SAMPLE"
      })
    ).toEqual({
      // No way to increment the name, so it becomes blank:
      initialValues: {
        type: "material-sample",
        materialSampleName: ""
      },
      notCopiedOverWarnings: []
    });

    // Organisms should not be linked to multiple Samples.
    // Instead create new organisms with the same values by omitting the IDs:
    expect(
      nextSampleInitialValues({
        id: "123",
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-100",
        organism: [
          { id: "organism-1", type: "organism", lifeStage: "test lifestage 1" },
          { id: "organism-2", type: "organism", lifeStage: "test lifestage 2" }
        ]
      })
    ).toEqual({
      initialValues: {
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-101",
        // The original organism IDs should be omitted:
        organism: [
          { type: "organism", lifeStage: "test lifestage 1" },
          { type: "organism", lifeStage: "test lifestage 2" }
        ]
      },
      notCopiedOverWarnings: []
    });
  });

  it("Creates the next material sample and provides a warning if they wish to duplicate storage unit usage", async () => {
    expect(
      nextSampleInitialValues({
        id: "123",
        type: "material-sample",
        createdBy: "Mat",
        createdOn: "2020-05-04",
        materialSampleName: "MY-SAMPLE-001",
        storageUnit: {
          id: "f50d2f5f-45fa-4893-b68f-f88960dd271a",
          type: "storage-unit",
          group: "aafc",
          isGeneric: false,
          name: "test"
        },
        storageUnitUsage: {
          id: "b9fb78e1-d9d1-45ae-aeac-e52f2e20d63e",
          type: "storage-unit-usage"
        }
      })
    ).toEqual({
      // storage unit and storage unit usage should not automatically provided, warning provided:
      initialValues: {
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-002",
        storageUnit: undefined,
        storageUnitUsage: undefined
      },
      notCopiedOverWarnings: [
        {
          componentName: "Storage",
          duplicateAnyway: expect.anything()
        }
      ]
    });
  });

  it("Creates the next material sample and provides a warning if they wish to duplicate attachments", async () => {
    expect(
      nextSampleInitialValues({
        id: "123",
        type: "material-sample",
        createdBy: "Mat",
        createdOn: "2020-05-04",
        materialSampleName: "MY-SAMPLE-001",
        attachment: [
          {
            id: "a9b7c797-ab76-4e5d-98da-45c7415c7aea",
            type: "metadata"
          },
          {
            id: "6f679c58-468d-45af-95bb-d87f90768831",
            type: "metadata"
          }
        ]
      })
    ).toEqual({
      // attachments should not automatically provided, warning provided:
      initialValues: {
        type: "material-sample",
        materialSampleName: "MY-SAMPLE-002",
        attachment: undefined
      },
      notCopiedOverWarnings: [
        {
          componentName: "Attachment",
          duplicateAnyway: expect.anything()
        }
      ]
    });
  });

  it("Submits a new Material Sample with a duplicate sample name: Shows an error", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("textbox", { name: /primary id/i })
      ).toBeInTheDocument()
    );

    // Update the Primary ID.
    await userEvent.type(
      wrapper.getByRole("textbox", { name: /primary id/i }),
      "test-duplicate-name"
    );

    // Attempt to save, error should be displayed.
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitForLoadingToDisappear();

    await waitFor(() =>
      expect(
        wrapper.getByText(/1 : primary id \- duplicate primary id found/i)
      ).toBeInTheDocument()
    );

    // Expect red outline around Primary ID.
    expect(wrapper.getByRole("textbox", { name: /primary id/i })).toHaveClass(
      "is-invalid"
    );
    expect(
      wrapper.getByText(/1 : primary id \- duplicate primary id found/i)
    ).toBeInTheDocument();

    // You should not be able to submit the form until this error is resolved:
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(mockOnSaved).toHaveBeenCalledTimes(0));

    // Click the "allow" button:
    await userEvent.click(
      wrapper.getByRole("button", { name: /allow duplicate/i })
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("textbox", { name: /primary id/i })
      ).not.toHaveClass("is-invalid")
    );

    expect(
      wrapper.getByRole("textbox", { name: /primary id/i })
    ).not.toHaveClass("is-invalid");

    // Submit the form with no errors:
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockOnSaved).lastCalledWith("11111111-1111-1111-1111-111111111111")
    );

    // Form submitted successfully:
    expect(mockOnSaved).lastCalledWith("11111111-1111-1111-1111-111111111111");
  });

  it("Add the associated sample selected from search result list to a new association.", async () => {
    // Mount a new material sample with no values
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelectorAll(
          ".enable-associations .react-switch-bg"
        )[0]
      ).toBeInTheDocument()
    );

    // Enable association:
    const associationToggle = wrapper.container.querySelectorAll(
      ".enable-associations .react-switch-bg"
    );
    if (!associationToggle) {
      throw new Error("Association toggle needs to exist at this point.");
    }
    await userEvent.click(associationToggle[0]);
    await waitFor(() =>
      expect(
        wrapper.getByRole("button", { name: /search\.\.\./i })
      ).toBeInTheDocument()
    );

    // Click the search button to find from a material sample list
    await userEvent.click(
      wrapper.getByRole("button", { name: /search\.\.\./i })
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("link", { name: /test name/i })
      ).toBeInTheDocument()
    );

    // Search table is shown:
    expect(
      wrapper.getByRole("link", { name: /test name/i })
    ).toBeInTheDocument();

    // Select one sample from search result list
    await userEvent.click(wrapper.getByRole("button", { name: /select/i }));
    await waitForLoadingToDisappear();

    // Test name should be displayed.
    await waitFor(() => {
      expect(
        wrapper.getByRole("link", { name: /test name/i })
      ).toBeInTheDocument();
    });
  });

  it("Validates that associations require an associated sample and association type before saving.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelectorAll(
          ".enable-associations .react-switch-bg"
        )[0]
      ).toBeInTheDocument()
    );

    // Enable association:
    const associationToggle = wrapper.container.querySelectorAll(
      ".enable-associations .react-switch-bg"
    );
    if (!associationToggle) {
      throw new Error("Association toggle needs to exist at this point.");
    }
    await userEvent.click(associationToggle[0]);
    await waitFor(() =>
      expect(
        wrapper.getByRole("button", { name: /search\.\.\./i })
      ).toBeInTheDocument()
    );

    // Add some remarks.
    const tabpanel = wrapper.getByRole("tabpanel");
    const remarkTextbox = within(tabpanel).getByRole("textbox", {
      name: /remarks/i
    });
    await userEvent.type(remarkTextbox, "Remarks Test");

    // Leave the other required fields blank.

    // Attempt to save without filling in required fields:
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitForLoadingToDisappear();

    // Both required field errors should be displayed:
    await waitFor(() => {
      expect(
        wrapper.getAllByText(/required field/i).length
      ).toBeGreaterThanOrEqual(2);
    });

    // No save should have been made:
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("Lets you add an organism to an existing Material Sample", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms"
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelectorAll(
          ".enable-organisms .react-switch-bg"
        )[0]
      ).toBeInTheDocument()
    );

    // Enable the Organisms form section:
    const organismToggle = wrapper.container.querySelectorAll(
      ".enable-organisms .react-switch-bg"
    );
    if (!organismToggle) {
      throw new Error("organism toggle needs to exist at this point.");
    }
    await userEvent.click(organismToggle[0]);
    await waitFor(() =>
      expect(
        wrapper.getByRole("textbox", { name: /life stage/i })
      ).toBeInTheDocument()
    );

    // Update the lifestage.
    await userEvent.type(
      wrapper.getByRole("textbox", { name: /life stage/i }),
      "test lifestage"
    );

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          [
            {
              resource: {
                // The group is copied from the sample:
                group: "test-group",
                lifeStage: "test lifestage",
                type: "organism"
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    data: [
                      {
                        id: "11111111-1111-1111-1111-111111111111",
                        type: "organism"
                      }
                    ]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );

    expect(mockSave.mock.calls).toEqual([
      // Separate transaction to add the organism:
      [
        [
          {
            resource: {
              // The group is copied from the sample:
              group: "test-group",
              lifeStage: "test lifestage",
              type: "organism"
            },
            type: "organism"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ],
      // Submits the sample:
      [
        [
          {
            resource: expect.objectContaining({
              id: "333",
              relationships: expect.objectContaining({
                organism: {
                  data: [
                    {
                      id: "11111111-1111-1111-1111-111111111111",
                      type: "organism"
                    }
                  ]
                }
              }),
              type: "material-sample"
            }),
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Removes linked organisms when you decrease the Organism Quantity and then submit.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 3 organisms:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group"
            },
            {
              type: "organism",
              id: "organism-2",
              lifeStage: "lifestage 2",
              group: "test-group"
            },
            {
              type: "organism",
              id: "organism-3",
              lifeStage: "lifestage 3",
              group: "test-group"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("heading", { name: /organisms/i })
      ).toBeInTheDocument()
    );

    // Expect the 3 organisms to be present based on the lifestage in the tables.
    await waitFor(() => {
      expect(
        wrapper.getByRole("cell", { name: /lifestage 1/i })
      ).toBeInTheDocument();
      expect(
        wrapper.getByRole("cell", { name: /lifestage 2/i })
      ).toBeInTheDocument();
      expect(
        wrapper.getByRole("cell", { name: /lifestage 3/i })
      ).toBeInTheDocument();
    });

    // Expand all organism sections:
    const expandButtons =
      wrapper.container.querySelectorAll(".expand-organism");
    if (!expandButtons || expandButtons.length !== 3) {
      throw new Error("Missing 3 expand buttons in the organism section.");
    }
    expandButtons.forEach(async (button) => {
      await userEvent.click(button);
    });

    // Edit the 3rd organism and leave the 2nd one alone to make sure new and old data is being removed:
    await waitFor(() => {
      expect(
        wrapper.getAllByRole("textbox", {
          name: /life stage/i
        })[2]
      ).toBeInTheDocument();
    });
    const lastLifestageField = wrapper.getAllByRole("textbox", {
      name: /life stage/i
    })[2];
    await clearAndType(lastLifestageField, "This should be removed...");

    // Reduce the organisms to 1:
    await clearAndType(
      wrapper.getByRole("spinbutton", { name: /organisms quantity/i }),
      "1"
    );

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          [
            // Only the first organism is kept:
            {
              resource: {
                id: "organism-1",
                group: "test-group",
                lifeStage: "lifestage 1",
                type: "organism"
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    data: [
                      {
                        id: "organism-1",
                        type: "organism"
                      }
                    ]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Lets you remove an organism with the Remove button.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 2 organisms:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group"
            },
            {
              type: "organism",
              id: "organism-2",
              lifeStage: "lifestage 2",
              group: "test-group"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("heading", { name: /organisms/i })
      ).toBeInTheDocument()
    );
    expect(
      wrapper.getByRole("heading", { name: /organisms/i })
    ).toBeInTheDocument();

    // Initially has 2 organisms:
    expect(
      wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
    ).toHaveDisplayValue("2");

    // Remove the first organism:
    await userEvent.click(
      wrapper.getAllByRole("button", { name: /remove organism/i })[0]
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
      ).toHaveDisplayValue("1")
    );

    // The quantity input is updated:
    expect(
      wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
    ).toHaveDisplayValue("1");

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          // Saves only 1 organism (the second one):
          [
            {
              resource: {
                group: "test-group",
                id: "organism-2",
                lifeStage: "lifestage 2",
                type: "organism"
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    // Only 1 organism linked now:
                    data: [
                      {
                        id: "organism-2",
                        type: "organism"
                      }
                    ]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Lets you remove all organisms by setting the quantity to 0.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 1 organism:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
      ).toBeInTheDocument()
    );

    const organismQuantity = wrapper.getByRole("spinbutton", {
      name: /organisms quantity/i
    });

    // Initially has 1 organism:
    expect(organismQuantity).toHaveDisplayValue("1");

    // Set to 0.
    await clearAndType(organismQuantity, "0");

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          [
            {
              resource: expect.objectContaining({
                relationships: expect.objectContaining({
                  organism: { data: [] }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );

    // Saves the Material Sample with no organisms:
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: expect.objectContaining({
              relationships: expect.objectContaining({
                organism: { data: [] }
              }),
              type: "material-sample"
            }),
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Lets you remove all organisms by clearing the Quantity field.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 1 organism:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
      ).toBeInTheDocument()
    );

    const organismQuantity = wrapper.getByRole("spinbutton", {
      name: /organisms quantity/i
    });

    // Initially has 1 organism:
    expect(organismQuantity).toHaveDisplayValue("1");

    // Clear the Quantity field:
    await userEvent.clear(organismQuantity);

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          [
            {
              resource: expect.objectContaining({
                relationships: expect.objectContaining({
                  organism: { data: [] }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );

    // Saves the Material Sample with no organisms:
    expect(mockSave.mock.calls).toEqual([
      [
        [
          {
            resource: expect.objectContaining({
              relationships: expect.objectContaining({
                organism: { data: [] }
              }),
              type: "material-sample"
            }),
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Lets you add multiple of the SAME Organism by leaving the 'Organisms Individual Entry' toggle off and increasing the Quantity.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 1 organism:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
      ).toBeInTheDocument()
    );

    const organismQuantity = wrapper.getByRole("spinbutton", {
      name: /organisms quantity/i
    });

    // Initially has 1 organism:
    expect(organismQuantity).toHaveDisplayValue("1");

    // Change it to 3.
    await clearAndType(organismQuantity, "3");

    // Update the life stage.
    await clearAndType(
      wrapper.getByRole("textbox", { name: /life stage/i }),
      "common-life-stage"
    );

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          // In the first API call, the 3 organisms are saved:
          [
            // This is the initial existing organism with an ID from the form's initial values:
            {
              resource: {
                group: "test-group",
                id: "organism-1",
                lifeStage: "common-life-stage",
                type: "organism"
              },
              type: "organism"
            },
            // New organism which is a copy of Organism #1:
            {
              resource: {
                group: "test-group",
                lifeStage: "common-life-stage",
                type: "organism"
              },
              type: "organism"
            },
            // New organism which is a copy of Organism #1:
            {
              resource: {
                group: "test-group",
                lifeStage: "common-life-stage",
                type: "organism"
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    // The first organism is kept, and 2 more copies are added:
                    data: [
                      {
                        id: "organism-1",
                        type: "organism"
                      },
                      {
                        id: "11111111-1111-1111-1111-111111111111",
                        type: "organism"
                      },
                      {
                        id: "11111111-1111-1111-1111-111111111111",
                        type: "organism"
                      }
                    ]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Lets you edit one of multiple DIFFERENT existing attached organisms.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 3 DIFFERENT organisms:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group"
            },
            {
              type: "organism",
              id: "organism-2",
              lifeStage: "lifestage 2",
              group: "test-group"
            },
            {
              type: "organism",
              id: "organism-3",
              lifeStage: "lifestage 3",
              group: "test-group"
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await wrapper.findByRole("spinbutton", { name: /organisms quantity/i });

    // 3 organisms in quantity:
    expect(
      wrapper.getByRole("spinbutton", {
        name: /organisms quantity/i
      })
    ).toHaveDisplayValue("3");

    // Individual mode selected by default:
    expect(
      wrapper.container.querySelector(".organismsIndividualEntry-field input")
    ).toHaveAttribute("aria-checked", "true");

    // Renders the initial lifestage values:
    expect(
      wrapper.getByRole("cell", { name: /lifestage 1/i })
    ).toBeInTheDocument();
    expect(
      wrapper.getByRole("cell", { name: /lifestage 2/i })
    ).toBeInTheDocument();
    expect(
      wrapper.getByRole("cell", { name: /lifestage 3/i })
    ).toBeInTheDocument();

    // Expand the 3rd organism:
    const expandButtons =
      wrapper.container.querySelectorAll(".expand-organism");
    await userEvent.click(expandButtons[2]);

    // Edit the lifeStage field:
    await clearAndType(
      wrapper.getByRole("textbox", { name: /life stage/i }),
      "lifestage 3 edited"
    );

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await wrapper.findByRole("button", { name: /save/i }); // Wait for the save button to re-enable or similar indicator of save completion

    // Saves the Material Sample with the organisms:
    expect(mockSave.mock.calls).toEqual([
      [
        [
          // Keeps the old values of the first 2 organisms:
          {
            resource: {
              group: "test-group",
              id: "organism-1",
              lifeStage: "lifestage 1",
              type: "organism"
            },
            type: "organism"
          },
          {
            resource: {
              group: "test-group",
              id: "organism-2",
              lifeStage: "lifestage 2",
              type: "organism"
            },
            type: "organism"
          },
          // Adds the new value to the 3rd organism:
          {
            resource: {
              group: "test-group",
              id: "organism-3",
              lifeStage: "lifestage 3 edited",
              type: "organism"
            },
            type: "organism"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ],
      [
        [
          {
            resource: expect.objectContaining({
              id: "333",
              relationships: expect.objectContaining({
                organism: {
                  data: [
                    { id: "organism-1", type: "organism" },
                    { id: "organism-2", type: "organism" },
                    { id: "organism-3", type: "organism" }
                  ]
                }
              }),
              type: "material-sample"
            }),
            type: "material-sample"
          }
        ],
        { apiBaseUrl: "/collection-api" }
      ]
    ]);
  });

  it("Lets you switch from multiple DIFFERENT organisms to multiple SAME organisms.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 3 DIFFERENT organisms:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group",
              isTarget: true
            },
            {
              type: "organism",
              id: "organism-2",
              lifeStage: "lifestage 2",
              group: "test-group",
              isTarget: false
            },
            {
              type: "organism",
              id: "organism-3",
              lifeStage: "lifestage 3",
              group: "test-group",
              isTarget: false
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
      ).toBeInTheDocument()
    );

    // 3 organisms in quantity:
    expect(
      wrapper.getByRole("spinbutton", {
        name: /organisms quantity/i
      })
    ).toHaveDisplayValue("3");

    // Individual mode selected by default:
    expect(
      wrapper.container.querySelector(".organismsIndividualEntry-field input")
    ).toHaveAttribute("aria-checked", "true");

    // Switch 'Individual Entry' off:
    await userEvent.click(
      wrapper.container.querySelector(".organismsIndividualEntry-field input")!
    );

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        // IsTarget should be reverted to null.
        // Organism 1's values with "lifestage 1" are copied to the other organisms:
        [
          [
            {
              resource: {
                group: "test-group",
                id: "organism-1",
                lifeStage: "lifestage 1",
                type: "organism",
                isTarget: null
              },
              type: "organism"
            },
            {
              resource: {
                group: "test-group",
                id: "organism-2",
                lifeStage: "lifestage 1",
                type: "organism",
                isTarget: null
              },
              type: "organism"
            },
            {
              resource: {
                group: "test-group",
                id: "organism-3",
                lifeStage: "lifestage 1",
                type: "organism",
                isTarget: null
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        // The material sample is saved with the same 3 organisms linked:
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    data: [
                      { id: "organism-1", type: "organism" },
                      { id: "organism-2", type: "organism" },
                      { id: "organism-3", type: "organism" }
                    ]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Displays identifying information in collapsed organism summaries", async () => {
    const longRemarks = "Long inclusion description ".repeat(20);

    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          organism: [
            {
              type: "organism",
              id: "organism-1",
              group: "test-group",
              isTarget: true,
              lifeStage: "Adult",
              sex: "Female",
              determination: [
                {
                  isPrimary: true,
                  scientificName: "Formica fusca"
                }
              ],
              managedAttributes: {
                body_part: "Body"
              }
            },
            {
              type: "organism",
              id: "organism-2",
              group: "test-group",
              isTarget: false,
              remarks: "Stellate hair inclusion"
            },
            {
              type: "organism",
              id: "organism-3",
              group: "test-group",
              isTarget: false,
              remarks: longRemarks
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );

    await waitFor(() =>
      expect(
        wrapper.container.querySelectorAll(".organism-summary-cell")
      ).toHaveLength(3)
    );

    const summaries = wrapper.container.querySelectorAll(
      ".organism-summary-cell"
    );

    expect(summaries[0]).toHaveTextContent("Formica fusca");
    expect(summaries[0]).toHaveTextContent("Target organism");
    expect(summaries[0]).toHaveTextContent("Body part: Body");

    expect(
      wrapper.container.querySelector(".lifeStage-cell")
    ).toHaveTextContent("Adult");

    expect(wrapper.container.querySelector(".sex-cell")).toHaveTextContent(
      "Female"
    );

    expect(summaries[1]).toHaveTextContent("No scientific name");
    expect(summaries[1]).toHaveTextContent("Stellate hair inclusion");
    expect(summaries[1]).not.toHaveTextContent("Target organism");

    expect(summaries[2]).toHaveTextContent("…");
    expect(summaries[2]).not.toHaveTextContent(longRemarks.trim());

    const expandButtons =
      wrapper.container.querySelectorAll(".expand-organism");

    expect(expandButtons).toHaveLength(3);
    expandButtons.forEach((button) => {
      expect(button).toHaveClass("not-expanded");
    });

    await userEvent.click(expandButtons[2]);

    await waitFor(() => expect(expandButtons[2]).toHaveClass("is-expanded"));

    await waitFor(() => {
      const remarksField = wrapper.container.querySelector<HTMLTextAreaElement>(
        ".organism_2__remarks-field textarea"
      );

      expect(remarksField).toBeInTheDocument();
      expect(remarksField).toHaveValue(longRemarks);
    });

    await userEvent.click(expandButtons[2]);

    await waitFor(() => expect(expandButtons[2]).toHaveClass("not-expanded"));
  });

  it("Changing the target organism should unset all the other organisms as the target", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 3 DIFFERENT organisms:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group",
              isTarget: false
            },
            {
              type: "organism",
              id: "organism-2",
              lifeStage: "lifestage 2",
              group: "test-group",
              isTarget: true
            },
            {
              type: "organism",
              id: "organism-3",
              lifeStage: "lifestage 3",
              group: "test-group",
              isTarget: false
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("spinbutton", { name: /organisms quantity/i })
      ).toBeInTheDocument()
    );

    // 3 organisms in quantity:
    expect(
      wrapper.getByRole("spinbutton", {
        name: /organisms quantity/i
      })
    ).toHaveDisplayValue("3");

    // Individual mode selected by default:
    expect(
      wrapper.container.querySelector(".organismsIndividualEntry-field input")
    ).toHaveAttribute("aria-checked", "true");

    // Expand the first organism section
    const expandButtons =
      wrapper.container.querySelectorAll(".expand-organism");
    await userEvent.click(expandButtons[0]);

    // Switch the first organism to be the target.
    await userEvent.click(
      wrapper.container.querySelector(".organism_0__isTarget-field input")!
    );

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        // Since the first organism was toggled, the second organism should be false now.
        [
          [
            {
              resource: {
                group: "test-group",
                id: "organism-1",
                lifeStage: "lifestage 1",
                type: "organism",
                isTarget: true
              },
              type: "organism"
            },
            {
              resource: {
                group: "test-group",
                id: "organism-2",
                lifeStage: "lifestage 2",
                type: "organism",
                isTarget: false
              },
              type: "organism"
            },
            {
              resource: {
                group: "test-group",
                id: "organism-3",
                lifeStage: "lifestage 3",
                type: "organism",
                isTarget: false
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        // The material sample is saved with the same 3 organisms linked:
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    data: [
                      { id: "organism-1", type: "organism" },
                      { id: "organism-2", type: "organism" },
                      { id: "organism-3", type: "organism" }
                    ]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Converts the Sample's determiners from object (front-end format) to UUID (back-end format).", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          // This sample already has 3 DIFFERENT organisms:
          organism: [
            {
              type: "organism",
              id: "organism-1",
              lifeStage: "lifestage 1",
              group: "test-group",
              determination: [
                {
                  isPrimary: true,
                  determiner: [
                    {
                      id: "person-1-uuid",
                      type: "person",
                      displayName: "Person 1"
                    }
                  ]
                },
                {
                  isPrimary: true,
                  determiner: [
                    {
                      id: "person-2-uuid",
                      type: "person",
                      displayName: "Person 2"
                    }
                  ]
                }
              ]
            }
          ]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(wrapper.getByText(/person 1/i)).toBeInTheDocument()
    );

    // Shows the initial determiner value:
    expect(wrapper.getByText(/person 1/i)).toBeInTheDocument();

    // Add a second Person to the primary Determination's determiners:
    await userEvent.click(
      wrapper.getByRole("combobox", { name: /determining agents person 1/i })
    );
    await waitFor(() =>
      expect(
        wrapper.getByRole("option", { name: /person 2/i })
      ).toBeInTheDocument()
    );
    await userEvent.click(wrapper.getByRole("option", { name: /person 2/i }));

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        // Updates the organism with the new determiners:
        [
          [
            {
              resource: {
                determination: [
                  {
                    // The new value as IDs only:
                    determiner: ["person-1-uuid", "person-2-uuid"],
                    isPrimary: true
                  },
                  {
                    determiner: ["person-2-uuid"],
                    isPrimary: true
                  }
                ],
                group: "test-group",
                id: "organism-1",
                lifeStage: "lifestage 1",
                type: "organism"
              },
              type: "organism"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        [
          [
            {
              resource: expect.objectContaining({
                id: "333",
                relationships: expect.objectContaining({
                  organism: {
                    data: [{ id: "organism-1", type: "organism" }]
                  }
                }),
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Lets you set a Custom managed attributes view via prop.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms",
          managedAttributes: {
            // Has existing attribute_1 and attribute_2 values:
            attribute_1: "attribute 1 value",
            attribute_2: "attribute 2 value"
          }
        }}
        visibleManagedAttributeKeys={{
          materialSample: ["attribute_2", "attribute_3"]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(wrapper.queryByText(/attribute 1/i)).not.toBeInTheDocument()
    );

    // Attribute 1 should be hidden:
    expect(wrapper.queryByText(/attribute 1/i)).not.toBeInTheDocument();

    // Attribute 2 already has a value:
    await waitFor(() =>
      expect(
        wrapper.getByDisplayValue(/attribute 2 value/i)
      ).toBeInTheDocument()
    );

    // Attribute 3 is visible and empty:
    expect(wrapper.queryByText(/attribute 3/i)).toBeInTheDocument();

    // Set a new value for attribute 2:
    const attribute2 = wrapper.getByDisplayValue(/attribute 2 value/i);
    await clearAndType(attribute2, "new attribute 2 value");

    // Save the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
    await waitFor(() =>
      expect(mockSave.mock.calls).toEqual([
        [
          [
            {
              resource: expect.objectContaining({
                managedAttributes: {
                  // The existing Attribute 1 value is kept event though it was hidden by the custom view:
                  attribute_1: "attribute 1 value",
                  // The new Attribute 2 value is saved:
                  attribute_2: "new attribute 2 value"
                },
                type: "material-sample"
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ])
    );
  });

  it("Lets you set a Custom Collecting Event managed attributes view via prop.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms"
        }}
        visibleManagedAttributeKeys={{
          collectingEvent: ["attribute_2", "attribute_3"]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelectorAll(
          ".enable-collecting-event .react-switch-bg"
        )[0]
      ).toBeInTheDocument()
    );

    // Enable the collecting event section:
    const collectingEventToggle = wrapper.container.querySelectorAll(
      ".enable-collecting-event .react-switch-bg"
    );
    if (!collectingEventToggle) {
      throw new Error("Collecting event toggle needs to exist at this point.");
    }
    await userEvent.click(collectingEventToggle[0]);
    await waitForLoadingToDisappear();

    await waitFor(() => {
      expect(wrapper.queryByText(/attribute 2/i)).toBeInTheDocument();
      expect(wrapper.queryByText(/attribute 3/i)).toBeInTheDocument();
    });

    // Attributes 2 and 3 are visible and empty:
    expect(wrapper.queryByText(/attribute 2/i)).toBeInTheDocument();
    expect(wrapper.queryByText(/attribute 3/i)).toBeInTheDocument();
  });

  it("Lets you set a Custom Determination managed attributes view via prop.", async () => {
    const wrapper = mountWithAppContext(
      <MaterialSampleForm
        materialSample={{
          type: "material-sample",
          id: "333",
          group: "test-group",
          materialSampleName: "test-ms"
        }}
        visibleManagedAttributeKeys={{
          determination: ["attribute_2", "attribute_3"]
        }}
        onSaved={mockOnSaved}
      />,
      testCtx
    );
    await waitFor(() =>
      expect(
        wrapper.container.querySelectorAll(
          ".enable-organisms .react-switch-bg"
        )[0]
      ).toBeInTheDocument()
    );

    // Enable the Organisms form section:
    const organismToggle = wrapper.container.querySelectorAll(
      ".enable-organisms .react-switch-bg"
    );
    if (!organismToggle) {
      throw new Error("organism toggle needs to exist at this point.");
    }
    await userEvent.click(organismToggle[0]);
    await waitFor(() =>
      expect(
        wrapper.getByRole("button", { name: /add new determination/i })
      ).toBeInTheDocument()
    );

    // Add a determination:
    await userEvent.click(
      wrapper.getByRole("button", { name: /add new determination/i })
    );

    const tabpanel = screen.getByRole("tabpanel");
    await waitFor(() => {
      expect(
        within(tabpanel).getAllByText(/attribute 2/i)[0]
      ).toBeInTheDocument();
      expect(
        within(tabpanel).getAllByText(/attribute 3/i)[0]
      ).toBeInTheDocument();
    });
  });

  describe("Use Next Identifer functionality", () => {
    it("Next available button disabled if no collection is selected", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms"
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitForLoadingToDisappear();

      // The Next available button should be disabled:
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /next available/i })
        ).toBeDisabled()
      );
    });

    it("Next available button enabled if a collection is selected", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group"
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitForLoadingToDisappear();

      // Select a collection:
      const collectionSelect = wrapper.getByRole("combobox", {
        name: /collection/i
      });
      await userEvent.click(collectionSelect);
      await userEvent.click(
        wrapper.getByRole("option", { name: /collection 1/i })
      );

      // The primary ID should be set to the collection's code.
      await waitFor(() => {
        expect(
          wrapper.getByRole("textbox", { name: /primary id/i })
        ).toHaveDisplayValue("COLL");
      });

      // The Next available button should be enabled:
      const nextAvailableButton = wrapper.getByRole("button", {
        name: /next available/i
      });
      expect(nextAvailableButton).toBeEnabled();

      // Click the button to use the next available identifier:
      await userEvent.click(nextAvailableButton);
      expect(nextAvailableButton).toHaveAttribute("aria-pressed", "true");

      // Submit the form, an API call should be made to determine the next available identifier.
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave).toHaveBeenCalledWith(
          [
            {
              resource: {
                amount: 1,
                id: "collection-1-uuid",
                type: "collection-sequence-generator"
              },
              type: "collection-sequence-generator"
            }
          ],
          {
            apiBaseUrl: "/collection-api",
            forceOperationMethod: "POST"
          }
        )
      );
    });
  });

  describe("Collecting event permissions", () => {
    it("Display alert if user does not have access to edit the collecting event", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            id: "333",
            group: "test-group",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "3",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() => {
        // Ensure the alert is displayed
        expect(
          wrapper.getByText(
            /you do not have permission to edit this collecting event/i
          )
        ).toBeInTheDocument();
      });

      // Ensure the collecting event fields are disabled
      const collectingEventFields = wrapper.container.querySelectorAll(
        ".collecting-event-field input, .collecting-event-field select"
      );
      collectingEventFields.forEach((field) => {
        expect(field).toBeDisabled();
      });
    });
  });

  describe("hostOrganism", () => {
    it("Keeps host organism unchanged when previously added with no changes made", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            hostOrganism: {
              name: "Test Host Organism",
              remarks: "Original remarks"
            },
            associations: [
              {
                type: "association",
                associatedSample: { id: "1", type: "material-sample" },
                sample: { id: "333", type: "material-sample" },
                associationType: "host",
                id: "assocation-1"
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /save/i })
        ).toBeInTheDocument()
      );

      // No changes to the host organism

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() => expect(mockSave.mock.calls.length).toBe(0));

      // Expect no changes to hostOrganism in the save call
      expect(mockSave.mock.calls.length).toBe(0);
    });

    it("Updates host organism when previously added and changes are made", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            hostOrganism: {
              name: "Test Host Organism",
              remarks: "Original remarks"
            },
            associations: [
              {
                type: "association",
                associatedSample: { id: "1", type: "material-sample" },
                sample: { id: "333", type: "material-sample" },
                associationType: "host",
                id: "association-1"
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("textbox", { name: /name search/i })
        ).toBeInTheDocument()
      );

      // Change the host organism field
      const hostOrganismTextfield = wrapper.getByRole("textbox", {
        name: /name search/i
      });
      await clearAndType(hostOrganismTextfield, "Updated host name");

      // Change the remarks field
      const remarksTextbox = wrapper.getByText(/original remarks/i);
      await clearAndType(remarksTextbox, "Update host remarks");

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  id: "333",
                  type: "material-sample",
                  hostOrganism: {
                    name: "Updated host name",
                    remarks: "Update host remarks"
                  }
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );

      // Check that the updated hostOrganism is in the save call
      expect(mockSave.mock.calls).toEqual([
        [
          [
            {
              resource: {
                id: "333",
                type: "material-sample",
                hostOrganism: {
                  name: "Updated host name",
                  remarks: "Update host remarks"
                }
              },
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ]);
    });

    it("Removes host organism when previously added and deleted", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            hostOrganism: {
              name: "Test Host Organism",
              remarks: "Original remarks"
            },
            associations: [
              {
                type: "association",
                associatedSample: { id: "1", type: "material-sample" },
                sample: { id: "333", type: "material-sample" },
                associationType: "host",
                id: "association-1"
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.container.querySelectorAll(
            ".enable-associations .react-switch-bg"
          )[0]
        ).toBeInTheDocument()
      );

      // Disable the association:
      const associationToggle = wrapper.container.querySelectorAll(
        ".enable-associations .react-switch-bg"
      );
      if (!associationToggle) {
        throw new Error("Association toggle needs to exist at this point.");
      }
      await userEvent.click(associationToggle[0]);

      // Are you sure popup, click "Yes".
      await userEvent.click(wrapper.getByRole("button", { name: /yes/i }));

      // Wait for the loading to be removed.
      await waitForLoadingToDisappear();

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

      await waitForLoadingToDisappear();
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  id: "333",
                  type: "material-sample",
                  hostOrganism: null
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ],
          [
            [
              {
                delete: {
                  id: "association-1",
                  type: "association"
                }
              }
            ],
            {
              apiBaseUrl: "/collection-api"
            }
          ]
        ])
      );
    });

    it("Adds host organism when not previously added", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            associations: [
              {
                type: "association",
                associatedSample: { id: "1", type: "material-sample" },
                sample: { id: "333", type: "material-sample" },
                associationType: "host"
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("textbox", { name: /name search/i })
        ).toBeInTheDocument()
      );

      // Change the host organism field
      const hostOrganismTextfield = wrapper.getByRole("textbox", {
        name: /name search/i
      });
      await clearAndType(hostOrganismTextfield, "New Host Organism");

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  id: "333",
                  type: "material-sample",
                  hostOrganism: {
                    name: "New Host Organism"
                  }
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ],
          [
            [
              {
                resource: {
                  associationType: "host",
                  relationships: {
                    associatedSample: {
                      data: { id: "1", type: "material-sample" }
                    },
                    sample: {
                      data: { id: "333", type: "material-sample" }
                    }
                  },
                  type: "association"
                },
                type: "association"
              }
            ],
            {
              apiBaseUrl: "/collection-api"
            }
          ]
        ])
      );
    });
  });

  describe("geographicPlaceNameSourceDetail", () => {
    it("Keeps geographicPlaceNameSourceDetail unchanged when previously added with no changes made", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "2",
              type: "collecting-event"
            } as any
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("cell", { name: /test building/i })
        ).toBeInTheDocument()
      );

      // Ensure the geographic place is populated.
      expect(
        wrapper.getByRole("cell", { name: /test building/i })
      ).toBeInTheDocument();

      // No changes to the geographic details

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() => expect(mockSave.mock.calls.length).toBe(0));

      // Expect no changes in the save call
      expect(mockSave.mock.calls.length).toBe(0); // No save call because nothing changed
    });

    it("Updates geographicPlaceNameSourceDetail when previously added and changes are made", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "4",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /remove this place/i })
        ).toBeInTheDocument()
      );

      // Click the remove this place button.
      await userEvent.click(
        wrapper.getByRole("button", { name: /remove this place/i })
      );
      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Enter a search value:
      await userEvent.type(wrapper.getByTestId("geographySearchBox"), "Ottawa");

      // Click the search button.
      await userEvent.click(wrapper.getByRole("button", { name: /search/i }));
      await waitFor(() =>
        expect(
          wrapper.getAllByRole("button", { name: "Select" })[0]
        ).toBeInTheDocument()
      );

      // Click the first search option.
      await userEvent.click(
        wrapper.getAllByRole("button", { name: "Select" })[0]
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /save/i })
        ).toBeInTheDocument()
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  geographicPlaceNameSource: "OSM",
                  geographicPlaceNameSourceDetail: {
                    country: {
                      name: "Canada",
                      code: "ca"
                    },
                    selectedGeographicPlace: {
                      element: "R",
                      id: "4136816",
                      name: "Ottawa",
                      placeType: "city"
                    },
                    customGeographicPlace: null,
                    higherGeographicPlaces: [
                      {
                        element: "R",
                        id: "4136816",
                        name: "Eastern Ontario",
                        placeType: "state_district"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "CA-ON",
                        placeType: "ISO3166-2-lvl4"
                      }
                    ],
                    stateProvince: {
                      element: "relation",
                      id: 4136816,
                      name: "Ontario",
                      placeType: "state"
                    },
                    sourceUrl:
                      "https://nominatim.openstreetmap.org/ui/details.html?osmtype=R&osmid=4136816"
                  },
                  id: "4",
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Updates geographicPlaceNameSourceDetail with a customGeographicPlace when previously added and changes are made", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "4",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /remove this place/i })
        ).toBeInTheDocument()
      );

      // Click the remove this place button.
      await userEvent.click(
        wrapper.getByRole("button", { name: /remove this place/i })
      );
      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Enter a search value:
      await userEvent.type(wrapper.getByTestId("geographySearchBox"), "Ottawa");

      // Click the search button.
      await userEvent.click(wrapper.getByRole("button", { name: /search/i }));
      await waitFor(() =>
        expect(
          wrapper.getAllByRole("button", { name: "Select" })[0]
        ).toBeInTheDocument()
      );

      // Click the first search option.
      await userEvent.click(
        wrapper.getAllByRole("button", { name: "Select" })[0]
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("textbox", { name: /custom place name/i })
        ).toBeInTheDocument()
      );

      // Set a custom geographic place name:
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /custom place name/i }),
        "Neatby Building"
      );
      await userEvent.click(wrapper.getByTestId("addCustomPlaceNameButton"));

      // Wait for it to appear in the table:
      await waitFor(() =>
        expect(
          wrapper.getByRole("cell", { name: /neatby building/i })
        ).toBeInTheDocument()
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  geographicPlaceNameSource: "OSM",
                  geographicPlaceNameSourceDetail: {
                    country: {
                      name: "Canada",
                      code: "ca"
                    },
                    selectedGeographicPlace: null,
                    customGeographicPlace: "Neatby Building",
                    higherGeographicPlaces: [
                      {
                        element: "R",
                        id: "4136816",
                        name: "Ottawa",
                        placeType: "city"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "Eastern Ontario",
                        placeType: "state_district"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "CA-ON",
                        placeType: "ISO3166-2-lvl4"
                      }
                    ],
                    stateProvince: {
                      element: "relation",
                      id: 4136816,
                      name: "Ontario",
                      placeType: "state"
                    },
                    sourceUrl:
                      "https://nominatim.openstreetmap.org/ui/details.html?osmtype=R&osmid=4136816"
                  },
                  id: "4",
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Removes geographicPlaceNameSourceDetail when previously added and deleted", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "2",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /remove this place/i })
        ).toBeInTheDocument()
      );

      // Click the remove this place button.
      await userEvent.click(
        wrapper.getByRole("button", { name: /remove this place/i })
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /save/i })
        ).toBeInTheDocument()
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  id: "2",
                  type: "collecting-event",
                  geographicPlaceNameSource: null,
                  geographicPlaceNameSourceDetail: null
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Creates a geographicPlaceNameSourceDetail to a new collecting event", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
        testCtx
      );
      await waitFor(() => expect(wrapper.container).toBeInTheDocument());

      // Enable the collecting event section:
      const collectingEventToggle = wrapper.container.querySelectorAll(
        ".enable-collecting-event .react-switch-bg"
      );
      if (!collectingEventToggle) {
        throw new Error(
          "Collecting event toggle needs to exist at this point."
        );
      }
      await userEvent.click(collectingEventToggle[0]);
      await waitForLoadingToDisappear();

      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Enter a search value:
      await userEvent.type(wrapper.getByTestId("geographySearchBox"), "Ottawa");

      // Click the search button.
      await userEvent.click(wrapper.getByRole("button", { name: /search/i }));
      await waitFor(() =>
        expect(
          wrapper.getAllByRole("button", { name: "Select" })[0]
        ).toBeInTheDocument()
      );

      // Click the first search option.
      await userEvent.click(
        wrapper.getAllByRole("button", { name: "Select" })[0]
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /save/i })
        ).toBeInTheDocument()
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  dwcVerbatimCoordinateSystem: null,
                  dwcVerbatimSRS: "WGS84 (EPSG:4326)",
                  geoReferenceAssertions: [
                    {
                      isPrimary: true
                    }
                  ],
                  geographicPlaceNameSource: "OSM",
                  geographicPlaceNameSourceDetail: {
                    country: {
                      code: "ca",
                      name: "Canada"
                    },
                    customGeographicPlace: null,
                    selectedGeographicPlace: {
                      element: "R",
                      id: "4136816",
                      name: "Ottawa",
                      placeType: "city"
                    },
                    higherGeographicPlaces: [
                      {
                        element: "R",
                        id: "4136816",
                        name: "Eastern Ontario",
                        placeType: "state_district"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "CA-ON",
                        placeType: "ISO3166-2-lvl4"
                      }
                    ],
                    stateProvince: {
                      element: "relation",
                      id: 4136816,
                      name: "Ontario",
                      placeType: "state"
                    },
                    sourceUrl:
                      "https://nominatim.openstreetmap.org/ui/details.html?osmtype=R&osmid=4136816"
                  },
                  group: "aafc",
                  type: "collecting-event",
                  publiclyReleasable: false
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ],
          [
            [
              {
                resource: {
                  relationships: {
                    collectingEvent: {
                      data: {
                        id: "11111111-1111-1111-1111-111111111111",
                        type: "collecting-event"
                      }
                    }
                  },
                  publiclyReleasable: false,
                  type: "material-sample"
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Creates a geographicPlaceNameSourceDetail with a customGeographicPlaceName to a new collecting event", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
        testCtx
      );
      await waitFor(() => expect(wrapper.container).toBeInTheDocument());

      // Enable the collecting event section:
      const collectingEventToggle = wrapper.container.querySelectorAll(
        ".enable-collecting-event .react-switch-bg"
      );
      if (!collectingEventToggle) {
        throw new Error(
          "Collecting event toggle needs to exist at this point."
        );
      }
      await userEvent.click(collectingEventToggle[0]);
      await waitForLoadingToDisappear();

      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Enter a search value:
      await userEvent.type(wrapper.getByTestId("geographySearchBox"), "Ottawa");

      // Click the search button.
      await userEvent.click(wrapper.getByRole("button", { name: /search/i }));
      await waitFor(() =>
        expect(
          wrapper.getAllByRole("button", { name: "Select" })[0]
        ).toBeInTheDocument()
      );

      // Click the first search option.
      await userEvent.click(
        wrapper.getAllByRole("button", { name: "Select" })[0]
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("textbox", { name: /custom place name/i })
        ).toBeInTheDocument()
      );

      // Set a custom geographic place name:
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /custom place name/i }),
        "Neatby Building"
      );
      await userEvent.click(wrapper.getByTestId("addCustomPlaceNameButton"));

      // Wait for it to appear in the table:
      await waitFor(() =>
        expect(
          wrapper.getByRole("cell", { name: /neatby building/i })
        ).toBeInTheDocument()
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  dwcVerbatimCoordinateSystem: null,
                  dwcVerbatimSRS: "WGS84 (EPSG:4326)",
                  geoReferenceAssertions: [
                    {
                      isPrimary: true
                    }
                  ],
                  geographicPlaceNameSource: "OSM",
                  geographicPlaceNameSourceDetail: {
                    country: {
                      code: "ca",
                      name: "Canada"
                    },
                    selectedGeographicPlace: null,
                    customGeographicPlace: "Neatby Building",
                    higherGeographicPlaces: [
                      {
                        element: "R",
                        id: "4136816",
                        name: "Ottawa",
                        placeType: "city"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "Eastern Ontario",
                        placeType: "state_district"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "CA-ON",
                        placeType: "ISO3166-2-lvl4"
                      }
                    ],
                    stateProvince: {
                      element: "relation",
                      id: 4136816,
                      name: "Ontario",
                      placeType: "state"
                    },
                    sourceUrl:
                      "https://nominatim.openstreetmap.org/ui/details.html?osmtype=R&osmid=4136816"
                  },
                  group: "aafc",
                  publiclyReleasable: false,
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ],
          [
            [
              {
                resource: {
                  relationships: {
                    collectingEvent: {
                      data: {
                        id: "11111111-1111-1111-1111-111111111111",
                        type: "collecting-event"
                      }
                    }
                  },
                  publiclyReleasable: false,
                  type: "material-sample"
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Adds geographicPlaceNameSourceDetail to an existing collecting event when not previously added", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "1",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Enter a search value:
      await userEvent.type(wrapper.getByTestId("geographySearchBox"), "Ottawa");

      // Click the search button.
      await userEvent.click(wrapper.getByRole("button", { name: /search/i }));
      await waitFor(() =>
        expect(
          wrapper.getAllByRole("button", { name: "Select" })[0]
        ).toBeInTheDocument()
      );

      // Click the first search option.
      await userEvent.click(
        wrapper.getAllByRole("button", { name: "Select" })[0]
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /save/i })
        ).toBeInTheDocument()
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  geographicPlaceNameSource: "OSM",
                  geographicPlaceNameSourceDetail: {
                    country: {
                      code: "ca",
                      name: "Canada"
                    },
                    customGeographicPlace: null,
                    selectedGeographicPlace: {
                      element: "R",
                      id: "4136816",
                      name: "Ottawa",
                      placeType: "city"
                    },
                    higherGeographicPlaces: [
                      {
                        element: "R",
                        id: "4136816",
                        name: "Eastern Ontario",
                        placeType: "state_district"
                      },
                      {
                        element: "R",
                        id: "4136816",
                        name: "CA-ON",
                        placeType: "ISO3166-2-lvl4"
                      }
                    ],
                    stateProvince: {
                      element: "relation",
                      id: 4136816,
                      name: "Ontario",
                      placeType: "state"
                    },
                    sourceUrl:
                      "https://nominatim.openstreetmap.org/ui/details.html?osmtype=R&osmid=4136816"
                  },
                  id: "1",
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Create a manual geographic place name to a new collecting event", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
        testCtx
      );
      await waitFor(() => expect(wrapper.container).toBeInTheDocument());

      // Enable the collecting event section:
      const collectingEventToggle = wrapper.container.querySelectorAll(
        ".enable-collecting-event .react-switch-bg"
      );
      if (!collectingEventToggle) {
        throw new Error(
          "Collecting event toggle needs to exist at this point."
        );
      }
      await userEvent.click(collectingEventToggle[0]);
      await waitForLoadingToDisappear();

      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Click the switch to go into manual mode.
      const manualSwitchInput = wrapper.container.querySelector(
        "#manualGeographyInput"
      );
      if (!manualSwitchInput) {
        throw new Error(
          "Manual geography switch needs to exist at this point."
        );
      }
      const manualSwitchBg =
        manualSwitchInput.parentElement?.querySelector(".react-switch-bg");
      if (!manualSwitchBg) {
        throw new Error(
          "Manual geography switch background needs to exist at this point."
        );
      }
      await userEvent.click(manualSwitchBg);

      // Set the State/Province field:
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /state\/province/i }),
        "Ontario"
      );

      // Set the Country field:
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /country/i }),
        "Canada"
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  dwcCountry: "Canada",
                  dwcStateProvince: "Ontario",
                  dwcVerbatimCoordinateSystem: null,
                  dwcVerbatimSRS: "WGS84 (EPSG:4326)",
                  geoReferenceAssertions: [
                    {
                      isPrimary: true
                    }
                  ],
                  group: "aafc",
                  publiclyReleasable: false,
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ],
          [
            [
              {
                resource: {
                  relationships: {
                    collectingEvent: {
                      data: {
                        id: "11111111-1111-1111-1111-111111111111",
                        type: "collecting-event"
                      }
                    }
                  },
                  publiclyReleasable: false,
                  type: "material-sample"
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Edit an existing collecting event to a manual geographic place name", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "1",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(wrapper.getByTestId("geographySearchBox")).toBeInTheDocument()
      );

      // Click the switch to go into manual mode.
      const manualSwitchInput = wrapper.container.querySelector(
        "#manualGeographyInput"
      );
      if (!manualSwitchInput) {
        throw new Error(
          "Manual geography switch needs to exist at this point."
        );
      }
      const manualSwitchBg =
        manualSwitchInput.parentElement?.querySelector(".react-switch-bg");
      if (!manualSwitchBg) {
        throw new Error(
          "Manual geography switch background needs to exist at this point."
        );
      }
      await userEvent.click(manualSwitchBg);

      // Set the State/Province field:
      await clearAndType(
        wrapper.getByRole("textbox", { name: /state\/province/i }),
        "Ontario"
      );

      // Set the Country field:
      await clearAndType(
        wrapper.getByRole("textbox", { name: /country/i }),
        "Canada"
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  dwcCountry: "Canada",
                  dwcStateProvince: "Ontario",
                  id: "1",
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Edit an existing collecting event with geographic place details and switch it to manual", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "2",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /remove this place/i })
        ).toBeInTheDocument()
      );

      // Click the remove this place button.
      await userEvent.click(
        wrapper.getByRole("button", { name: /remove this place/i })
      );

      // Click the switch to go into manual mode.
      const manualSwitchInput = wrapper.container.querySelector(
        "#manualGeographyInput"
      );
      if (!manualSwitchInput) {
        throw new Error(
          "Manual geography switch needs to exist at this point."
        );
      }
      const manualSwitchBg =
        manualSwitchInput.parentElement?.querySelector(".react-switch-bg");
      if (!manualSwitchBg) {
        throw new Error(
          "Manual geography switch background needs to exist at this point."
        );
      }
      await userEvent.click(manualSwitchBg);

      // Set the State/Province field:
      await clearAndType(
        wrapper.getByRole("textbox", { name: /state\/province/i }),
        "Bavaria"
      );

      // Set the Country field:
      await clearAndType(
        wrapper.getByRole("textbox", { name: /country/i }),
        "Germany"
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  dwcCountry: "Germany",
                  dwcStateProvince: "Bavaria",
                  geographicPlaceNameSource: null,
                  geographicPlaceNameSourceDetail: null,
                  id: "2",
                  type: "collecting-event"
                },
                type: "collecting-event"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Edit an existing collecting event with manual geographic place, manual switch should be checked", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "5",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("textbox", { name: /state\/province/i })
        ).toBeInTheDocument()
      );

      // Check that the manual switch is checked.
      const manualSwitchInput = wrapper.container.querySelector(
        "#manualGeographyInput"
      );
      if (!manualSwitchInput) {
        throw new Error(
          "Manual geography switch needs to exist at this point."
        );
      }
      expect(manualSwitchInput).toBeChecked();
    });

    it("Remove manual geographic place from an existing collecting event, manual switch should be unchecked", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            ...testMaterialSample(),
            id: "333",
            materialSampleName: "test-ms",
            collectingEvent: {
              id: "5",
              type: "collecting-event"
            }
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitFor(() =>
        expect(
          wrapper.getByRole("textbox", { name: /state\/province/i })
        ).toBeInTheDocument()
      );

      // Click the remove this place button.
      await userEvent.click(
        wrapper.getByRole("button", { name: /remove this place/i })
      );

      // Check that the manual switch is unchecked.
      const manualSwitchInput = wrapper.container.querySelector(
        "#manualGeographyInput"
      );
      if (!manualSwitchInput) {
        throw new Error(
          "Manual geography switch needs to exist at this point."
        );
      }
      expect(manualSwitchInput).not.toBeChecked();
    });
  });

  describe("scheduled actions", () => {
    it("Creates a scheduled action.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm defaultToNotReleasable onSaved={mockOnSaved} />,
        testCtx
      );
      await waitFor(() => expect(wrapper.container).toBeInTheDocument());

      // Enable the scheduled action section:
      const scheduledActionToggle = wrapper.container.querySelectorAll(
        ".enable-scheduled-actions .react-switch-bg"
      );

      if (!scheduledActionToggle) {
        throw new Error(
          "Scheduled action toggle needs to exist at this point."
        );
      }
      await userEvent.click(scheduledActionToggle[0]);

      // The empty section shows a placeholder; open the form:
      await userEvent.click(
        await wrapper.findByRole("button", { name: /add scheduled action/i })
      );

      // Enter (create) an action type and status:
      await userEvent.type(
        wrapper.getByRole("combobox", { name: /action type/i }),
        "Check Vouchers{enter}"
      );
      await userEvent.type(
        wrapper.getByRole("combobox", { name: /action status/i }),
        "ongoing{enter}"
      );

      // Enter a date:
      await userEvent.type(
        wrapper.getByPlaceholderText(/yyyy\-mm\-dd/i),
        "2025-05-19"
      );

      // Add the scheduled action.
      const scheduledActions = wrapper.container.querySelector<HTMLElement>(
        "#scheduled-actions-component"
      )!;
      await userEvent.click(
        within(scheduledActions).getByRole("button", { name: /^add$/i })
      );

      // Verify it appears in the list (not just as the sub-form's selected values).
      await waitFor(() =>
        expect(
          within(scheduledActions)
            .getAllByRole("listitem")
            .find((li) => li.textContent?.includes("Check Vouchers"))
        ).toHaveTextContent(/ongoing/i)
      );

      // Save the form
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() =>
        expect(mockSave.mock.calls).toEqual([
          [
            [
              {
                resource: {
                  scheduledActions: [
                    {
                      actionStatus: "ongoing",
                      actionType: "Check Vouchers",
                      date: "2025-05-19"
                    }
                  ],
                  publiclyReleasable: false,
                  type: "material-sample"
                },
                type: "material-sample"
              }
            ],
            { apiBaseUrl: "/collection-api" }
          ]
        ])
      );
    });

    it("Hides fields based on the active Form Template.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms"
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "scheduled-actions-component",
                visible: true,
                sections: [
                  {
                    name: "scheduled-actions-add-section",
                    visible: true,
                    items: [
                      { name: "scheduledAction.actionType", visible: true },
                      { name: "scheduledAction.assignedTo", visible: false }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await userEvent.click(
        await wrapper.findByRole("button", { name: /add scheduled action/i })
      );
      expect(
        wrapper.getByRole("combobox", { name: /action type/i })
      ).toBeInTheDocument();
      expect(
        wrapper.queryByRole("combobox", { name: /assigned to/i })
      ).not.toBeInTheDocument();
    });
  });

  describe("save and copy to next functionality", () => {
    it("When creating a new material sample, save and copy to next, should save the current material sample and go to the next form", async () => {
      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitFor(() => expect(wrapper.container).toBeInTheDocument());

      // Enable the collecting event section:
      const collectingEventToggle = wrapper.container.querySelectorAll(
        ".enable-collecting-event .react-switch-bg"
      );
      if (!collectingEventToggle) {
        throw new Error(
          "Collecting event toggle needs to exist at this point."
        );
      }
      await userEvent.click(collectingEventToggle[0]);
      await waitForLoadingToDisappear();

      await waitFor(() =>
        expect(
          wrapper.getByLabelText(/verbatim event datetime/i)
        ).toBeInTheDocument()
      );

      await userEvent.type(
        wrapper.getByRole("textbox", { name: /primary id/i }),
        "Sample1"
      );
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /verbatim event datetime/i }),
        "2019-12-21T16:00"
      );

      // Click the "Save & copy to next" button
      await userEvent.click(
        wrapper.getByRole("button", { name: /save & copy to next/i })
      );

      // Wait for the save to be called twice (once for the collecting event, once for the material sample)
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));

      // Saves the Collecting Event and the Material Sampl properly.
      expect(mockSave.mock.calls).toEqual([
        [
          // New collecting-event:
          [
            {
              resource: {
                dwcVerbatimCoordinateSystem: null,
                dwcVerbatimSRS: "WGS84 (EPSG:4326)",
                group: "aafc",
                geoReferenceAssertions: [
                  {
                    isPrimary: true
                  }
                ],
                verbatimEventDateTime: "2019-12-21T16:00",
                publiclyReleasable: false, // Default value
                type: "collecting-event"
              },
              type: "collecting-event"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ],
        [
          // New material-sample:
          [
            {
              resource: {
                group: "aafc",
                relationships: {
                  collectingEvent: {
                    data: {
                      id: "11111111-1111-1111-1111-111111111111",
                      type: "collecting-event"
                    }
                  }
                },
                materialSampleName: "Sample1",
                publiclyReleasable: false,
                type: "material-sample"
              },
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ]);

      // The next router should have pushed to the edit page for the new material sample.
      expect(routerPushMock).toHaveBeenCalledWith(
        "/collection/material-sample/edit?copyFromId=11111111-1111-1111-1111-111111111111"
      );

      // Now we will simiulate a new page load with these query params, the ids are different to match a mock but the previous
      // expectation is to ensure it's the correct one.
      jest.clearAllMocks();
      (useRouter as jest.Mock).mockReturnValue({
        query: {
          copyFromId: "2"
        },
        push: routerPushMock,
        pathname: "/collection/material-sample/edit"
      });
      wrapper.rerender(<MaterialSampleEditPage />);
      await waitForLoadingToDisappear();

      // Ensure success message appears...
      await waitFor(() => {
        expect(
          wrapper.getByText(
            /you are now working on a new copy based on "sample1"\. this copy will not be created until it's saved\./i
          )
        ).toBeInTheDocument();
      });

      // Ensure the primary id was incremented.
      await waitFor(() => {
        expect(
          wrapper.getByRole("textbox", { name: /primary id/i })
        ).toHaveValue("Sample2");
      });

      // Saving should create a new material sample with a link to the existing collecting event.
      await userEvent.click(wrapper.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

      expect(mockSave.mock.calls).toEqual([
        // New material-sample:
        [
          [
            {
              resource: expect.objectContaining({
                group: "test group",
                relationships: expect.objectContaining({
                  collectingEvent: {
                    data: {
                      id: "1",
                      type: "collecting-event"
                    }
                  }
                }),
                materialSampleName: "Sample2",
                publiclyReleasable: false
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ]);
    });

    it("When editing an existing material sample, save and copy to next, should save the current material sample and open a new form with the same values.", async () => {
      jest.clearAllMocks();
      (useRouter as jest.Mock).mockReturnValue({
        query: {
          id: "2"
        },
        push: routerPushMock,
        pathname: "/collection/material-sample/edit"
      });

      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitForLoadingToDisappear();

      // Expect "Sample1" in the form since no copy from has been done yet.
      expect(
        wrapper.getByRole("textbox", { name: /primary id/i })
      ).toHaveDisplayValue("Sample1");

      // Make a change to the barcode.
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /barcode/i }),
        "barcode1"
      );

      // Click the "Save & copy to next" button
      await userEvent.click(
        wrapper.getByRole("button", { name: /save & copy to next/i })
      );

      // Material sample should be updated before preceeding to copy from it.
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

      // Saves the Collecting Event and the Material Sampl properly.
      expect(mockSave.mock.calls).toEqual([
        [
          // Update the EXISTING material sample
          [
            {
              resource: {
                id: "2",
                type: "material-sample",
                barcode: "barcode1"
              },
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ]);

      // The next router should have pushed to the edit page for the new material sample.
      expect(routerPushMock).toHaveBeenCalledWith(
        "/collection/material-sample/edit?copyFromId=2"
      );
    });

    it("When editing an existing material sample, save and copy to next, make no changes, expect no save request but continue the copy to next one.", async () => {
      jest.clearAllMocks();
      (useRouter as jest.Mock).mockReturnValue({
        query: {
          id: "2"
        },
        push: routerPushMock,
        pathname: "/collection/material-sample/edit"
      });

      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitForLoadingToDisappear();

      // Expect "Sample1" in the form since no copy from has been done yet.
      expect(
        wrapper.getByRole("textbox", { name: /primary id/i })
      ).toHaveDisplayValue("Sample1");

      // Click the "Save & copy to next" button
      await userEvent.click(
        wrapper.getByRole("button", { name: /save & copy to next/i })
      );

      // Material sample should be updated before preceeding to copy from it.
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(0));

      // The next router should have pushed to the edit page for the new material sample.
      expect(routerPushMock).toHaveBeenCalledWith(
        "/collection/material-sample/edit?copyFromId=2"
      );
    });

    it("Attachments should provide an alert to ask if you would like to include it in from a copy", async () => {
      (useRouter as jest.Mock).mockReturnValue({
        query: {
          copyFromId: "1"
        },
        push: routerPushMock,
        pathname: "/collection/material-sample/edit"
      });
      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitForLoadingToDisappear();

      // Expect an alert at the top indicating that the attachment was not automatically copied over.
      expect(
        wrapper.getByText(
          /the "attachment" data component was not automatically copied over since it's specific to the previous material sample\. would you like to duplicate it anyway\?/i
        )
      ).toBeInTheDocument();

      // Since the "next" primary id could not be detected, just supply our own.
      await userEvent.type(
        wrapper.getByRole("textbox", { name: /primary id/i }),
        "Sample-10"
      );

      // Select the duplicate option
      await userEvent.click(
        wrapper.getByRole("button", {
          name: /duplicate attachment from "my\-sample\-name"/i
        })
      );
      await waitForLoadingToDisappear();

      // Click "Save & Copy to Next".
      await userEvent.click(
        wrapper.getByRole("button", { name: /save & copy to next/i })
      );

      // Material sample should be updated before preceeding to copy from it.
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

      // Saves the Collecting Event and the Material Sampl properly.
      expect(mockSave.mock.calls).toEqual([
        [
          // Create the new material sample.
          [
            {
              resource: expect.objectContaining({
                materialSampleName: "Sample-10",
                group: "test group",
                relationships: expect.objectContaining({
                  // Attachment copied over.
                  attachment: {
                    data: [
                      {
                        id: "attach-1",
                        type: "metadata"
                      }
                    ]
                  },

                  // Collecting event automatically copied over.
                  collectingEvent: {
                    data: {
                      id: "1",
                      type: "collecting-event"
                    }
                  }
                })
              }),
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ]);

      // The next router should have pushed to the edit page for the new material sample.
      expect(routerPushMock).toHaveBeenCalledWith(
        "/collection/material-sample/edit?copyFromId=11111111-1111-1111-1111-111111111111"
      );
    });
    it("Pressing Enter in a text field submits the form as a normal Save, not Save & Copy to Next.", async () => {
      (useRouter as jest.Mock).mockReturnValue({
        query: {},
        push: routerPushMock,
        pathname: "/collection/material-sample/edit"
      });

      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitFor(() => expect(wrapper.container).toBeInTheDocument());

      // Type into the Primary ID field and press Enter, simulating a user
      // hitting Enter instead of clicking a button.
      const primaryIdInput = wrapper.getByRole("textbox", {
        name: /primary id/i
      });
      await clearAndType(primaryIdInput, "Sample1");
      await userEvent.type(primaryIdInput, "{enter}");

      // Only 1 save call: no collecting event was enabled, just the sample.
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));

      expect(mockSave.mock.calls).toEqual([
        [
          [
            {
              resource: {
                group: "aafc",
                materialSampleName: "Sample1",
                publiclyReleasable: false,
                type: "material-sample"
              },
              type: "material-sample"
            }
          ],
          { apiBaseUrl: "/collection-api" }
        ]
      ]);

      // Assure that the submitted button was just the save and not the copy to next action.
      // If it was normal save, the user is directed to the view page.
      expect(routerPushMock).toHaveBeenCalledWith(
        "/collection/material-sample/view?id=11111111-1111-1111-1111-111111111111"
      );
      expect(routerPushMock).not.toHaveBeenCalledWith(
        expect.stringContaining("copyFromId")
      );
    });
  });

  describe("Unsaved changes warning", () => {
    /** The routeChangeStart handler DinaForm registers on the Next.js router. */
    let routeChangeHandler: (() => void) | undefined;
    let mockConfirm: jest.Mock;

    /** DinaForm registers routeChangeStart synchronously inside router.push, so the
     *  mock must emit it the same way to faithfully reproduce Next.js's behaviour. */
    function mockRouter(query: Record<string, string>) {
      (useRouter as jest.Mock).mockReturnValue({
        query,
        pathname: "/collection/material-sample/edit",
        push: jest.fn(async (url) => {
          routerPushMock(url);
          routeChangeHandler?.();
          return true;
        }),
        events: {
          on: jest.fn((event, handler) => {
            if (event === "routeChangeStart") routeChangeHandler = handler;
          }),
          off: jest.fn(),
          emit: jest.fn()
        }
      });
    }

    beforeEach(() => {
      jest.clearAllMocks();
      __resetUnsavedWarningState();

      routeChangeHandler = undefined;
      mockConfirm = jest.fn().mockReturnValue(true);
      window.confirm = mockConfirm;

      mockRouter({ id: "1" });
    });

    /** Simulates the user navigating away, e.g. by clicking a nav link. */
    function navigateAway() {
      routeChangeHandler?.();
    }

    async function mountEditPageWithExistingCollectingEvent() {
      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitForLoadingToDisappear();

      // Wait for the linked Collecting Event's values to load into the form:
      await waitFor(() => {
        expect(
          wrapper.getAllByRole("textbox", {
            name: /verbatim event datetime/i
          })[0]
        ).toHaveDisplayValue("2021-04-13");
      });
      await waitForLoadingToDisappear();

      return wrapper;
    }

    it("Does not warn when leaving an existing Material Sample that was never edited.", async () => {
      await mountEditPageWithExistingCollectingEvent();

      // Nothing was touched, so leaving the page must not prompt:
      navigateAway();

      expect(mockConfirm).not.toHaveBeenCalled();
    });

    it("Does not warn after saving a change made to the linked Collecting Event.", async () => {
      const wrapper = await mountEditPageWithExistingCollectingEvent();

      const coordinateSystemField = wrapper.getByRole("textbox", {
        name: /verbatim coordinate system/i
      });
      await userEvent.click(coordinateSystemField);
      await userEvent.paste("UTM");

      await userEvent.click(wrapper.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(mockSave).toHaveBeenCalled());

      // The save redirects to the view page. That navigation must not prompt,
      // since the changes were just saved:
      await waitFor(() => {
        expect(routerPushMock).toHaveBeenCalledWith(
          "/collection/material-sample/view?id=1"
        );
      });
      expect(mockConfirm).not.toHaveBeenCalled();
    });

    it("Does not warn after saving a change made to the Material Sample itself.", async () => {
      const wrapper = await mountEditPageWithExistingCollectingEvent();

      await clearAndType(
        wrapper.getByRole("textbox", { name: /barcode/i }),
        "edited-barcode"
      );

      await userEvent.click(wrapper.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(mockSave).toHaveBeenCalled());

      await waitFor(() => {
        expect(routerPushMock).toHaveBeenCalledWith(
          "/collection/material-sample/view?id=1"
        );
      });
      expect(mockConfirm).not.toHaveBeenCalled();
    });

    it("Warns when leaving with genuinely unsaved changes.", async () => {
      const wrapper = await mountEditPageWithExistingCollectingEvent();

      const coordinateSystemField = wrapper.getByRole("textbox", {
        name: /verbatim coordinate system/i
      });
      await userEvent.click(coordinateSystemField);
      await userEvent.paste("UTM");

      await waitFor(() => expect(routeChangeHandler).toBeDefined());

      // Leaving without saving should prompt, and cancelling should block it:
      mockConfirm.mockReturnValue(false);
      expect(() => navigateAway()).toThrow("routeChange aborted.");
      expect(mockConfirm).toHaveBeenCalled();
    });

    it("Warns again about a new change made after a save.", async () => {
      const wrapper = await mountEditPageWithExistingCollectingEvent();

      await clearAndType(
        wrapper.getByRole("textbox", { name: /barcode/i }),
        "edited-barcode"
      );
      await userEvent.click(wrapper.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(mockSave).toHaveBeenCalled());

      // A brand new edit made after that save is genuinely unsaved:
      const coordinateSystemField = wrapper.getByRole("textbox", {
        name: /verbatim coordinate system/i
      });
      await userEvent.click(coordinateSystemField);
      await userEvent.paste("UTM");

      await waitFor(() => expect(routeChangeHandler).toBeDefined());

      mockConfirm.mockReturnValue(false);
      expect(() => navigateAway()).toThrow("routeChange aborted.");
      expect(mockConfirm).toHaveBeenCalled();
    });

    it("Warns when leaving a new Material Sample with unsaved changes.", async () => {
      mockRouter({});

      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitForLoadingToDisappear();

      await clearAndType(
        wrapper.getByRole("textbox", { name: /barcode/i }),
        "new-barcode"
      );

      await waitFor(() => expect(routeChangeHandler).toBeDefined());

      mockConfirm.mockReturnValue(false);
      expect(() => navigateAway()).toThrow("routeChange aborted.");
      expect(mockConfirm).toHaveBeenCalled();
    });
  });

  describe("Saving with no changes", () => {
    it("Does not send a save request when clicking Save on an existing sample with no changes.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{ ...testMaterialSample(), resourceVersion: 1 }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitForLoadingToDisappear();

      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() => expect(mockOnSaved).toHaveBeenCalledTimes(1));

      expect(mockSave).not.toHaveBeenCalled();
    });
  });

  describe("Applying a Form Template", () => {
    beforeEach(() => {
      // The selected Form Template's UUID is persisted in localStorage
      // (keyed by username), independently of the router query param:
      window.localStorage.clear();
    });

    afterEach(() => {
      window.localStorage.clear();
    });

    it("Populates default values and hides fields based on a Form Template selected via the ?formTemplateId= query param.", async () => {
      (useRouter as jest.Mock).mockReturnValue({
        query: { formTemplateId: TEST_APPLY_FORM_TEMPLATE_ID },
        push: routerPushMock,
        pathname: "/collection/material-sample/edit"
      });

      const wrapper = mountWithAppContext(<MaterialSampleEditPage />, testCtx);
      await waitForLoadingToDisappear();

      // --- Managed Attributes: default value populated, order/visibility applied ---
      // Attribute 1 has a default value from the template:
      await waitFor(() =>
        expect(
          wrapper.getByDisplayValue(/default attribute 1 value/i)
        ).toBeInTheDocument()
      );
      // Attribute 2 is visible (in the template's managedAttributesOrder) but has no default:
      expect(wrapper.queryByText(/attribute 2/i)).toBeInTheDocument();

      // --- Collecting Event: enabled automatically by the template (no manual toggle needed) ---
      // Expedition is visible and pre-filled with the template's default value:
      await waitFor(() =>
        expect(
          wrapper.container.querySelector(".expedition-field")
        ).toBeInTheDocument()
      );
      expect(wrapper.getByText(/test expedition/i)).toBeInTheDocument();
      // Site is hidden by the template, even though it's in the same section as Expedition:
      expect(
        wrapper.container.querySelector(".site-field")
      ).not.toBeInTheDocument();

      // --- Associations: default value creates the entry, mixed field visibility applies ---
      // The association tab/panel exists because the template gave it a default value
      // (associations[0].associationType), even though nothing was added manually:
      await waitFor(() =>
        expect(
          wrapper.container.querySelector(
            ".associations_0__associationType-field"
          )
        ).toBeInTheDocument()
      );
      // Associated Sample and Remarks are hidden by the template on that same entry:
      expect(
        wrapper.container.querySelector(
          ".associations_0__associatedSample-field"
        )
      ).not.toBeInTheDocument();
      expect(
        wrapper.container.querySelector(".associations_0__remarks-field")
      ).not.toBeInTheDocument();

      // --- Citations: default value populated, doi field hidden ---
      await waitFor(() =>
        expect(
          wrapper.getByDisplayValue(/default paper title/i)
        ).toBeInTheDocument()
      );
      expect(
        wrapper.container.querySelector(".doi-field")
      ).not.toBeInTheDocument();

      // --- Georeferencing: nothing checked in the template, so the whole
      // Georeferencing widget is hidden (a Form Template with every field in a
      // section marked not-visible hides the whole section), instead of showing
      // a phantom pre-existing "Assertion 1 (Primary)" entry:
      expect(
        wrapper.container.querySelector("#geoReferencingLegend")
      ).not.toBeInTheDocument();
      expect(
        wrapper.queryByRole("button", {
          name: /add new georeference assertion/i
        })
      ).not.toBeInTheDocument();
      expect(
        wrapper.queryByRole("button", { name: /make primary/i })
      ).not.toBeInTheDocument();
    });

    it("Strips the UI-only attachmentsConfig field from the submitted payload.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={
            {
              type: "material-sample",
              group: "aafc",
              attachmentsConfig: { allowNew: true, allowExisting: false }
            } as any
          }
          onSaved={mockOnSaved}
        />,
        testCtx
      );
      await waitForLoadingToDisappear();

      await userEvent.type(
        wrapper.getByRole("textbox", { name: /primary id/i }),
        "test-material-sample-id"
      );

      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));
      await waitFor(() => expect(mockSave).toHaveBeenCalled());

      const savedResource = mockSave.mock.calls[0][0][0].resource;
      expect(savedResource.attachmentsConfig).toBeUndefined();
    });

    it("Hides fields on an EXISTING Citation being edited on an existing Material Sample, based on the active Form Template.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            id: "333",
            group: "test-group",
            materialSampleName: "test-ms",
            citations: [
              {
                title: "Existing Title",
                doi: "https://doi.org/10.1234/existing"
              }
            ]
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "citations-component",
                visible: true,
                sections: [
                  {
                    name: "citations-add-section",
                    visible: true,
                    items: [
                      { name: "citation.title", visible: true },
                      { name: "citation.doi", visible: false }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await waitForLoadingToDisappear();

      // Switch to the detail table view to reveal the per-row Edit button:
      await waitFor(() =>
        expect(wrapper.getByLabelText(/view detail/i)).toBeInTheDocument()
      );
      await userEvent.click(wrapper.getByLabelText(/view detail/i));

      // Open the existing citation for editing:
      await waitFor(() =>
        expect(
          wrapper.getByRole("button", { name: /^edit$/i })
        ).toBeInTheDocument()
      );
      await userEvent.click(wrapper.getByRole("button", { name: /^edit$/i }));

      // The visible "title" field shows the existing value:
      await waitFor(() =>
        expect(wrapper.getByDisplayValue(/existing title/i)).toBeInTheDocument()
      );
      // The hidden "doi" field does not show, even though it has an existing value:
      expect(
        wrapper.container.querySelector(".doi-field")
      ).not.toBeInTheDocument();
    });

    it("Still shows Preparation Managed Attributes when every other Preparation field is hidden by the Form Template", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms"
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "preparations-component",
                visible: true,
                sections: [
                  {
                    name: "general-section",
                    visible: true,
                    items: [
                      { name: "preparationType", visible: false },
                      { name: "preparationMethod", visible: false },
                      { name: "preservationType", visible: false },
                      { name: "preparationFixative", visible: false },
                      { name: "preparationMaterials", visible: false },
                      { name: "preparationSubstrate", visible: false },
                      { name: "preparationRemarks", visible: false },
                      { name: "dwcDegreeOfEstablishment", visible: false },
                      { name: "preparedBy", visible: false },
                      { name: "preparationDate", visible: false },
                      { name: "preparationProtocol", visible: false }
                    ]
                  },
                  {
                    name: "preparations-managed-attributes-section",
                    visible: true,
                    items: [
                      { name: "preparationManagedAttributes", visible: true },
                      {
                        name: "preparationManagedAttributesOrder",
                        visible: true
                      }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await waitForLoadingToDisappear();

      // Every individual Preparation field is correctly hidden:
      expect(
        wrapper.container.querySelector(".preparation-type")
      ).not.toBeInTheDocument();
      expect(
        wrapper.container.querySelector(".preservationType-field")
      ).not.toBeInTheDocument();

      // But the Preparation Managed Attributes section still shows, including its
      // "add an attribute" selector:
      expect(
        wrapper.getByText(/preparation managed attributes/i)
      ).toBeInTheDocument();
      expect(
        wrapper.container.querySelector(".visible-attribute-menu")
      ).toBeInTheDocument();
    });

    it("Still shows Organism Managed Attributes when every other Organism field is hidden by the Form Template.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms",
            organismsQuantity: 1,
            organism: [{ type: "organism" }]
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "organisms-component",
                visible: true,
                sections: [
                  {
                    name: "organisms-general-section",
                    visible: true,
                    items: [
                      { name: "organism[0].lifeStage", visible: false },
                      { name: "organism[0].sex", visible: false },
                      { name: "organism[0].remarks", visible: false },
                      {
                        name: "organism[0].dwcVernacularName",
                        visible: false
                      }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await waitForLoadingToDisappear();

      expect(
        wrapper.container.querySelector(".lifeStage-field")
      ).not.toBeInTheDocument();
      expect(
        within(
          wrapper.container.querySelector(".data-components") as HTMLElement
        ).getByText(/organism managed attributes/i)
      ).toBeInTheDocument();
    });

    it("Still shows Determination Managed Attributes when every other Determination field is hidden by the Form Template.", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms",
            organism: [
              {
                type: "organism",
                determination: [{ isPrimary: true }]
              }
            ]
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "organisms-component",
                visible: true,
                sections: [
                  {
                    name: "organism-verbatim-determination-section",
                    visible: true,
                    items: [
                      {
                        name: "organism[0].determination[0].verbatimScientificName",
                        visible: false
                      }
                    ]
                  },
                  {
                    name: "organism-determination-section",
                    visible: true,
                    items: [
                      {
                        name: "organism[0].determination[0].scientificName",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].scientificNameInput",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].determiner",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].determinedOn",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].determinationRemarks",
                        visible: false
                      }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await waitForLoadingToDisappear();

      expect(
        wrapper.container.querySelector(".verbatimScientificName-field")
      ).not.toBeInTheDocument();
      expect(
        within(
          wrapper.container.querySelector(".data-components") as HTMLElement
        ).getByText(/determination managed attributes/i)
      ).toBeInTheDocument();
    });

    it("Hides the whole 'Determination' and 'Type Specimen' sections when every field within them is hidden by the Form Template", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms",
            organism: [
              {
                type: "organism",
                determination: [{ isPrimary: true }]
              }
            ]
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "organisms-component",
                visible: true,
                sections: [
                  {
                    name: "organism-verbatim-determination-section",
                    visible: true,
                    items: [
                      {
                        name: "organism[0].determination[0].verbatimScientificName",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].verbatimDeterminer",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].verbatimDate",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].verbatimRemarks",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].transcriberRemarks",
                        visible: false
                      }
                    ]
                  },
                  {
                    name: "organism-determination-section",
                    visible: true,
                    items: [
                      {
                        name: "organism[0].determination[0].scientificName",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].scientificNameInput",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].determiner",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].determinedOn",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].determinationRemarks",
                        visible: false
                      }
                    ]
                  },
                  {
                    name: "organism-type-specimen-section",
                    visible: true,
                    items: [
                      {
                        name: "organism[0].determination[0].typeStatus",
                        visible: false
                      },
                      {
                        name: "organism[0].determination[0].typeStatusEvidence",
                        visible: false
                      }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await waitForLoadingToDisappear();

      // Nothing is checked in any of these three sections, so none of them should
      // render at all - not even their empty legend/fieldset:
      expect(
        wrapper.queryByText("Verbatim Determination")
      ).not.toBeInTheDocument();
      expect(wrapper.queryByText("Determination")).not.toBeInTheDocument();
      expect(wrapper.queryByText("Type Specimen")).not.toBeInTheDocument();

      // Managed Attributes is a separate, always-shown section - unaffected by the above:
      expect(
        within(
          wrapper.container.querySelector(".data-components") as HTMLElement
        ).getByText(/determination managed attributes/i)
      ).toBeInTheDocument();
    });

    it("Hides the whole 'Collecting Event Details' section when every field within it is hidden by the Form Template, while a sibling section sharing the same component stays visible", async () => {
      const wrapper = mountWithAppContext(
        <MaterialSampleForm
          materialSample={{
            type: "material-sample",
            group: "test-group",
            materialSampleName: "test-ms"
          }}
          formTemplate={{
            type: "form-template",
            components: [
              {
                name: "collecting-event-component",
                visible: true,
                sections: [
                  {
                    name: "collecting-event-details",
                    visible: true,
                    items: [
                      {
                        name: "expedition",
                        visible: true,
                        defaultValue: {
                          id: "expedition-1",
                          type: "expedition",
                          name: "Test Expedition"
                        }
                      },
                      { name: "site", visible: false }
                    ]
                  },
                  {
                    name: "collecting-event-additional-details-section",
                    visible: true,
                    items: [
                      { name: "habitat", visible: false },
                      { name: "host", visible: false },
                      { name: "collectionMethod", visible: false },
                      { name: "substrate", visible: false },
                      { name: "dwcMinimumElevationInMeters", visible: false },
                      { name: "dwcMaximumElevationInMeters", visible: false },
                      { name: "dwcMinimumDepthInMeters", visible: false },
                      { name: "dwcMaximumDepthInMeters", visible: false },
                      { name: "remarks", visible: false }
                    ]
                  }
                ]
              }
            ]
          }}
          onSaved={mockOnSaved}
        />,
        testCtx
      );

      await waitForLoadingToDisappear();

      // Nothing is checked in the "additional details" section (habitat, host, etc.),
      // so its box should not render at all - not even its empty legend/fieldset:
      expect(
        wrapper.queryByText("Collecting Event Details")
      ).not.toBeInTheDocument();

      // Expedition is visible (a sibling box sharing the "collecting-event-details"
      // section id) and must not be affected by the above:
      expect(
        within(
          wrapper.container.querySelector(".data-components") as HTMLElement
        ).getByText(/expedition & site/i)
      ).toBeInTheDocument();
      expect(
        wrapper.container.querySelector(".expedition-field")
      ).toBeInTheDocument();
    });
  });
});
