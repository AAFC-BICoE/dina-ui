import { RelationshipLookupConfig } from "../../types";

export const RELATIONSHIP_LOOKUP_KEY = "_relationshipLookup";

/** Maximum page size allowed by search-ws. */
export const RELATIONSHIP_LOOKUP_PAGE_SIZE = 5000;

const SEARCH_PATH = "search-api/search-ws/search";

interface RelationshipLookup {
  indexName: string;
  relationshipIdPath: string;
  query: any;
}

type SearchPost = (
  url: string,
  body: any,
  config: { params: { indexName: string } }
) => Promise<any>;

/**
 * Placeholder resolved by resolveRelationshipLookups before the query is sent to elastic search.
 *
 * @param lookup where the related documents are and how they are referenced.
 * @param query query to run against the related documents.
 */
export function relationshipLookupQuery(
  lookup: RelationshipLookupConfig,
  query: any
) {
  const relationshipLookup: RelationshipLookup = {
    indexName: lookup.indexName,
    relationshipIdPath: lookup.relationshipIdPath,
    query
  };
  return { [RELATIONSHIP_LOOKUP_KEY]: relationshipLookup };
}

export function hasRelationshipLookup(queryDSL: any): boolean {
  if (Array.isArray(queryDSL)) {
    return queryDSL.some(hasRelationshipLookup);
  }
  if (!queryDSL || typeof queryDSL !== "object") {
    return false;
  }
  return (
    RELATIONSHIP_LOOKUP_KEY in queryDSL ||
    Object.values(queryDSL).some(hasRelationshipLookup)
  );
}

/**
 * Replaces every relationship lookup placeholder by a terms query on the ids of the related
 * documents matching the lookup query. The provided query is not modified.
 *
 * @param queryDSL elastic search query that may contain relationship lookups.
 * @param post POST function used to search the related index.
 */
export async function resolveRelationshipLookups<T>(
  queryDSL: T,
  post: SearchPost
): Promise<T> {
  if (Array.isArray(queryDSL)) {
    return (await Promise.all(
      queryDSL.map((item) => resolveRelationshipLookups(item, post))
    )) as T;
  }
  if (!queryDSL || typeof queryDSL !== "object") {
    return queryDSL;
  }

  const lookup: RelationshipLookup | undefined =
    queryDSL[RELATIONSHIP_LOOKUP_KEY];
  if (lookup) {
    const ids = await fetchRelatedIds(lookup, post);
    return (
      ids.length
        ? { terms: { [lookup.relationshipIdPath]: ids } }
        : { match_none: {} }
    ) as T;
  }

  const entries = await Promise.all(
    Object.entries(queryDSL).map(async ([key, value]) => [
      key,
      await resolveRelationshipLookups(value, post)
    ])
  );
  return Object.fromEntries(entries);
}

async function fetchRelatedIds(
  lookup: RelationshipLookup,
  post: SearchPost
): Promise<string[]> {
  const ids: string[] = [];
  let from = 0;

  while (true) {
    const response = await post(
      SEARCH_PATH,
      {
        query: lookup.query,
        _source: ["data.id"],
        size: RELATIONSHIP_LOOKUP_PAGE_SIZE,
        from
      },
      { params: { indexName: lookup.indexName } }
    );
    const hits: any[] = response?.data?.hits?.hits ?? [];
    for (const hit of hits) {
      const id = hit?._source?.data?.id;
      if (id) {
        ids.push(id);
      }
    }

    if (hits.length < RELATIONSHIP_LOOKUP_PAGE_SIZE) {
      return ids;
    }
    from += RELATIONSHIP_LOOKUP_PAGE_SIZE;
  }
}
