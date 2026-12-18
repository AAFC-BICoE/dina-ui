import {
  OperationsResponse,
  clearAndType,
  makeAxiosErrorMoreReadable
} from "common-ui";
import CollectingEventEditPage from "../../../../pages/collection/collecting-event/edit";
import { mountWithAppContext } from "common-ui";
import { Person } from "../../../../types/agent-api/resources/Person";
import { CollectingEvent } from "../../../../types/collection-api/resources/CollectingEvent";
import { CoordinateSystem } from "../../../../types/collection-api/resources/CoordinateSystem";
import { SRS } from "../../../../types/collection-api/resources/SRS";
import { fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

// Mock out the dynamic component, which should only be rendered in the browser
jest.mock("next/dynamic", () => () => {
  return function MockDynamicComponent() {
    return <div>Mock dynamic component</div>;
  };
});

// Mock out the Link component, which normally fails when used outside of a Next app.
jest.mock("next/link", () => ({ children }) => <div>{children}</div>);

jest.mock("next/router", () => ({
  useRouter: () => ({
    push: mockPush,
    query: mockQuery
  })
}));

/** Mock next.js' router "push" function for navigating pages. */
const mockPush = jest.fn();

/** The mock URL query string params. */
let mockQuery: any = {};

/** Mock Kitsu "get" method. */
const mockGet = jest.fn(async (model) => {
  // The get request will return the existing collecting-event.
  if (
    model ===
    "collection-api/collecting-event/1?include=collectors,attachment,collectionMethod,protocol,expedition,site"
  ) {
    return { data: testCollectingEvent() };
  } else if (model === "agent-api/person") {
    return { data: [testAgent()] };
  } else if (model === "collection-api/vocabulary2/srs") {
    return { data: [testSrs()] };
  } else if (
    model ===
    "collection-api/controlled-vocabulary-item?filter[controlledVocabulary.key][EQ]=coordinate_format"
  ) {
    return { data: [testCoordinates()] };
  } else if (model === "collection-api/collecting-event") {
    return { data: [] };
  } else if (
    model === "collection-api/controlled-vocabulary-item" ||
    model === "collection-api/collection-method"
  ) {
    return { data: [] };
  } else if (model === "user-api/group") {
    return { data: [] };
  } else if (model === "objectstore-api/metadata") {
    return { data: [] };
  }
});

// Mock API requests:
const mockPatch = jest.fn();

const mockBulkGet = jest.fn(async (paths) => {
  if (!paths.length) {
    return [];
  }
  if ((paths[0] as string).startsWith("/person/")) {
    return paths.map((path) => ({
      id: path.replace("/person/", ""),
      type: "agent"
    }));
  }
  if ((paths[0] as string).startsWith("/metadata/")) {
    return paths.map((path) => ({
      id: path.replace("/metadata/", ""),
      type: "metadata",
      originalFilename: "test-file"
    }));
  }
  console.warn("No mock value for bulkGet paths: ", paths);
});

const MOCK_POST_ERROR = (() => {
  const error = new Error() as any;
  error.isAxiosError = true;
  error.config = { url: "/collection-api/collecting-event" };
  error.response = {
    statusText: "500",
    data: {
      errors: [
        {
          status: "500 BAD_REQUEST",
          code: "500",
          title: "Bad request",
          detail: "test error detail",
          source: { pointer: "collecting-event" }
        }
      ]
    }
  };

  return error;
})();

const mockPost = jest.fn((path, contents) => {
  if (path === "search-api/search-ws/search") {
    return new Promise((resolve) => resolve);
  } else if (
    contents &&
    contents.data?.attributes?.verbatimEventDateTime === "error_trigger"
  ) {
    makeAxiosErrorMoreReadable(MOCK_POST_ERROR);
  }
});
const apiContext: any = {
  apiClient: { get: mockGet, axios: { patch: mockPatch, post: mockPost } },
  bulkGet: mockBulkGet
};

describe("collecting-event edit page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery = {};
  });
  it("Provides a form to add a collecting-event.", async () => {
    mockPost
      .mockReturnValueOnce(Promise.resolve("default"))
      .mockReturnValueOnce(
        Promise.resolve({
          data: {
            data: {
              attributes: {
                startEventDateTime: "12/21/2019T16:00",
                endEventDateTime: "12/22/2019T16:00",
                verbatimEventDateTime: "From 2019,12,21 4pm to 2019,12,22 4pm"
              },
              id: "1",
              type: "collecting-event"
            }
          },
          status: 201
        })
      );

    mockQuery = {};

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // Wait for the page to load.
    await waitFor(() => {
      // Find datetime fields
      expect(
        wrapper.getAllByRole("textbox", { name: /start event date time/i })
      ).toHaveLength(1);
      expect(
        wrapper.getAllByRole("textbox", { name: /end event date time/i })
      ).toHaveLength(1);
      expect(
        wrapper.getAllByRole("textbox", { name: /verbatim event datetime/i })
      ).toHaveLength(1);
    });

    // Edit the verbatim datetime
    await clearAndType(
      wrapper.getByRole("textbox", { name: /verbatim event datetime/i }),
      "From 2019,12,21 4pm to 2019,12,22 5pm"
    );

    // Edit the otherRecordNumbers
    await clearAndType(
      wrapper.getByRole("textbox", { name: /additional collection numbers/i }),
      "12\n23"
    );

    // Submit the form.
    fireEvent.submit(wrapper.container.querySelector("form")!);

    // Test expected API Response
    await waitFor(() => {
      expect(mockPost).lastCalledWith(
        "/collection-api/collecting-event",

        {
          data: {
            attributes: {
              dwcVerbatimCoordinateSystem: null,
              dwcVerbatimSRS: "WGS84 (EPSG:4326)",
              publiclyReleasable: false, // Default value
              verbatimEventDateTime: "From 2019,12,21 4pm to 2019,12,22 5pm",
              otherRecordNumbers: ["12", "23"],
              geoReferenceAssertions: [{ isPrimary: true }]
            },
            id: "00000000-0000-0000-0000-000000000000",
            type: "collecting-event"
          }
        },
        expect.anything()
      );
    });

    // The user should be redirected to the new collecting-event's details page.
    expect(mockPush).lastCalledWith("/collection/collecting-event/view?id=1");
  });

  it("Lets you add georeference assertions on a new Collecting Event.", async () => {
    // Return the collecting event so it can then be attached to the new georeference assertion:
    mockPost.mockReturnValueOnce(
      Promise.resolve({
        data: {
          data: {
            attributes: {
              startEventDateTime: "12/21/2019T16:00"
            },
            id: "1",
            type: "collecting-event"
          }
        }
      } as any)
    );

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // Edit the verbatim datetime
    await clearAndType(
      wrapper.getByRole("textbox", { name: /verbatim event datetime/i }),
      "From 2019,12,21 4pm to 2019,12,22 5pm"
    );

    // Change georeference values
    await clearAndType(
      wrapper.getByRole("textbox", { name: /decimal latitude/i }),
      "45.394728"
    );
    await clearAndType(
      wrapper.getByRole("textbox", { name: /decimal longitude/i }),
      "-75.701452"
    );
    await clearAndType(
      wrapper.getByRole("textbox", {
        name: /coordinate uncertainty in meters/i
      }),
      "5"
    );

    // Submit form
    fireEvent.submit(wrapper.container.querySelector("form")!);

    // Saves the collecting event and the georeference assertion in separate requests:
    // (The collecting event id is required to save the georeference assertion)
    await waitFor(() => {
      expect(mockPost).lastCalledWith(
        "/collection-api/collecting-event",
        {
          data: {
            attributes: {
              geoReferenceAssertions: [
                {
                  isPrimary: true,
                  dwcCoordinateUncertaintyInMeters: "5",
                  dwcDecimalLatitude: "45.394728",
                  dwcDecimalLongitude: "-75.701452"
                }
              ],
              dwcVerbatimSRS: "WGS84 (EPSG:4326)",
              dwcVerbatimCoordinateSystem: null,
              publiclyReleasable: false,
              verbatimEventDateTime: "From 2019,12,21 4pm to 2019,12,22 5pm"
            },
            id: "00000000-0000-0000-0000-000000000000",
            type: "collecting-event"
          }
        },
        expect.anything()
      );
    });
  });

  it("Provides a form to edit a collecting-event.", async () => {
    // The patch request will be successful.
    mockPatch.mockReturnValueOnce({
      data: [
        {
          data: testCollectingEvent(),
          status: 201
        }
      ] as OperationsResponse
    });

    mockQuery = { id: 1 };

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // The page should load initially with a loading spinner.
    expect(wrapper.getByText(/loading\.\.\./i)).toBeInTheDocument();

    // Wait for the form to load.
    await waitFor(() => {
      // Check that the existing value is in the field.
      expect(
        wrapper.getByRole("textbox", { name: /verbatim event datetime/i })
      ).toHaveDisplayValue("From 2019,12,21 4pm to 2019,12,22 4pm");
    });

    // Modify the value.
    await clearAndType(
      wrapper.getByRole("textbox", { name: /verbatim event datetime/i }),
      "From 2019,12,21 4pm to 2019,12,22 6pm"
    );

    // Submit the form.
    fireEvent.submit(wrapper.container.querySelector("form")!);

    // Test expected response.
    await waitFor(() => {
      expect(mockPatch).toBeCalledTimes(1);
      expect(mockPatch).lastCalledWith(
        "/collection-api/collecting-event/1",
        {
          data: {
            attributes: {
              verbatimEventDateTime: "From 2019,12,21 4pm to 2019,12,22 6pm"
            },
            id: "1",
            type: "collecting-event"
          }
        },
        expect.anything()
      );
    });
  });

  it("edit a collecting-event and set the otherRecordNumbers to empty", async () => {
    // The patch request will be successful.
    mockPatch.mockReturnValueOnce({
      data: [
        {
          data: testCollectingEvent(),
          status: 201
        }
      ] as OperationsResponse
    });

    mockQuery = { id: 1 };

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // The page should load initially with a loading spinner.
    expect(wrapper.getByText(/loading\.\.\./i)).toBeInTheDocument();

    // Wait for the form to load.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await waitFor(() => {
      // Expect the initial values to remain.
      expect(wrapper.getByDisplayValue("12 13 14")).toBeInTheDocument();
    });

    // Set the field to be empty.
    await userEvent.clear(wrapper.getByDisplayValue("12 13 14"));

    // Submit the form.
    fireEvent.submit(wrapper.container.querySelector("form")!);

    // Test expected response.
    await waitFor(() => {
      expect(mockPatch).toBeCalledTimes(1);
      expect(mockPatch).lastCalledWith(
        "/collection-api/collecting-event/1",
        {
          data: {
            attributes: {
              otherRecordNumbers: null
            },
            id: "1",
            type: "collecting-event"
          }
        },
        expect.anything()
      );
    });
  });

  it("Renders an error after form submit if one is returned from the back-end.", async () => {
    // The patch request will return an error.

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // Wait for the page to load.
    await waitFor(() => {
      expect(
        wrapper.getByRole("combobox", { name: /group select\.\.\./i })
      ).toBeInTheDocument();
    });

    // Change verbatimEventDateTime value to indicate error should be triggered.

    await clearAndType(
      wrapper.getByRole("textbox", {
        name: /verbatim event datetime/i
      }),
      "error_trigger"
    );

    // Submit the form.
    fireEvent.submit(wrapper.container.querySelector("form")!);

    const { title, detail } = MOCK_POST_ERROR.response.data.errors[0];

    await waitFor(() => {
      expect(
        wrapper.getByText((_, element) => {
          return !!(
            element &&
            element.classList.contains("error-message") &&
            element.textContent?.includes(title) &&
            element.textContent?.includes(detail)
          );
        })
      ).toBeInTheDocument();
    });
  });

  it("Lets you set the primary GeoReferenceAssertion.", async () => {
    mockQuery = {};
    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // The first assertion is already primary:
    await waitFor(() => {
      expect(
        wrapper.getByRole("button", { name: /^primary$/i })
      ).toBeDisabled();
    });

    // Add a second assertion, which becomes the active one:
    await userEvent.click(
      wrapper.getByRole("button", { name: /add assertion/i })
    );

    // Make 2nd assertion primary:
    await waitFor(() => {
      expect(
        wrapper.getByRole("button", { name: /set as primary/i })
      ).toBeEnabled();
    });
    await userEvent.click(
      wrapper.getByRole("button", { name: /set as primary/i })
    );

    // There should be 2 assertion cards, with the 2nd marked as primary:
    expect(
      wrapper.getAllByRole("button", { name: /^assertion \d/i })
    ).toHaveLength(2);
    expect(
      wrapper.getByRole("button", { name: /^assertion 1$/i })
    ).toBeInTheDocument();
    expect(
      wrapper.getByRole("button", { name: /^assertion 2\s*primary/i })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("Removing the second GeoReferenceAssertion keeps the first one.", async () => {
    mockQuery = {};
    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    // Fill in the first assertion:
    await clearAndType(
      wrapper.getByRole("textbox", { name: /decimal latitude/i }),
      "45.394728"
    );

    // Add a second assertion, which becomes the active one:
    await userEvent.click(
      wrapper.getByRole("button", { name: /add assertion/i })
    );
    await waitFor(() => {
      expect(
        wrapper.getAllByRole("button", { name: /^assertion \d/i })
      ).toHaveLength(2);
    });

    // Remove the second assertion:
    await userEvent.click(
      wrapper.getByRole("button", { name: /remove assertion/i })
    );

    // The first assertion is still shown:
    await waitFor(() => {
      expect(
        wrapper.getByRole("textbox", { name: /decimal latitude/i })
      ).toHaveDisplayValue("45.394728");
    });

    // And only the first assertion is saved:
    fireEvent.submit(wrapper.container.querySelector("form")!);
    await waitFor(() => {
      expect(mockPost).lastCalledWith(
        "/collection-api/collecting-event",
        expect.objectContaining({
          data: expect.objectContaining({
            attributes: expect.objectContaining({
              geoReferenceAssertions: [
                { isPrimary: true, dwcDecimalLatitude: "45.394728" }
              ]
            })
          })
        }),
        expect.anything()
      );
    });
  });

  it("Disables the coordinate fields when georeferencing is not possible.", async () => {
    mockQuery = {};
    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    await waitFor(() => {
      expect(
        wrapper.getByRole("button", { name: /^not possible$/i })
      ).toBeInTheDocument();
    });
    await userEvent.click(
      wrapper.getByRole("button", { name: /^not possible$/i })
    );

    await waitFor(() => {
      expect(
        wrapper.container.querySelector(".dwcDecimalLatitude input")
      ).toBeDisabled();
    });
    expect(
      wrapper.container.querySelector(".literalGeoreferencedBy input")
    ).toBeEnabled();
    // With only one assertion, the assertion list sidebar is not shown:
    expect(
      wrapper.queryByRole("button", { name: /^assertion 1/i })
    ).not.toBeInTheDocument();
  });

  it("Removes the coordinate system if there are no coordinates set.", async () => {
    mockQuery = {};

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    await waitFor(() => {
      expect(
        wrapper.getByRole("textbox", { name: /verbatim coordinate system/i })
      ).toHaveDisplayValue("");
    });

    fireEvent.submit(wrapper.container.querySelector("form")!);

    await waitFor(() => {
      expect(mockPost).lastCalledWith(
        "/collection-api/collecting-event",
        {
          data: {
            attributes: {
              dwcVerbatimCoordinateSystem: null,
              dwcVerbatimSRS: "WGS84 (EPSG:4326)",
              publiclyReleasable: false, // Default value
              geoReferenceAssertions: [{ isPrimary: true }]
            },
            id: "00000000-0000-0000-0000-000000000000",
            type: "collecting-event"
          }
        },
        expect.anything()
      );
    });
  });

  it("Displays collectors even when no collectionMethod is set", async () => {
    mockGet.mockImplementation(async (model) => {
      if (
        model ===
        "collection-api/collecting-event/1?include=collectors,attachment,collectionMethod,protocol,expedition,site"
      ) {
        return {
          data: {
            id: "1",
            type: "collecting-event",
            verbatimEventDateTime: "From 2019,12,21 4pm to 2019,12,22 4pm",
            group: "test group",
            geoReferenceAssertions: [{ isPrimary: true }],
            otherRecordNumbers: ["12", "13", "14"],
            attachment: [],
            collectors: [
              { id: "111", type: "person" },
              { id: "222", type: "person" }
            ],
            collectionMethod: undefined
          } as any
        };
      } else if (model === "agent-api/person") {
        return { data: [testAgent()] };
      } else if (model === "collection-api/vocabulary2/srs") {
        return { data: [testSrs()] };
      } else if (
        model ===
        "collection-api/controlled-vocabulary-item?filter[controlledVocabulary.key][EQ]=coordinate_format"
      ) {
        return { data: [testCoordinates()] };
      } else if (model === "collection-api/collecting-event") {
        return { data: [] };
      } else if (
        model === "collection-api/controlled-vocabulary-item" ||
        model === "collection-api/collection-method"
      ) {
        return { data: [] };
      } else if (model === "user-api/group") {
        return { data: [] };
      } else if (model === "objectstore-api/metadata") {
        return { data: [] };
      }
    });

    mockBulkGet.mockImplementation(async (paths: string[]) => {
      if (!paths.length) return [];
      if (
        (paths[0] as string).startsWith("/person/") ||
        (paths[0] as string).startsWith("person/")
      ) {
        return paths.map((path) => ({
          id: path.replace(/\/?person\//, ""),
          type: "person",
          displayName: `Person ${path.replace(/\/?person\//, "")}`
        }));
      }
      if (
        (paths[0] as string).startsWith("/metadata/") ||
        (paths[0] as string).startsWith("metadata/")
      ) {
        return paths.map((path) => ({
          id: path.replace(/\/?metadata\//, ""),
          type: "metadata",
          originalFilename: "test-file"
        }));
      }
    });

    mockQuery = { id: 1 };

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    await waitFor(() => {
      expect(
        wrapper.getByRole("textbox", { name: /verbatim event datetime/i })
      ).toHaveDisplayValue("From 2019,12,21 4pm to 2019,12,22 4pm");
    });

    // bulkGet should have been called to resolve the collector stubs from agent-api
    await waitFor(() => {
      expect(mockBulkGet).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.stringMatching(/\/?person\/111/),
          expect.stringMatching(/\/?person\/222/)
        ]),
        expect.objectContaining({ apiBaseUrl: "/agent-api" })
      );
    });

    // The resolved collectors should be visible as chips in the multi-select
    await waitFor(() => {
      expect(wrapper.getByText("Person 111")).toBeInTheDocument();
      expect(wrapper.getByText("Person 222")).toBeInTheDocument();
    });
  });

  it("Allows clearing collectors when a collectionMethod is set.", async () => {
    // Override bulkGet to handle all path formats used in this test
    mockBulkGet.mockImplementation(async (paths: string[]) => {
      if (!paths.length) return [];
      if ((paths[0] as string).match(/\/?person\//)) {
        return paths.map((path) => ({
          id: path.replace(/\/?person\//, ""),
          type: "person",
          displayName: `Person ${path.replace(/\/?person\//, "")}`
        }));
      }
      if ((paths[0] as string).match(/\/?metadata\//)) {
        return paths.map((path) => ({
          id: path.replace(/\/?metadata\/.*/, "").replace(/\/?metadata\//, ""),
          type: "metadata",
          originalFilename: "test-file"
        }));
      }
      return [];
    });

    mockPatch.mockReturnValueOnce({
      data: [
        {
          data: testCollectingEvent(),
          status: 201
        }
      ] as OperationsResponse
    });

    mockQuery = { id: 1 };

    const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
      apiContext
    });

    await waitFor(() => {
      expect(
        wrapper.getByRole("textbox", { name: /verbatim event datetime/i })
      ).toHaveDisplayValue("From 2019,12,21 4pm to 2019,12,22 4pm");
    });

    // Wait for collectors to be resolved and rendered.
    await waitFor(() => {
      expect(wrapper.getByText("Person 111")).toBeInTheDocument();
      expect(wrapper.getByText("Person 222")).toBeInTheDocument();
    });

    const removeButtons = wrapper.getAllByRole("button", { name: /remove/i });
    for (const button of removeButtons) {
      await userEvent.click(button);
    }

    // Verify collectors are gone.
    await waitFor(() => {
      expect(wrapper.queryByText("Person 111")).not.toBeInTheDocument();
      expect(wrapper.queryByText("Person 222")).not.toBeInTheDocument();
    });

    // Submit the form
    await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

    await waitFor(() => {
      expect(mockPatch).toBeCalledTimes(1);
      expect(mockPatch).lastCalledWith(
        "/collection-api/collecting-event/1",
        expect.objectContaining({
          data: expect.objectContaining({
            relationships: expect.objectContaining({
              collectors: {
                data: []
              }
            })
          })
        }),
        expect.anything()
      );
    });
  });

  describe("Removing field extensions", () => {
    async function mountWithExtensions() {
      mockPatch.mockReturnValueOnce({
        data: [
          { data: testCollectingEventWithExtensionValues(), status: 201 }
        ] as OperationsResponse
      });
      mockQuery = { id: 2 };

      const extensionGet = jest.fn(async (model) =>
        model ===
        "collection-api/collecting-event/2?include=collectors,attachment,collectionMethod,protocol,expedition,site"
          ? { data: testCollectingEventWithExtensionValues() }
          : { data: [] }
      );
      const wrapper = mountWithAppContext(<CollectingEventEditPage />, {
        apiContext: {
          ...apiContext,
          apiClient: { ...apiContext.apiClient, get: extensionGet }
        }
      });
      await waitFor(() =>
        expect(
          wrapper.container.querySelectorAll(
            "#collectingEventFieldExtensions .data-entry-block"
          )
        ).toHaveLength(2)
      );
      const extensionSection = within(
        wrapper.container.querySelector<HTMLElement>(
          "#collectingEventFieldExtensions"
        )!
      );
      return { wrapper, extensionSection };
    }

    async function expectExtensionValuesSaved(extensionValues: any) {
      await waitFor(() => {
        expect(mockPatch).toBeCalledTimes(1);
        expect(mockPatch).lastCalledWith(
          "/collection-api/collecting-event/2",
          {
            data: {
              attributes: { extensionValues },
              id: "2",
              type: "collecting-event"
            }
          },
          expect.anything()
        );
      });
    }

    it("Saves the remaining fields when one field is removed.", async () => {
      const { wrapper, extensionSection } = await mountWithExtensions();

      await userEvent.click(
        extensionSection.getAllByRole("button", { name: /^remove$/i })[0]
      );
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

      await expectExtensionValuesSaved({
        mixs_water_v4: { ammonium: "A2" },
        mixs_plant_associated_v4: { air_temp_regm: "B1" }
      });
    });

    it("Saves the remaining extensions when one extension is removed.", async () => {
      const { wrapper, extensionSection } = await mountWithExtensions();

      await userEvent.click(
        extensionSection.getAllByRole("button", {
          name: /remove extension/i
        })[1]
      );
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

      await expectExtensionValuesSaved({
        mixs_water_v4: { alkalinity: "A1", ammonium: "A2" }
      });
    });

    it("Saves an empty value when every extension is removed.", async () => {
      const { wrapper, extensionSection } = await mountWithExtensions();

      for (const button of extensionSection.getAllByRole("button", {
        name: /remove extension/i
      })) {
        await userEvent.click(button);
      }
      await userEvent.click(wrapper.getByRole("button", { name: /save/i }));

      await expectExtensionValuesSaved({});
    });
  });
});

function testCollectingEventWithExtensionValues(): CollectingEvent {
  return {
    id: "2",
    type: "collecting-event",
    group: "test group",
    extensionValues: {
      mixs_water_v4: { alkalinity: "A1", ammonium: "A2" },
      mixs_plant_associated_v4: { air_temp_regm: "B1" }
    }
  };
}

/** Test collecting-event with all fields defined. */
function testCollectingEvent(): CollectingEvent {
  return {
    id: "1",
    type: "collecting-event",
    startEventDateTime: "2019-11-11",
    endEventDateTime: "2019-11-12",
    verbatimEventDateTime: "From 2019,12,21 4pm to 2019,12,22 4pm",
    group: "test group",
    collectors: [
      { id: "111", type: "agent" },
      { id: "222", type: "agent" }
    ],
    otherRecordNumbers: ["12", "13", "14"],
    geoReferenceAssertions: [
      {
        isPrimary: true,
        dwcDecimalLongitude: 10,
        georeferencedBy: ["1"]
      }
    ],
    attachment: [
      { id: "88888", type: "metadata" },
      { id: "99999", type: "metadata" }
    ]
  };
}

function testAgent(): Person {
  return {
    displayName: "person a",
    email: "testperson@a.b",
    id: "1",
    type: "person",
    uuid: "323423-23423-234"
  };
}

function testSrs(): SRS {
  return { srs: ["NAD27 (EPSG:4276)", "WGS84 (EPSG:4326)"], type: "srs" };
}

function testCoordinates(): CoordinateSystem {
  return {
    coordinateSystem: ["decimal degrees", " degrees decimal"],
    type: "coordinate-system"
  };
}
