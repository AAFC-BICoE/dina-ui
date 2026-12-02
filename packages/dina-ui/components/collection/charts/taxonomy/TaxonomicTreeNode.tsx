import React, { useEffect, useState } from "react";
import { Tooltip, useApiClient } from "common-ui";
import { useMessage } from "../../context/MessageContext";
import { LoadingSpinner } from "common-ui";
import { findAgg } from "../findAgg";
import useVocabularyOptions from "../../useVocabularyOptions";
import { TAXONOMIC_RANK_VOCABULARY_PATH } from "../../../controlled-vocabulary/controlledVocabularyItemUtils";

const CLASSIFICATION =
  "data.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification";

/**
 * Nested terms aggregation with one level per rank (`by_<rank key>`), in the order given.
 * Shared by the taxonomic tree and chart.
 */
export function buildTaxonomyAggs(rankKeys: string[]) {
  return rankKeys.reduceRight<Record<string, any>>(
    (childAggs, rank, index) => ({
      [`by_${rank}`]: {
        terms: {
          field: `${CLASSIFICATION}.${rank}.keyword`,
          size: 10000,
          // Placeholder bucket so lower ranks still show when this one is missing; the last rank needs none.
          ...(index < rankKeys.length - 1
            ? { missing: `MISSING ${rank.toUpperCase()}` }
            : {})
        },
        ...(Object.keys(childAggs).length ? { aggs: childAggs } : {})
      }
    }),
    {}
  );
}

/** The taxonomic ranks from the API, in vocabulary (position) order. */
export function useTaxonomicRanks() {
  const { loading, vocabOptions } = useVocabularyOptions({
    path: TAXONOMIC_RANK_VOCABULARY_PATH
  });
  return { loading, rankOptions: vocabOptions };
}

export function prunePlaceholders(node) {
  if (!node) return null;

  const isPlaceholder = node.name.includes("MISSING");

  if (!node.children || node.children.length === 0) {
    return isPlaceholder ? null : node;
  }

  const prunedChildren = node.children.map(prunePlaceholders).filter(Boolean);

  if (prunedChildren.length === 0) {
    return isPlaceholder ? null : { ...node, children: [] };
  }

  return { ...node, children: prunedChildren };
}

/**
 * TaxonomicTreeNode component.
 *
 * Renders a node linked to its children displaying taxonomic ranks, compatible with Query Builder UI,
 * interacts with TaxonomicChart to affect data displayed.
 *
 * @returns {React.JSX.Element} The rendered node component.
 */

interface TreeNodeData {
  id: string;
  name: string;
  count: number;
  children: TreeNodeData[];
}

export default function TaxonomicTreeNode({ query }) {
  const { apiClient } = useApiClient();

  const [root, setRoot] = useState<TreeNodeData | null>(null);
  const { loading: ranksLoading, rankOptions } = useTaxonomicRanks();
  const rankKeys = rankOptions.map((option) => option.value);

  function buildTree(buckets: any[], depth = 0, parentId = ""): TreeNodeData[] {
    return buckets.map((b) => {
      // Path-based id: unique per branch and must match TaxonomicChart's ids for drilldown.
      const id = `${parentId}/${b.key}`;
      const nextRank = rankKeys[depth + 1];
      const childAgg = nextRank && findAgg(b, `by_${nextRank}`);
      return {
        id,
        name: b.key,
        count: b.doc_count ?? 0,
        children: childAgg ? buildTree(childAgg.buckets, depth + 1, id) : []
      };
    });
  }

  useEffect(() => {
    if (ranksLoading) return;
    async function load() {
      if (!rankKeys.length) {
        setRoot({ id: "root", name: "Taxonomic Tree", count: 0, children: [] });
        return;
      }
      try {
        const response = await apiClient.axios.post(
          "search-api/search-ws/search",
          {
            size: 0,
            query,
            aggs: buildTaxonomyAggs(rankKeys)
          },
          { params: { indexName: "dina_material_sample_index" } }
        );

        const aggs = response.data.aggregations;
        const topRankAgg = findAgg(aggs, `by_${rankKeys[0]}`);
        const buckets = topRankAgg?.buckets || [];

        const tree: TreeNodeData = {
          id: "root",
          name: "Taxonomic Tree",
          count: 0,
          children: buildTree(buckets)
        };

        const prunedTree = prunePlaceholders(tree);

        setRoot(prunedTree);
      } catch (err) {
        console.error("Error loading taxonomy:", err);
        // Show an empty tree instead of leaving the spinner up forever.
        setRoot({ id: "root", name: "Taxonomic Tree", count: 0, children: [] });
      }
    }

    load();
  }, [query, ranksLoading, rankKeys.join("|")]);

  if (!root)
    return (
      <div>
        <LoadingSpinner loading={!root} />
      </div>
    );

  return <RenderNode node={root} />;
}

function RenderNode({ node }: { node: TreeNodeData }) {
  const { setMessage } = useMessage();
  const [expanded, setExpanded] = useState(node.id === "root");
  const hasChildren = node.children.length > 0;

  return (
    <div style={{ marginLeft: node.id === "root" ? 0 : 16 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "4px 0",
          cursor: hasChildren ? "pointer" : "default",
          fontWeight: node.id === "root" ? 600 : 400,
          fontSize: node.id === "root" ? "1.1rem" : "0.95rem",
          color: "#222"
        }}
      >
        {node.name === "Taxonomic Tree" ? (
          <Tooltip id="addTaxonomicTreeTooltip" />
        ) : null}

        {hasChildren ? (
          <span
            onClick={() => hasChildren && setExpanded(!expanded)}
            style={{
              display: "inline-block",
              transition: "transform 0.2s ease",
              transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
              color: "#666"
            }}
          >
            ▶
          </span>
        ) : (
          <span style={{ width: 12, display: "inline-block" }}>•</span>
        )}

        <span onClick={() => setMessage(node.id)}>{node.name}</span>

        {node.id !== "root" && (
          <span
            style={{
              background: "#e8e8e8",
              borderRadius: 12,
              padding: "1px 8px",
              fontSize: "0.75rem",
              color: "#555"
            }}
          >
            {node.count}
          </span>
        )}
      </div>

      <div
        style={{
          marginLeft: 14,
          borderLeft: hasChildren ? "1px solid #ddd" : "none",
          paddingLeft: 10,
          display: expanded ? "block" : "none",
          transition: "all 0.2s ease"
        }}
      >
        {expanded &&
          node.children.map((child) => (
            <RenderNode key={child.id} node={child} />
          ))}
      </div>
    </div>
  );
}
