import { DinaForm, mountWithAppContext } from "common-ui";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { OrganismsField } from "../OrganismsField";

const mockGet = jest.fn<any, any>(async () => ({
  data: [],
  meta: { totalResourceCount: 0 }
}));

const apiContext = {
  apiClient: {
    get: mockGet,
    axios: { get: jest.fn(), post: jest.fn() }
  },
  bulkGet: jest.fn<any, any>(async (paths: string[]) => paths.map(() => null))
} as any;

function renderOrganisms(quantity: number, readOnly: boolean) {
  return mountWithAppContext(
    <DinaForm
      readOnly={readOnly}
      initialValues={{
        group: "test-group",
        organismsQuantity: quantity,
        organismsIndividualEntry: true,
        organism: Array.from({ length: quantity }, (_, index) => ({
          type: "organism",
          id: `organism-${index}`,
          remarks: `Organism remarks ${index + 1}`
        }))
      }}
    >
      <OrganismsField name="organism" />
    </DinaForm>,
    { apiContext }
  );
}

describe("OrganismsField default expansion", () => {
  beforeEach(jest.clearAllMocks);

  it.each([true, false])(
    "Expands a single organism by default (readOnly=%s)",
    async (readOnly) => {
      const wrapper = renderOrganisms(1, readOnly);

      await waitFor(() => {
        expect(
          wrapper.container.querySelectorAll(".expand-organism")
        ).toHaveLength(1);

        expect(wrapper.container.querySelector(".expand-organism")).toHaveClass(
          "is-expanded"
        );

        expect(
          wrapper.container.querySelector(".organism-state-field")
        ).toBeInTheDocument();
      });
    }
  );

  it.each([true, false])(
    "Collapses multiple organisms by default (readOnly=%s)",
    async (readOnly) => {
      const wrapper = renderOrganisms(3, readOnly);

      await waitFor(() => {
        const buttons = wrapper.container.querySelectorAll(".expand-organism");

        expect(buttons).toHaveLength(3);

        buttons.forEach((button) => {
          expect(button).toHaveClass("not-expanded");
        });

        expect(
          wrapper.container.querySelectorAll(".organism-state-field")
        ).toHaveLength(0);
      });

      const buttons = wrapper.container.querySelectorAll(".expand-organism");

      await userEvent.click(buttons[1]);

      await waitFor(() => {
        expect(buttons[0]).toHaveClass("not-expanded");
        expect(buttons[1]).toHaveClass("is-expanded");
        expect(buttons[2]).toHaveClass("not-expanded");

        expect(
          wrapper.container.querySelectorAll(".organism-state-field")
        ).toHaveLength(1);
      });

      await userEvent.click(buttons[1]);

      await waitFor(() => {
        expect(buttons[1]).toHaveClass("not-expanded");

        expect(
          wrapper.container.querySelectorAll(".organism-state-field")
        ).toHaveLength(0);
      });
    }
  );
});
