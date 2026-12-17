import {
  getOrganismSummary,
  ORGANISM_REMARKS_PREVIEW_LENGTH
} from "../organismUtils";

describe("getOrganismSummary", () => {
  it("summarizes an explicitly designated target organism", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        isTarget: true,
        determination: [
          {
            isPrimary: true,
            scientificName: "Formica fusca"
          }
        ],
        managedAttributes: {
          body_part: "Body"
        },
        remarks: "Complete specimen"
      })
    ).toEqual({
      scientificName: "Formica fusca",
      bodyPart: "Body",
      remarksPreview: "Complete specimen",
      isTarget: true
    });
  });

  it("preserves the existing verbatim scientific name preference", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        determination: [
          {
            isPrimary: true,
            scientificName: "Formica fusca",
            verbatimScientificName: "Formica sp."
          }
        ]
      }).scientificName
    ).toBe("Formica sp.");
  });

  it("prefers a named primary determination", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        determination: [
          {
            isPrimary: false,
            scientificName: "Formica sp."
          },
          {
            isPrimary: true,
            scientificName: "Formica fusca"
          }
        ]
      }).scientificName
    ).toBe("Formica fusca");
  });

  it("falls back to an available scientific name", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        determination: [
          { isPrimary: true },
          {
            isPrimary: false,
            scientificName: "Formicidae"
          }
        ]
      }).scientificName
    ).toBe("Formicidae");
  });

  it("summarizes a remarks-only organism", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        isTarget: false,
        remarks: "Stellate hair inclusion"
      })
    ).toEqual({
      scientificName: "",
      bodyPart: "",
      remarksPreview: "Stellate hair inclusion",
      isTarget: false
    });
  });

  it("summarizes an organism with only a body part", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        managedAttributes: {
          body_part: "Wing"
        }
      }).bodyPart
    ).toBe("Wing");
  });

  it("truncates long remarks", () => {
    const summary = getOrganismSummary({
      type: "organism",
      remarks: "Long organism description ".repeat(20)
    });

    expect(summary.remarksPreview.length).toBeLessThanOrEqual(
      ORGANISM_REMARKS_PREVIEW_LENGTH
    );
    expect(summary.remarksPreview.endsWith("…")).toBe(true);
  });

  it("preserves remarks at the preview length limit", () => {
    const remarks = "a".repeat(ORGANISM_REMARKS_PREVIEW_LENGTH);

    expect(
      getOrganismSummary({
        type: "organism",
        remarks
      }).remarksPreview
    ).toBe(remarks);
  });

  it("normalizes whitespace in remarks", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        remarks: "  Small inclusion\n\n near wing  "
      }).remarksPreview
    ).toBe("Small inclusion near wing");
  });

  it("handles missing and empty organism information", () => {
    const expected = {
      scientificName: "",
      bodyPart: "",
      remarksPreview: "",
      isTarget: false
    };

    expect(getOrganismSummary()).toEqual(expected);
    expect(getOrganismSummary(null)).toEqual(expected);

    expect(
      getOrganismSummary({
        type: "organism",
        determination: null,
        remarks: "   ",
        isTarget: null
      })
    ).toEqual(expected);
  });

  it("does not confuse a primary determination with a target organism", () => {
    expect(
      getOrganismSummary({
        type: "organism",
        determination: [
          {
            isPrimary: true,
            scientificName: "Formica fusca"
          }
        ]
      }).isTarget
    ).toBe(false);
  });
});
