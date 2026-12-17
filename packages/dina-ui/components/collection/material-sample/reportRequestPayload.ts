interface ReportLabelResource {
  id: string;
  barcode?: string;
}

interface CreateReportRequestPayloadParams<
  TResource extends ReportLabelResource
> {
  group: string | undefined;
  reportTemplateUUID: string;
  resources: TResource[];
  includesBarcode?: boolean;
}

/**
 * Builds the dina-export-api report-request body, with one element per resource so a
 * single request can render multiple labels into one file.
 */
export function createReportRequestPayload<
  TResource extends ReportLabelResource
>({
  group,
  reportTemplateUUID,
  resources,
  includesBarcode
}: CreateReportRequestPayloadParams<TResource>) {
  return {
    data: {
      type: "report-request",
      attributes: {
        group,
        reportTemplateUUID,
        payload: {
          elements: resources.map((resource) => ({
            barcode: {
              id: resource.barcode ?? "",
              content: includesBarcode ? resource.id : ""
            },
            data: {
              attributes: resource
            }
          }))
        }
      }
    }
  };
}
