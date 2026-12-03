import "@testing-library/jest-dom";
import { waitFor } from "@testing-library/react";
import { mountWithAppContext } from "../../test-util/mock-app-context";
import { NotificationCard } from "../NotificationCard";

describe("ExportReadyNotification", () => {
  it.each([
    {
      exportKind: "dataset",
      type: "DATA_EXPORT_READY",
      title: "Data Export Ready",
      exportType: "DWCA",
      expectedTitle: "Darwin Core Archive Ready",
      expectedIcon: "svg.text-primary"
    },
    {
      exportKind: "spreadsheet",
      type: "DATA_EXPORT_READY",
      title: "Data Export Ready",
      exportType: "TABULAR_DATA",
      expectedTitle: "Data Export Ready",
      expectedIcon: "svg.text-success"
    },
    {
      exportKind: "object",
      type: "OBJECT_EXPORT_READY",
      title: "Object Export Ready",
      exportType: "OBJECT_ARCHIVE",
      expectedTitle: "Object Export Ready",
      expectedIcon: "svg.text-primary"
    }
  ])(
    "Shows the title and icon of a $exportKind export",
    async ({ type, title, exportType, expectedTitle, expectedIcon }) => {
      const mockGet = jest.fn(async () => ({
        data: {
          id: "export-1",
          type: "data-export",
          name: "My export",
          exportType
        }
      }));

      const wrapper = mountWithAppContext(
        <NotificationCard
          onMarkAsRead={jest.fn()}
          onDeleted={jest.fn()}
          notification={{
            id: "1",
            userIdentifier: "test-user",
            group: "aafc",
            type,
            title,
            message: "",
            notificationParams: { id: "export-1" },
            status: "NEW",
            createdOn: "2024-01-15T10:00:00Z"
          }}
        />,
        { apiContext: { apiClient: { get: mockGet } as any } }
      );

      await waitFor(() => {
        expect(wrapper.getByText("My export")).toBeInTheDocument();
      });

      // The dataset title is set by an effect, one render after the export loads.
      await waitFor(() => {
        expect(wrapper.getByText(expectedTitle)).toBeInTheDocument();
      });
      expect(wrapper.container.querySelector(expectedIcon)).toBeInTheDocument();
      expect(
        wrapper.getByRole("button", { name: /^download$/i })
      ).toBeInTheDocument();
    }
  );
});
