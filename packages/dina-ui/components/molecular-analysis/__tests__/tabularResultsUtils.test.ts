import { toTabularResults, toVocabularyKey } from "../tabularResultsUtils";

const sheet = (...lines: string[][]) => ({
  0: {
    sheetName: "",
    rows: lines.map((content, rowNumber) => ({ rowNumber, content }))
  }
});

describe("toVocabularyKey", () => {
  // Expected keys are the output of VocabularyKeyHelper.generateKeyFromName in dina-base-api.
  it.each([
    ["KCB hit", "kcb_hit"],
    ["KCB_hit", "kcb_hit"],
    ["kcb_hit", "kcb_hit"],
    ["region__a", "region_a"],
    ["e.value", "e_value"],
    ["eValue", "e_value"],
    ["GCContent", "gc_content"],
    ["NRPSs", "nrp_ss"],
    ["evalue2", "evalue_2"],
    ["16S rRNA", "16_s_r_rna"],
    ["  % identity ", "identity"],
    ["Aa bb !! mySuperAttribute # 11", "aa_bb_my_super_attribute_11"],
    ["R\u00e9gion", "rgion"],
    ["Re\u0301gion", "re_gion"],
    ["\u00b5g/mL", "g_m_l"],
    ["###", ""],
    ["\u00e9", ""],
    [" ", ""]
  ])("converts %j to %j", (header, key) => {
    expect(toVocabularyKey(header)).toBe(key);
  });
});

describe("toTabularResults", () => {
  it("converts headers to vocabulary keys and pads short rows", () => {
    expect(
      toTabularResults(
        sheet(
          ["region", "Product", "KCB hit", "e.value"],
          ["1", "NRPS"],
          ["2", "T1PKS", "x", "1e-5"]
        )
      )
    ).toEqual({
      records: [
        { region: "1", product: "NRPS", kcb_hit: null, e_value: null },
        { region: "2", product: "T1PKS", kcb_hit: "x", e_value: "1e-5" }
      ]
    });
  });

  it("stores every row and ignores blank lines", () => {
    const rows = Array.from({ length: 600 }, (_, i) => [`${i}`, "a"]);
    const result = toTabularResults(sheet(["id", "v"], ...rows, [" ", " \t"]));
    expect((result as { records: unknown[] }).records).toHaveLength(600);
  });

  it("ignores blank headers and cells beyond the header count", () => {
    expect(
      toTabularResults(
        sheet(
          ["id", "", "value"],
          ["1", "ignored", "first", "extra"],
          ["2", "ignored", "second"]
        )
      )
    ).toEqual({
      records: [
        { id: "1", value: "first" },
        { id: "2", value: "second" }
      ]
    });
  });

  it("ignores headers with no letter or digit", () => {
    expect(
      toTabularResults(
        sheet(["id", "#", "value", "--"], ["1", "ignored", "first", "ignored"])
      )
    ).toEqual({ records: [{ id: "1", value: "first" }] });
    expect(toTabularResults(sheet(["id", "#"], ["1", "ignored"]))).toBe(
      "tabularResults_errorColumns"
    );
  });

  it("saves blank cells as null", () => {
    expect(
      toTabularResults(sheet(["id", "value"], ["1", ""], ["2", "  "]))
    ).toEqual({
      records: [
        { id: "1", value: null },
        { id: "2", value: null }
      ]
    });
  });

  it("uses the key of the matching vocabulary item, with or without its type", () => {
    const vocabularyItems = [
      { key: "product", vocabularyElementType: "STRING" },
      { key: "region_integer", vocabularyElementType: "INTEGER" },
      { key: "score", vocabularyElementType: "DECIMAL" },
      // Same words as a type suffix, but not the type of the item.
      { key: "start_date", vocabularyElementType: "STRING" }
    ];
    expect(
      toTabularResults(
        sheet(
          ["Product", "Region", "Score", "Start", "Unknown"],
          ["NRPS", "1", "0.5", "a", "b"]
        ),
        vocabularyItems
      )
    ).toEqual({
      records: [
        {
          product: "NRPS",
          region_integer: "1",
          score: "0.5",
          start: "a",
          unknown: "b"
        }
      ]
    });
  });

  it("rejects files where two headers match the same vocabulary item", () => {
    expect(
      toTabularResults(sheet(["region", "region_integer"], ["1", "2"]), [
        { key: "region_integer", vocabularyElementType: "INTEGER" }
      ])
    ).toBe("tabularResults_errorDuplicateColumns");
  });

  it("rejects files where two headers convert to the same key", () => {
    expect(
      toTabularResults(sheet(["id", "KCB hit", "kcb_hit"], ["1", "x", "y"]))
    ).toBe("tabularResults_errorDuplicateColumns");
    expect(toTabularResults(sheet(["id", "id"], ["1", "2"]))).toBe(
      "tabularResults_errorDuplicateColumns"
    );
  });

  it("preserves whitespace in cell values", () => {
    expect(
      toTabularResults(sheet([" id ", "value"], [" 1 ", " value "]))
    ).toEqual({
      records: [{ id: " 1 ", value: " value " }]
    });
  });

  it("returns the cause when the file can't be used", () => {
    expect(toTabularResults(undefined)).toBe("tabularResults_errorUnreadable");
    expect(toTabularResults({})).toBe("tabularResults_errorEmpty");
    expect(toTabularResults(sheet())).toBe("tabularResults_errorEmpty");
    expect(toTabularResults(sheet(["a", "b"], ["1", "x\0y"]))).toBe(
      "tabularResults_errorInvalidCharacters"
    );
    expect(toTabularResults(sheet(["a"], ["1"]))).toBe(
      "tabularResults_errorColumns"
    );
    expect(toTabularResults(sheet(["a", "b"]))).toBe(
      "tabularResults_errorNoRows"
    );
    expect(toTabularResults(sheet(["a", "b"], ["", ""]))).toBe(
      "tabularResults_errorNoRows"
    );
  });
});
