import { ResourceWithHooks } from "common-ui";
import { InputResource } from "kitsu";
import { useState } from "react";
import { mountWithAppContext } from "common-ui";
import { MaterialSample } from "../../../types/collection-api";
import {
  getSampleBulkOverrider,
  useRefHookFormProps
} from "../../bulk-material-sample/MaterialSampleBulkEditor";
import { useMaterialSampleFormTemplateSelectState } from "../../collection/form-template/useMaterialSampleFormTemplateSelectState";
import { MaterialSampleFormProps } from "../../collection/material-sample/MaterialSampleForm";
import { BulkNavigatorTab } from "../BulkEditNavigator";
import { useBulkEditTab } from "../useBulkEditTab";
import { fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { clearAndType } from "common-ui";
import "@testing-library/jest-dom";
import { useSearchWsCustomQuery } from "../../../../common-ui/lib/search/useSearchWsCustomQuery";
import { DISPOSITION_VOCABULARY_PATH } from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";

/**
 * Reusable mock block for tests that render components using `useSearchWsCustomQuery`.
 * Copy this block into other test files to avoid real search-ws API calls.
 */
jest.mock("../../../../common-ui/lib/search/useSearchWsCustomQuery", () => {
  const actual = jest.requireActual(
    "../../../../common-ui/lib/search/useSearchWsCustomQuery"
  );
  return {
    ...actual,
    useSearchWsCustomQuery: jest
      .fn()
      .mockReturnValue({ loading: false, response: { data: [] } })
  };
});

function mockUseSearchWsResults(data: any[] = []) {
  (useSearchWsCustomQuery as jest.Mock).mockReturnValue({
    loading: false,
    response: { data }
  });
}

const mockSubmitOverride = jest.fn();

interface BulkEditTabProps {
  baseSample?: InputResource<MaterialSample>;
}

/** Test component to test the Bulk Edit Tab in isolation. */
function BulkEditTab({ baseSample }: BulkEditTabProps) {
  // Allow selecting a custom view for the form:
  const {
    sampleFormTemplate,
    visibleManagedAttributeKeys,
    materialSampleInitialValues,
    collectingEventInitialValues
  } = useMaterialSampleFormTemplateSelectState({});

  const [selectedTab] = useState<BulkNavigatorTab | ResourceWithHooks>();

  const {
    bulkEditFormRef,
    bulkEditSampleHook,
    materialSampleForm
  }: {
    bulkEditFormRef;
    bulkEditSampleHook;
    sampleHooks: any;
    materialSampleForm: React.JSX.Element;
    formTemplateProps: Partial<MaterialSampleFormProps>;
  } = useRefHookFormProps(
    [baseSample],
    visibleManagedAttributeKeys,
    selectedTab,
    sampleFormTemplate,
    materialSampleInitialValues,
    collectingEventInitialValues
  );
  function sampleBulkOverrider() {
    /** Sample input including blank/empty fields. */
    return getSampleBulkOverrider(bulkEditFormRef, bulkEditSampleHook);
  }

  const { bulkEditTab } = useBulkEditTab({
    resourceHooks: [],
    resourceForm: materialSampleForm,
    bulkEditFormRef
  });

  return (
    <div>
      {bulkEditTab.content(true)}
      <button
        className="set-parent"
        type="button"
        onClick={() => {
          const formik = bulkEditFormRef.current;
          if (formik) {
            formik.setValues({
              ...formik.values,
              parentMaterialSample: {
                id: "parent-1",
                type: "material-sample",
                materialSampleName: "Parent Sample"
              }
            });
          }
        }}
      >
        Set Parent
      </button>
      <button
        className="get-overrides"
        type="button"
        onClick={async () => {
          mockSubmitOverride(
            await sampleBulkOverrider()(
              baseSample || { type: "material-sample" }
            )
          );
        }}
      >
        Get Overrides
      </button>
    </div>
  );
}

const mockGet = jest.fn<any, any>(async (path, params) => {
  switch (path) {
    case "collection-api/controlled-vocabulary-item":
      if (params?.filter?.key?.IN) {
        const keys = params.filter.key.IN.split(",");
        return {
          data: keys.map((key) => ({
            id: key,
            type: "controlled-vocabulary-item",
            vocabularyElementType: "STRING",
            dinaComponent: "MATERIAL_SAMPLE",
            key,
            name: `Managed Attribute ${key}`
          }))
        };
      }
      if (params?.filter?.key?.EQ === "a") {
        return {
          data: [
            {
              id: "1",
              type: "controlled-vocabulary-item",
              vocabularyElementType: "STRING",
              dinaComponent: "MATERIAL_SAMPLE",
              key: "a",
              name: "Managed Attribute 1"
            }
          ]
        };
      }
      if (params?.filter?.key?.EQ === "b") {
        return {
          data: [
            {
              id: "2",
              type: "controlled-vocabulary-item",
              vocabularyElementType: "STRING",
              dinaComponent: "MATERIAL_SAMPLE",
              key: "b",
              name: "Managed Attribute 2"
            }
          ]
        };
      }
      if (params?.filter?.key?.EQ === "c") {
        return {
          data: [
            {
              id: "3",
              type: "controlled-vocabulary-item",
              vocabularyElementType: "STRING",
              dinaComponent: "MATERIAL_SAMPLE",
              key: "c",
              name: "Managed Attribute 3"
            }
          ]
        };
      }
      // return all for the multiselect dropdown
      return {
        data: [
          {
            id: "1",
            type: "controlled-vocabulary-item",
            vocabularyElementType: "STRING",
            dinaComponent: "MATERIAL_SAMPLE",
            key: "a",
            name: "Managed Attribute 1"
          },
          {
            id: "2",
            type: "controlled-vocabulary-item",
            vocabularyElementType: "STRING",
            dinaComponent: "MATERIAL_SAMPLE",
            key: "b",
            name: "Managed Attribute 2"
          },
          {
            id: "3",
            type: "controlled-vocabulary-item",
            vocabularyElementType: "STRING",
            dinaComponent: "MATERIAL_SAMPLE",
            key: "c",
            name: "Managed Attribute 3"
          }
        ]
      };
    case "agent-api/person":
    case "collection-api/collection":
    case "collection-api/collection-method":
    case "collection-api/collecting-event":
    case "collection-api/material-sample":
    case "collection-api/material-sample-type":
    case "collection-api/project":
    case "collection-api/vocabulary2/materialSampleState":
    case DISPOSITION_VOCABULARY_PATH:
    case "collection-api/preparation-type":
    case "objectstore-api/metadata":
    case "user-api/group":
    case "user-api/user":
    case "collection-api/storage-unit":
    case "collection-api/storage-unit-type":
    case "collection-api/vocabulary2/degreeOfEstablishment":
    case "collection-api/vocabulary2/srs":
    case "collection-api/controlled-vocabulary-item?filter[controlledVocabulary.key][EQ]=coordinate_format":
    case "collection-api/form-template":
      return { data: [] };
  }
});

const mockSave = jest.fn<any, any>((ops) =>
  ops.map((op) => ({
    ...op.resource,
    id: op.resource.id ?? "11111111-1111-1111-1111-111111111111"
  }))
);

const testCtx = {
  apiContext: {
    apiClient: { get: mockGet },
    save: mockSave
  }
};

describe("Material sample bulk edit tab", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSearchWsResults();
  });

  it("assigns a new parent sample via bulk edit", async () => {
    const wrapper = mountWithAppContext(<BulkEditTab />, testCtx);

    await waitFor(() =>
      expect(
        wrapper.getByRole("button", { name: /get overrides/i })
      ).toBeInTheDocument()
    );

    // Set the parent on the bulk edit form programmatically
    await userEvent.click(wrapper.getByRole("button", { name: /set parent/i }));

    // Request overrides and assert parent is present
    await userEvent.click(
      wrapper.getByRole("button", { name: /get overrides/i })
    );

    await waitFor(() => expect(mockSubmitOverride).toHaveBeenCalled());

    const overridden = mockSubmitOverride.mock.calls[0][0];
    expect(overridden.parentMaterialSample).toBeDefined();
    expect(overridden.parentMaterialSample.id).toEqual("parent-1");
  });

  it("Without changing any fields, overrides nothing", async () => {
    const wrapper = mountWithAppContext(<BulkEditTab />, testCtx);
    await waitFor(() => {
      expect(
        wrapper.getByRole("button", { name: /get overrides/i })
      ).toBeInTheDocument();
    });

    await userEvent.click(
      wrapper.getByRole("button", { name: /get overrides/i })
    );

    await waitFor(() => {
      expect(mockSubmitOverride).lastCalledWith({
        type: "material-sample"
      });
    });
  });

  it("Overrides the barcode field", async () => {
    const wrapper = mountWithAppContext(
      <BulkEditTab
        baseSample={{
          type: "material-sample",
          materialSampleName: "test-sample",
          barcode: "test-barcode-original"
        }}
      />,
      testCtx
    );
    await waitFor(() => {
      expect(
        wrapper.getByRole("textbox", { name: /barcode/i })
      ).toBeInTheDocument();
    });

    // Update the barcode
    await clearAndType(
      wrapper.getByRole("textbox", { name: /barcode/i }),
      "test-barcode-override"
    );

    await userEvent.click(
      wrapper.getByRole("button", { name: /get overrides/i })
    );

    await waitFor(() => {
      expect(mockSubmitOverride).lastCalledWith({
        type: "material-sample",
        materialSampleName: "test-sample",
        barcode: "test-barcode-override"
      });
    });
  });

  it("Overrides only the linked resources after enabling all data components", async () => {
    const wrapper = mountWithAppContext(
      <BulkEditTab
        baseSample={{
          type: "material-sample",
          materialSampleName: "test-sample"
        }}
      />,
      testCtx
    );
    // Wait for a part of the page to be loaded in.
    await waitFor(() =>
      expect(wrapper.getByText(/collecting event/i)).toBeInTheDocument()
    );

    // Enable all data components...
    const switches = wrapper.container.querySelectorAll(
      ".material-sample-nav .react-switch-bg"
    );
    for (const switchFound of Array.from(switches)) {
      await waitFor(() => expect(switchFound).toBeInTheDocument());
      await userEvent.click(switchFound);
    }

    await waitFor(() => {
      expect(
        wrapper.getByRole("button", { name: /get overrides/i })
      ).toBeInTheDocument();
    });
    await userEvent.click(
      wrapper.getByRole("button", { name: /get overrides/i })
    );

    await waitFor(() => {
      expect(mockSubmitOverride).lastCalledWith({
        // Keeps the name and type:
        type: "material-sample",
        materialSampleName: "test-sample",
        // Sets the default organism because it's enabled and there are no values set in the other tabs:
        organism: [{}],
        organismsQuantity: 1
      });
    });
  });

  it("Combines managed attribute values from the original and the bulk override.", async () => {
    const wrapper = mountWithAppContext(
      <BulkEditTab
        baseSample={{
          type: "material-sample",
          materialSampleName: "test-sample",
          managedAttributes: {
            a: "value A",
            b: "value B"
          }
        }}
      />,
      testCtx
    );
    await waitFor(() => {
      expect(
        wrapper.getByRole("combobox", {
          name: /search for a managed attribute to add/i
        })
      ).toBeInTheDocument();
    });

    const managedAttributesVisible = wrapper.getByRole("combobox", {
      name: /search for a managed attribute to add/i
    });

    // Select the "B" managed attribute to display.
    fireEvent.focus(managedAttributesVisible);
    await userEvent.type(managedAttributesVisible, "Managed Attribute 2");
    fireEvent.keyDown(managedAttributesVisible, { key: "ArrowDown" });

    await waitFor(() => {
      expect(
        wrapper.getByRole("option", { name: /managed attribute 2/i })
      ).toBeInTheDocument();
    });
    await userEvent.click(
      wrapper.getByRole("option", { name: /managed attribute 2/i })
    );

    // Select the "C" managed attribute to display.
    fireEvent.focus(managedAttributesVisible);
    await clearAndType(managedAttributesVisible, "Managed Attribute 3");
    fireEvent.keyDown(managedAttributesVisible, { key: "ArrowDown" });
    await waitFor(() => {
      expect(
        wrapper.getByRole("option", { name: /managed attribute 3/i })
      ).toBeInTheDocument();
    });
    await userEvent.click(
      wrapper.getByRole("option", { name: /managed attribute 3/i })
    );

    await new Promise((resolve) => setTimeout(resolve, 200));

    const textboxB = (await waitFor(() =>
      wrapper.container.querySelector(".managedAttributes_b-field input")
    )) as Element;
    const textboxC = (await waitFor(() =>
      wrapper.container.querySelector(".managedAttributes_c-field input")
    )) as Element;

    await clearAndType(textboxB, "new-b-value");
    await clearAndType(textboxC, "new-c-value");

    await userEvent.click(
      wrapper.getByRole("button", { name: /get overrides/i })
    );

    await waitFor(() => {
      expect(mockSubmitOverride).lastCalledWith({
        // Keeps the name and type:
        type: "material-sample",
        materialSampleName: "test-sample",
        managedAttributes: {
          a: "value A",
          b: "new-b-value",
          c: "new-c-value"
        }
      });
    });
  });
});
