import { mountWithAppContext } from "common-ui";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { TAXONOMIC_RANK_VOCABULARY_PATH } from "../../../controlled-vocabulary/controlledVocabularyItemUtils";
import {
  ClassificationField,
  sortClassificationItems
} from "../ClassificationField";

const RANK_KEYS = ["kingdom", "family", "genus", "species", "subspecies"];

const mockGet = jest.fn(async (path) =>
  path === TAXONOMIC_RANK_VOCABULARY_PATH
    ? {
        data: RANK_KEYS.map((key) => ({
          id: key,
          type: "controlled-vocabulary-item",
          key,
          name: key,
          multilingualTitle: { titles: [{ lang: "en", title: key }] }
        }))
      }
    : { data: [] }
);

describe("ClassificationField", () => {
  describe("sortClassificationItems", () => {
    it("Sorts known ranks into the rank order.", () => {
      const sorted = sortClassificationItems(
        [
          { classificationRanks: "kingdom", classificationPath: "Animalia" },
          {
            classificationRanks: "species",
            classificationPath: "Carabus nemoralis"
          },
          { classificationRanks: "genus", classificationPath: "Carabus" }
        ],
        RANK_KEYS
      );
      expect(sorted.map((item) => item.classificationRanks)).toEqual([
        "kingdom",
        "genus",
        "species"
      ]);
      expect(sorted.map((item) => item.classificationPath)).toEqual([
        "Animalia",
        "Carabus",
        "Carabus nemoralis"
      ]);
    });

    it("Keeps rows with an empty or unknown rank in place.", () => {
      const sorted = sortClassificationItems(
        [
          { classificationRanks: "species", classificationPath: "S" },
          { classificationRanks: "", classificationPath: "Unranked" },
          { classificationRanks: "genus", classificationPath: "G" },
          { classificationRanks: "superfamily", classificationPath: "Unknown" }
        ],
        RANK_KEYS
      );
      expect(sorted.map((item) => item.classificationPath)).toEqual([
        "G",
        "Unranked",
        "S",
        "Unknown"
      ]);
    });
  });

  it("Doesn't clear out-of-order saved ranks when a value is edited.", async () => {
    const mockOnChange = jest.fn();
    mountWithAppContext(
      <ClassificationField
        // Saved in spreadsheet column order by a workbook import: species before genus.
        initValue={{
          classificationRanks: "kingdom|species|genus",
          classificationPath: "Animalia|Carabus nemoralis|Carabus"
        }}
        onChange={mockOnChange}
      />,
      { apiContext: { apiClient: { get: mockGet } as any } }
    );

    const kingdomValue = await screen.findByDisplayValue("Animalia");
    await waitFor(() =>
      expect(
        screen.getAllByRole("textbox").map((input: any) => input.value)
      ).toEqual(["Animalia", "Carabus", "Carabus nemoralis"])
    );

    await userEvent.type(kingdomValue, "x");

    expect(mockOnChange).toHaveBeenLastCalledWith({
      classificationRanks: "kingdom|genus|species",
      classificationPath: "Animaliax|Carabus|Carabus nemoralis",
      isManual: true
    });
  });
});
