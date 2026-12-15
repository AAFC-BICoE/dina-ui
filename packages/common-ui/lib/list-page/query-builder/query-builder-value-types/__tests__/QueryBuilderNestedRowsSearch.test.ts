import { transformManagedAttributeToDSL } from "../QueryBuilderManagedAttributeSearch";

const ROWS_PATH = "included.attributes.tabularResults.records";

function toDSL(key: string, type: string, operator: string, value: string) {
  return transformManagedAttributeToDSL({
    fieldPath: "",
    operation: "noOperator",
    queryType: "",
    value: JSON.stringify({
      selectedManagedAttribute: { key },
      selectedType: type,
      selectedOperator: operator,
      searchValue: value
    }),
    fieldInfo: {
      path: ROWS_PATH,
      parentType: "molecular-analysis-result",
      dynamicField: { nestedRows: true }
    } as any,
    indexMap: []
  });
}

/** Wraps the expected query of a row by both nested levels. */
function nestedRows(rowQuery: any) {
  return {
    nested: {
      path: "included",
      query: {
        bool: {
          must: [
            { nested: { path: ROWS_PATH, query: rowQuery } },
            { term: { "included.type": "molecular-analysis-result" } }
          ]
        }
      }
    }
  };
}

describe("Managed attribute search on nested rows", () => {
  it("Searches a text column on its keyword sub-field", () => {
    expect(toDSL("product", "STRING", "exactMatch", "NRPS")).toEqual(
      nestedRows({ term: { [ROWS_PATH + ".product.keyword"]: "NRPS" } })
    );
  });

  it("Searches boolean and number columns without a sub-field", () => {
    expect(toDSL("contig_edge_bool", "BOOL", "equals", "false")).toEqual(
      nestedRows({ term: { [ROWS_PATH + ".contig_edge_bool"]: "false" } })
    );
    expect(toDSL("end_integer", "INTEGER", "greaterThan", "4000")).toEqual(
      nestedRows({ range: { [ROWS_PATH + ".end_integer"]: { gt: "4000" } } })
    );
  });

  it("Negates the whole search so that no row can match", () => {
    expect(toDSL("product", "STRING", "notEquals", "NRPS")).toEqual({
      bool: {
        must_not: nestedRows({
          term: { [ROWS_PATH + ".product.keyword"]: "NRPS" }
        })
      }
    });
  });
});
