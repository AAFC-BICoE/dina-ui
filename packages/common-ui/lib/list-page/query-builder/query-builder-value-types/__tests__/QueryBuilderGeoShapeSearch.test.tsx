import { transformGeoShapeToDSL } from "../QueryBuilderGeoShapeSearch";
import { RELATIONSHIP_LOOKUP_KEY } from "../../query-builder-elastic-search/QueryBuilderRelationshipLookup";

describe("QueryBuilderGeoShapeSearch", () => {
  describe("transformGeoShapeToDSL function", () => {
    const operators = ["intersects", "within", "contains", "disjoint"] as const;

    const sampleShape = [
      [
        [100.0, 0.0],
        [101.0, 0.0],
        [101.0, 1.0],
        [100.0, 1.0],
        [100.0, 0.0]
      ]
    ];

    test("All operators non-nested", () => {
      const results = Object.fromEntries(
        operators.map((op) => [
          op,
          transformGeoShapeToDSL({
            value: JSON.stringify({
              selectedOperator: op,
              searchShape: sampleShape
            }),
            fieldPath: "geometry",
            fieldInfo: {} as any,
            operation: "",
            queryType: ""
          })
        ])
      );

      expect(results).toMatchSnapshot();
    });

    test("All operators nested", () => {
      const results = Object.fromEntries(
        operators.map((op) => [
          op,
          transformGeoShapeToDSL({
            value: JSON.stringify({
              selectedOperator: op,
              searchShape: sampleShape
            }),
            fieldPath: "geometry",
            fieldInfo: { parentType: "some-parent" } as any,
            operation: "",
            queryType: ""
          })
        ])
      );

      expect(results).toMatchSnapshot();
    });

    test("Empty shape returns empty query", () => {
      const result = transformGeoShapeToDSL({
        value: JSON.stringify({
          selectedOperator: "intersects",
          searchShape: []
        }),
        fieldPath: "geometry",
        fieldInfo: {} as any,
        operation: "",
        queryType: ""
      });

      expect(result).toEqual({});
    });

    test("Lookup field builds a relationship lookup against the lookup index", () => {
      const result = transformGeoShapeToDSL({
        value: JSON.stringify({
          selectedOperator: "within",
          searchShape: sampleShape
        }),
        fieldPath: "included.attributes.siteGeom",
        fieldInfo: {
          parentType: "site",
          dynamicField: {
            lookup: {
              indexName: "dina_site_index",
              fieldPath: "data.attributes.siteGeom",
              relationshipIdPath: "data.relationships.site.data.id"
            }
          }
        } as any,
        operation: "",
        queryType: ""
      });

      expect(result).toEqual({
        [RELATIONSHIP_LOOKUP_KEY]: {
          indexName: "dina_site_index",
          relationshipIdPath: "data.relationships.site.data.id",
          query: {
            geo_shape: {
              "data.attributes.siteGeom": {
                shape: { type: "polygon", coordinates: sampleShape },
                relation: "within"
              }
            }
          }
        }
      });
    });
  });
});
