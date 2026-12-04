import { mountWithAppContext } from "common-ui";
import { waitFor } from "@testing-library/react";
import TaxonomicChart from "../TaxonomicChart";
import { buildTaxonomyAggs } from "../TaxonomicTreeNode";
import { TAXONOMIC_RANK_VOCABULARY_PATH } from "../../../../controlled-vocabulary/controlledVocabularyItemUtils";

const mockOption = jest.fn();
jest.mock("echarts-for-react", () => (props: any) => {
  mockOption(props.option);
  return null;
});

const XSS_NAME = '<img src=x onerror="alert(1)">';

// Ranks as the API returns them (sorted by position), including one below species.
const RANKS = ["kingdom", "species", "subspecies"].map((key, index) => ({
  id: `rank-${index}`,
  type: "controlled-vocabulary-item",
  key,
  name: key,
  multilingualTitle: { titles: [{ lang: "en", title: key }] }
}));

const mockGet = jest.fn(async (path) =>
  path === TAXONOMIC_RANK_VOCABULARY_PATH ? { data: RANKS } : { data: [] }
);

const mockPost = jest.fn(async (_path?: any, _body?: any) => ({
  data: {
    aggregations: {
      "sterms#by_kingdom": { buckets: [{ key: XSS_NAME, doc_count: 5 }] }
    }
  }
}));

describe("TaxonomicChart", () => {
  it("HTML-escapes taxon names in the tooltip", async () => {
    mountWithAppContext(<TaxonomicChart query={{ match_all: {} }} />, {
      apiContext: {
        apiClient: { get: mockGet, axios: { post: mockPost } } as any
      }
    });

    await waitFor(() =>
      expect(mockOption).toHaveBeenLastCalledWith(
        expect.objectContaining({ series: [expect.anything()] })
      )
    );

    const option = mockOption.mock.lastCall[0];
    const html = option.tooltip.formatter({
      treePathInfo: [{}, {}],
      name: XSS_NAME,
      value: 5,
      color: "#fff"
    });

    expect(html).toContain("&lt;img");
    expect(html).not.toContain("<img");
  });

  it("Builds one nested aggregation level per API rank, in position order", () => {
    const aggs = buildTaxonomyAggs(["kingdom", "species", "subspecies"]);
    const species = aggs.by_kingdom.aggs.by_species;
    expect(aggs.by_kingdom.terms.field).toContain("classification.kingdom");
    expect(species.aggs.by_subspecies.terms.field).toContain(
      "classification.subspecies"
    );
    // Only the last rank has no placeholder bucket and no children.
    expect(species.terms.missing).toEqual("MISSING SPECIES");
    expect(species.aggs.by_subspecies.terms.missing).toBeUndefined();
    expect(species.aggs.by_subspecies.aggs).toBeUndefined();
  });

  it("Searches with the API ranks and labels the deepest rank", async () => {
    mockPost.mockClear();
    mountWithAppContext(<TaxonomicChart query={{ match_all: {} }} />, {
      apiContext: {
        apiClient: { get: mockGet, axios: { post: mockPost } } as any
      }
    });

    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const body = mockPost.mock.lastCall?.[1];
    expect(
      body.aggs.by_kingdom.aggs.by_species.aggs.by_subspecies
    ).toBeDefined();

    await waitFor(() =>
      expect(mockOption).toHaveBeenLastCalledWith(
        expect.objectContaining({ series: [expect.anything()] })
      )
    );
    const html = mockOption.mock.lastCall[0].tooltip.formatter({
      treePathInfo: [{}, {}, {}, {}],
      name: "Rosa acicularis sayi",
      value: 1,
      color: "#fff"
    });
    expect(html).toContain("Subspecies : Rosa acicularis sayi");
  });
});
