import "@testing-library/jest-dom";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mountWithAppContext } from "common-ui";
import { GenerateLabelBulkModal } from "../GenerateLabelBulkModal";

describe("GenerateLabelBulkModal", () => {
  it("Submits all selected samples as elements in one report request.", async () => {
    const resources = [
      {
        id: "sample-1",
        type: "material-sample",
        barcode: "barcode-1",
        materialSampleName: "Sample 1",
        identifiers: { "catalog-number": "CAT-1" },
        organism: []
      },
      {
        id: "sample-2",
        type: "material-sample",
        barcode: "barcode-2",
        materialSampleName: "Sample 2",
        identifiers: {},
        organism: []
      }
    ];
    const apiGet = jest.fn().mockResolvedValue({
      data: [
        {
          id: "template-1",
          type: "report-template",
          name: "Sample Labels",
          includesBarcode: true
        }
      ]
    });
    const bulkGet = jest.fn().mockResolvedValue(resources);
    const post = jest.fn().mockResolvedValue({
      data: { data: { id: "report-1" } }
    });
    const fileGet = jest.fn().mockResolvedValue({
      data: new Blob(),
      config: { url: "dina-export-api/file/report-1" }
    });
    const originalCreateObjectUrl = window.URL.createObjectURL;
    window.URL.createObjectURL = jest.fn().mockReturnValue("blob:test");
    const anchorClick = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    try {
      const wrapper = mountWithAppContext(
        <GenerateLabelBulkModal resourceIds={["sample-1", "sample-2"]} />,
        {
          apiContext: {
            apiClient: {
              get: apiGet,
              axios: { post, get: fileGet }
            },
            bulkGet
          } as any
        }
      );
      const generateButton = wrapper.getByRole("button", {
        name: "Generate Label"
      });

      await waitFor(() => expect(generateButton).toBeEnabled());
      await userEvent.click(generateButton);

      await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
      expect(post).toHaveBeenCalledWith(
        "dina-export-api/report-request",
        expect.objectContaining({
          data: expect.objectContaining({
            attributes: expect.objectContaining({
              payload: {
                elements: [
                  {
                    barcode: { id: "barcode-1", content: "sample-1" },
                    data: {
                      attributes: expect.objectContaining({
                        id: "sample-1",
                        identifiers: [
                          { type: "catalog-number", value: "CAT-1" }
                        ]
                      })
                    }
                  },
                  {
                    barcode: { id: "barcode-2", content: "sample-2" },
                    data: {
                      attributes: expect.objectContaining({
                        id: "sample-2",
                        identifiers: []
                      })
                    }
                  }
                ]
              }
            })
          })
        }),
        expect.any(Object)
      );
      expect(fileGet).toHaveBeenCalledWith("dina-export-api/file/report-1", {
        responseType: "blob"
      });
    } finally {
      window.URL.createObjectURL = originalCreateObjectUrl;
      anchorClick.mockRestore();
    }
  });

  it("Requests the view page includes and sends the included relationships on the label.", async () => {
    const resource = {
      id: "sample-1",
      type: "material-sample",
      barcode: "barcode-1",
      materialSampleName: "Sample 1",
      identifiers: {},
      collection: { id: "col-1", type: "collection", name: "Fish Collection" },
      collectingEvent: { id: "ce-1", type: "collecting-event" },
      preparationType: { id: "pt-1", type: "preparation-type", name: "Slide" },
      parentMaterialSample: {
        id: "parent-1",
        type: "material-sample",
        materialSampleName: "Parent"
      },
      storageUnitUsage: { id: "usage-1", type: "storage-unit-usage" },
      preparationProtocol: { id: "pp-1", type: "protocol", name: "Protocol" },
      preparationMethod: {
        id: "pm-1",
        type: "preparation-method",
        name: "Dry"
      },
      preparedBy: [{ id: "agent-1", type: "person", displayName: "Jane" }],
      projects: [{ id: "proj-1", type: "project", name: "Project" }],
      assemblages: [{ id: "asm-1", type: "assemblage", name: "Assemblage" }],
      organism: [
        {
          id: "org-1",
          type: "organism",
          lifeStage: "adult",
          determination: [{ scientificName: "Salmo salar" }]
        }
      ]
    };
    const apiGet = jest.fn().mockResolvedValue({
      data: [{ id: "template-1", type: "report-template", name: "Labels" }]
    });
    const bulkGet = jest.fn().mockResolvedValue([resource]);
    const post = jest.fn().mockResolvedValue({
      data: { data: { id: "report-1" } }
    });
    const fileGet = jest.fn().mockResolvedValue({
      data: new Blob(),
      config: { url: "dina-export-api/file/report-1" }
    });
    const originalCreateObjectUrl = window.URL.createObjectURL;
    window.URL.createObjectURL = jest.fn().mockReturnValue("blob:test");
    const anchorClick = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    try {
      const wrapper = mountWithAppContext(
        <GenerateLabelBulkModal resourceIds={["sample-1"]} />,
        {
          apiContext: {
            apiClient: { get: apiGet, axios: { post, get: fileGet } },
            bulkGet
          } as any
        }
      );
      const generateButton = wrapper.getByRole("button", {
        name: "Generate Label"
      });
      await waitFor(() => expect(generateButton).toBeEnabled());

      const requestedPaths: string[] = bulkGet.mock.calls[0][0];
      expect(requestedPaths).toHaveLength(1);
      const [path, query] = requestedPaths[0].split("?");
      expect(path).toEqual("material-sample/sample-1");
      const includes = new URLSearchParams(query).get("include")?.split(",");
      expect(includes).toEqual(
        expect.arrayContaining([
          "collection",
          "collectingEvent",
          "organism",
          "preparationType",
          "preparationProtocol",
          "preparationMethod",
          "preparedBy",
          "projects",
          "assemblages",
          "attachment",
          "parentMaterialSample",
          "storageUnitUsage"
        ])
      );

      await userEvent.click(generateButton);
      await waitFor(() => expect(post).toHaveBeenCalledTimes(1));

      const attributes =
        post.mock.calls[0][1].data.attributes.payload.elements[0].data
          .attributes;
      expect(attributes.collection).toEqual(resource.collection);
      expect(attributes.collectingEvent).toEqual(resource.collectingEvent);
      expect(attributes.preparationType).toEqual(resource.preparationType);
      expect(attributes.parentMaterialSample).toEqual(
        resource.parentMaterialSample
      );
      expect(attributes.storageUnitUsage).toEqual(resource.storageUnitUsage);
      expect(attributes.preparationProtocol).toEqual(
        resource.preparationProtocol
      );
      expect(attributes.preparationMethod).toEqual(resource.preparationMethod);
      expect(attributes.preparedBy).toEqual(resource.preparedBy);
      expect(attributes.projects).toEqual(resource.projects);
      expect(attributes.assemblages).toEqual(resource.assemblages);
      expect(attributes.organism).toEqual(resource.organism);
      expect(attributes.organismsQuantity).toEqual(1);
    } finally {
      window.URL.createObjectURL = originalCreateObjectUrl;
      anchorClick.mockRestore();
    }
  });
});
