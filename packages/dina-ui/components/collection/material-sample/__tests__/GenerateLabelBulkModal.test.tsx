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
});
