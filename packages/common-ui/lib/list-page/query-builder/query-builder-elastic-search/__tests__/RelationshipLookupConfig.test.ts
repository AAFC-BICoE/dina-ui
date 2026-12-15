import { ESIndexMapping } from "../../../types";
import { generateBuilderConfig } from "../../useQueryBuilderConfig";
import { RELATIONSHIP_LOOKUP_KEY } from "../QueryBuilderRelationshipLookup";

const mockFormatMessage = jest.fn((message) => message.id);

const LOOKUP = {
  indexName: "dina_site_index",
  relationshipIdPath: "data.relationships.site.data.id"
};

const baseMapping = {
  type: "text",
  path: "attributes",
  parentPath: "included",
  keywordMultiFieldSupport: false,
  keywordNumericSupport: false,
  optimizedPrefix: false,
  containsSupport: false,
  endsWithSupport: false,
  distinctTerm: false,
  hideField: false
};

const indexMap: ESIndexMapping[] = [
  {
    ...baseMapping,
    label: "code",
    value: "site.code",
    parentName: "site",
    parentType: "site",
    lookup: LOOKUP
  },
  {
    ...baseMapping,
    label: "name",
    value: "expedition.name",
    parentName: "expedition",
    parentType: "expedition"
  }
];

function textQuery(field: string) {
  const config = generateBuilderConfig(
    indexMap,
    "dina_collecting_event_index",
    mockFormatMessage,
    []
  );
  return (config.widgets.text as any).elasticSearchFormatValue(
    undefined,
    "TS-OTT",
    "exactMatch",
    field,
    config
  );
}

describe("Relationship lookup in the query builder config", () => {
  test("A field of a relationship with a lookup is searched in the related index", () => {
    const query = textQuery("site.code");

    expect(Object.keys(query)).toEqual([RELATIONSHIP_LOOKUP_KEY]);
    expect(query[RELATIONSHIP_LOOKUP_KEY]).toMatchObject(LOOKUP);

    // The query targets the attribute of the related document, without the nested included.
    const relatedQuery = JSON.stringify(query[RELATIONSHIP_LOOKUP_KEY].query);
    expect(relatedQuery).toContain("data.attributes.code");
    expect(relatedQuery).not.toContain("included");
  });

  test("A field of a relationship without a lookup is still a nested query", () => {
    const query = textQuery("expedition.name");

    expect(RELATIONSHIP_LOOKUP_KEY in query).toBe(false);
    expect(JSON.stringify(query)).toContain("included.attributes.name");
  });
});
