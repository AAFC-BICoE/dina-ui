import {
  RELATIONSHIP_LOOKUP_KEY,
  RELATIONSHIP_LOOKUP_PAGE_SIZE,
  resolveRelationshipLookups
} from "../QueryBuilderRelationshipLookup";

const SEARCH_PATH = "search-api/search-ws/search";

const siteGeoQuery = {
  geo_shape: {
    "data.attributes.siteGeom": {
      shape: {
        type: "polygon",
        coordinates: [
          [
            [-76, 45],
            [-75, 45],
            [-75, 46],
            [-76, 46],
            [-76, 45]
          ]
        ]
      },
      relation: "intersects"
    }
  }
};

const siteLookup = {
  [RELATIONSHIP_LOOKUP_KEY]: {
    indexName: "dina_site_index",
    relationshipIdPath: "data.relationships.site.data.id",
    query: siteGeoQuery
  }
};

function searchResponse(ids: string[]) {
  return {
    data: {
      hits: {
        total: { relation: "eq", value: ids.length },
        hits: ids.map((id) => ({ _source: { data: { id } } }))
      }
    }
  };
}

describe("QueryBuilderRelationshipLookup", () => {
  describe("resolveRelationshipLookups function", () => {
    test("Query without a lookup is returned unchanged without any request", async () => {
      const mockPost = jest.fn();
      const queryDSL = {
        query: {
          bool: { must: [{ term: { "data.attributes.group": "aafc" } }] }
        },
        size: 25,
        from: 0
      };

      const result = await resolveRelationshipLookups(queryDSL, mockPost);

      expect(result).toEqual(queryDSL);
      expect(mockPost).not.toHaveBeenCalled();
    });

    test("Lookup is replaced by a terms query on the related ids", async () => {
      const mockPost = jest.fn(async () =>
        searchResponse(["site-1", "site-2"])
      );
      const queryDSL = {
        query: {
          bool: {
            must: [{ term: { "data.attributes.group": "aafc" } }, siteLookup]
          }
        },
        size: 25,
        from: 0
      };

      const result = await resolveRelationshipLookups(queryDSL, mockPost);

      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockPost).toHaveBeenCalledWith(
        SEARCH_PATH,
        {
          query: siteGeoQuery,
          _source: ["data.id"],
          size: RELATIONSHIP_LOOKUP_PAGE_SIZE,
          from: 0
        },
        { params: { indexName: "dina_site_index" } }
      );
      expect(result).toEqual({
        query: {
          bool: {
            must: [
              { term: { "data.attributes.group": "aafc" } },
              {
                terms: {
                  "data.relationships.site.data.id": ["site-1", "site-2"]
                }
              }
            ]
          }
        },
        size: 25,
        from: 0
      });
      // The original query is left untouched.
      expect(queryDSL.query.bool.must[1]).toBe(siteLookup);
    });

    test("All pages of related ids are collected", async () => {
      const firstPage = Array.from(
        { length: RELATIONSHIP_LOOKUP_PAGE_SIZE },
        (_, index) => `site-${index}`
      );
      const mockPost = jest
        .fn()
        .mockResolvedValueOnce(searchResponse(firstPage))
        .mockResolvedValueOnce(searchResponse(["last-site"]));

      const result = await resolveRelationshipLookups(
        { query: siteLookup },
        mockPost
      );

      expect(mockPost).toHaveBeenCalledTimes(2);
      expect(mockPost.mock.calls[0][1].from).toEqual(0);
      expect(mockPost.mock.calls[1][1].from).toEqual(
        RELATIONSHIP_LOOKUP_PAGE_SIZE
      );
      expect(result).toEqual({
        query: {
          terms: {
            "data.relationships.site.data.id": [...firstPage, "last-site"]
          }
        }
      });
    });

    test("Lookup without any related ids matches no documents", async () => {
      const mockPost = jest.fn(async () => searchResponse([]));

      const result = await resolveRelationshipLookups(
        { query: siteLookup },
        mockPost
      );

      expect(result).toEqual({ query: { match_none: {} } });
    });
  });
});
