import { createReportRequestPayload } from "../reportRequestPayload";

describe("createReportRequestPayload", () => {
  it("Creates one report element for each selected resource.", () => {
    const resources = [
      { id: "sample-1", barcode: "barcode-1", materialSampleName: "Sample 1" },
      { id: "sample-2", barcode: "barcode-2", materialSampleName: "Sample 2" }
    ];

    expect(
      createReportRequestPayload({
        group: "aafc",
        reportTemplateUUID: "template-1",
        resources,
        includesBarcode: true
      })
    ).toEqual({
      data: {
        type: "report-request",
        attributes: {
          group: "aafc",
          reportTemplateUUID: "template-1",
          payload: {
            elements: [
              {
                barcode: { id: "barcode-1", content: "sample-1" },
                data: { attributes: resources[0] }
              },
              {
                barcode: { id: "barcode-2", content: "sample-2" },
                data: { attributes: resources[1] }
              }
            ]
          }
        }
      }
    });
  });

  it("Leaves barcode content empty when the selected template excludes barcodes.", () => {
    expect(
      createReportRequestPayload({
        group: "aafc",
        reportTemplateUUID: "template-1",
        resources: [{ id: "sample-1", barcode: "barcode-1" }],
        includesBarcode: false
      }).data.attributes.payload.elements
    ).toEqual([
      {
        barcode: { id: "barcode-1", content: "" },
        data: { attributes: { id: "sample-1", barcode: "barcode-1" } }
      }
    ]);
  });
});
