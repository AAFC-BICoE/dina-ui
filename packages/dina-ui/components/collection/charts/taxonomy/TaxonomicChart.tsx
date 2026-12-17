import { useEffect, useState, useRef, useMemo } from "react";
import { Tooltip, useApiClient } from "common-ui";
import ReactECharts from "echarts-for-react";
import { format } from "echarts";
import { Card, CardHeader } from "react-bootstrap";
import { DinaMessage } from "../../../../intl/dina-ui-intl";
import { useMessage } from "../../context/MessageContext";
import { findAgg } from "../findAgg";
import { upperFirst } from "lodash";
import {
  buildTaxonomyAggs,
  prunePlaceholders,
  useTaxonomicRanks
} from "./TaxonomicTreeNode";

interface TaxonNode {
  name: any;
  children: TaxonNode[];
}

function convertBucketsToSunburst(
  buckets: any[],
  aggNames: string[],
  depth = 0,
  parentId = ""
) {
  if (!Array.isArray(buckets) || depth >= aggNames.length) return [];

  return buckets.map((bucket) => {
    // Path-based id: unique per branch and must match TaxonomicTreeNode's ids for drilldown.
    const id = `${parentId}/${bucket.key}`;
    const childrenBuckets = findAgg(bucket, aggNames[depth + 1])?.buckets ?? [];

    const children = convertBucketsToSunburst(
      childrenBuckets,
      aggNames,
      depth + 1,
      id
    );

    return {
      id,
      name: bucket.key,
      value: bucket.doc_count,
      children: Array.isArray(children) ? children : []
    };
  });
}

export function transformTreeForEcharts(tree) {
  function makeEchartsNode(node) {
    const { id, name, value, children } = node;
    return {
      id,
      name,
      value: value || 1,
      children:
        children && children.length ? children.map(makeEchartsNode) : undefined
    };
  }
  const processedTree = prunePlaceholders(tree);
  return makeEchartsNode(processedTree);
}

/**
 * TaxonomicChart component.
 *
 * Renders a chart displaying taxonomic ranks, compatible with Query Builder UI,
 * interacts with TaxonomicTreeNode to affect data displayed.
 *
 * @returns {React.JSX.Element} The rendered chart component.
 */

export default function TaxonomySunburstChart({ query }) {
  const { apiClient } = useApiClient();
  const { message } = useMessage();
  const chartRef = useRef<any>(null);
  const [chartType, setChartType] = useState("sunburst");

  type SourceFilter = "GNA" | "CUSTOM" | null;

  const [selectedSource, setSelectedSource] = useState<SourceFilter>(null);
  const [chartData, setChartData] = useState<TaxonNode | null>();
  const [chartReady, setChartReady] = useState(false);
  const { loading: ranksLoading, rankOptions } = useTaxonomicRanks();
  const rankKeys = rankOptions.map((option) => option.value);
  // Tooltip label per depth, from the vocabulary title in the current language.
  const rankLabels = rankOptions.map((option) => upperFirst(option.label));

  async function fetchData(selectedSource) {
    try {
      const sourceFilter = selectedSource && {
        term: {
          "included.attributes.determination.scientificNameSource.keyword":
            selectedSource
        }
      };

      const response = await apiClient.axios.post(
        "search-api/search-ws/search",
        {
          size: 0,
          query: {
            bool: {
              must: query,
              ...(sourceFilter ? { filter: sourceFilter } : {})
            }
          },
          aggs: buildTaxonomyAggs(rankKeys)
        },
        { params: { indexName: "dina_material_sample_index" } }
      );

      const topRankAgg = findAgg(
        response.data?.aggregations,
        `by_${rankKeys[0]}`
      );
      if (!topRankAgg) return null;

      const buckets = topRankAgg.buckets ?? [];

      const rawTrees = convertBucketsToSunburst(
        buckets,
        rankKeys.map((rank) => `by_${rank}`)
      );

      const mergedTree = transformTreeForEcharts({
        id: "root",
        name: "Life",
        children: rawTrees
      });

      setChartData(mergedTree);
    } catch (err) {
      console.error("Error fetching taxonomy data:", err);
      setChartData(null);
    }
  }

  //styling for each rank level of the treemap
  function getLevelOption() {
    return [
      {
        itemStyle: {
          borderColor: "#666",
          borderWidth: 0,
          gapWidth: 1
        },
        upperLabel: { show: false }
      },

      {
        colorSaturation: [0.25, 0.35],
        itemStyle: {
          borderColor: "#444",
          borderWidth: 4,
          gapWidth: 1
        },
        emphasis: {
          itemStyle: { borderColor: "#ccc" }
        }
      },

      {
        colorSaturation: [0.25, 0.35],
        itemStyle: {
          borderWidth: 4,
          gapWidth: 1,
          borderColorSaturation: 0.25
        }
      },

      {
        colorSaturation: [0.35, 0.45],
        itemStyle: {
          borderWidth: 4,
          gapWidth: 1,
          borderColorSaturation: 0.35
        }
      },

      {
        colorSaturation: [0.45, 0.55],
        itemStyle: {
          borderWidth: 4,
          gapWidth: 1,
          borderColorSaturation: 0.4
        }
      },

      {
        colorSaturation: [0.55, 0.65],
        itemStyle: {
          borderWidth: 4,
          gapWidth: 1,
          borderColorSaturation: 0.5
        }
      },

      {
        colorSaturation: [0.65, 0.75],
        itemStyle: {
          borderWidth: 3,
          gapWidth: 1,
          borderColorSaturation: 0.6
        }
      }
    ];
  }

  //const that contains the options for the chart type
  //useMemo makes sure that the options aren't generated until chartData changes/ is ready
  const graphOptions = useMemo(() => {
    const sunburstOption = {
      tooltip: {
        trigger: "item",
        padding: 4,
        borderWidth: 2,
        formatter: function (info) {
          const pathLen = info.treePathInfo ? info.treePathInfo.length : 0;
          const color = info.color;

          const depth = pathLen - 1;
          if (depth === 0) {
            return "";
          }
          const labelIndex = depth - 1;
          return `
          <div style="background:${color};
          padding:6px 8px;
          border-radius:4px;
          font-family:Arial;">
            <strong style="color:#333; font-size:14px;">
              ${rankLabels[labelIndex] ?? ""} : ${format.encodeHTML(info.name)}
            </strong><br/>
            <span style="color:#333; font-size:12px;">
              Value: ${info.value}
            </span>
          </div>
        `;
        }
      },
      series: [
        {
          type: "sunburst",
          radius: [0, "95%"],
          sort: undefined,
          emphasis: { focus: "ancestor" },
          data: chartData?.children,
          label: {
            rotate: "tangential",
            minAngle: 6,
            overflow: "truncate",
            ellipsis: "..."
          },
          labelLayout: {
            hideOverlap: true
          }
        }
      ]
    };
    const treemapOption = {
      tooltip: {
        trigger: "item",
        padding: 4,
        borderWidth: 2,
        formatter: function (info) {
          const pathLen = info.treePathInfo ? info.treePathInfo.length : 0;
          const depth = pathLen - 1;

          if (depth === 0) return "";

          const labelIndex = depth - 1;
          const label = rankLabels[labelIndex] || "";

          return `
            <div style="background:#fff;
            padding:6px 8px;
            border-radius:4px;
            font-family:Arial;">
              <strong style="color:#333; font-size:14px;">
                ${label} : ${format.encodeHTML(info.name)}
              </strong><br/>
              <span style="color:#333; font-size:12px;">
                Value: ${info.value}
              </span>
            </div>
          `;
        }
      },

      series: [
        {
          name: "ALL",
          type: "treemap",
          roam: true,
          breadcrumb: { show: true },
          initialTreeDepth: -1,
          leafDepth: null,

          upperLabel: {
            show: true,
            position: "insideTopLeft",
            height: 22,
            fontSize: 12
          },
          itemStyle: {
            borderColor: "#fff"
          },
          levels: getLevelOption(),

          data: chartData?.children
        }
      ]
    };
    return {
      sunburst: sunburstOption,
      treemap: treemapOption
    };
  }, [chartData, rankLabels.join("|")]);

  const dataReady = graphOptions?.[chartType]?.series?.[0]?.data?.length > 0;

  //const that choses the chart type
  //useMemo makes sure that the option isn't generated until chart type is chosen/changed, graphOptions is ready/changed, and if data is not ready do not add midloaded data
  const option = useMemo(() => {
    if (!dataReady) return { series: [] };
    return graphOptions[chartType];
  }, [chartType, dataReady, graphOptions]);

  useEffect(() => {
    if (!chartReady) return;
    if (!chartRef.current) return;
    if (!message) return;

    const echartsInstance = chartRef.current;
    if (!echartsInstance) return;

    //setTimeout ensures there is a buffer between renders when clicking on a TaxonomicTreeNode
    const id = setTimeout(() => {
      if (chartType === "sunburst") {
        echartsInstance.dispatchAction({
          type: "sunburstRootToNode",
          seriesIndex: 0,
          targetNodeId: message
        });
      }
      if (chartType === "treemap") {
        const series = echartsInstance.getModel().getSeriesByIndex(0);
        const tree = series.getData().tree;
        const node = tree.getNodeById(message);

        if (!node) return;

        const isLeaf = !node.children || node.children.length === 0;

        if (isLeaf) {
          echartsInstance.dispatchAction({
            type: "highlight",
            seriesIndex: 0,
            dataIndex: node.dataIndex
          });
          return;
        }

        echartsInstance.dispatchAction({
          type: "treemapRootToNode",
          seriesIndex: 0,
          targetNodeId: message
        });
      }
    }, 100);

    return () => clearTimeout(id);
  }, [message, chartReady, chartType]);

  //forcing drill down to work while clicking on the treemap
  const onChartReady = (instance: any) => {
    chartRef.current = instance;
    setChartReady(true);

    instance.off("click"); //avoid duplicate handlers
    instance.on("click", (params: any) => {
      if (!params || typeof params !== "object") return;

      //making sure clicks on breadcrumb do not register as clicks on a node
      const isBreadcrumb =
        params.targetType === "breadcrumb" ||
        (Array.isArray(params.treePathInfo) && !params.data);

      if (isBreadcrumb) {
        return;
      }

      const node = params.data;
      if (!node) return;

      instance.dispatchAction({
        type: "treemapRootToNode",
        seriesIndex: 0,
        targetNodeId: node.id
      });
    });
  };

  useEffect(() => {
    if (ranksLoading) return;
    if (!rankKeys.length) {
      setChartData(null);
      return;
    }
    fetchData(selectedSource);
  }, [query, selectedSource, ranksLoading, rankKeys.join("|")]);

  return (
    <div>
      <strong>
        <DinaMessage id="taxonomicChartTitle" />
        <Tooltip id="addTaxonomicChartTooltip" />
      </strong>
      <CardHeader
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between"
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px"
          }}
        >
          <DinaMessage id="taxonomicChartDet" />
          <select
            value={selectedSource ?? ""}
            onChange={(e) =>
              setSelectedSource((e.target.value || null) as SourceFilter)
            }
          >
            <option value="">All</option>
            <option value="GNA">Structured</option>
            <option value="CUSTOM">Structured Manual</option>
          </select>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            onClick={() => setChartType("sunburst")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "1px solid #ccc",
              background: chartType === "sunburst" ? "#007bff" : "#f0f0f0",
              color: chartType === "sunburst" ? "white" : "black",
              cursor: "pointer"
            }}
          >
            <DinaMessage id="taxonomicChartSunburst" />
          </button>

          <button
            type="button"
            onClick={() => setChartType("treemap")}
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "1px solid #ccc",
              background: chartType === "treemap" ? "#007bff" : "#f0f0f0",
              color: chartType === "treemap" ? "white" : "black",
              cursor: "pointer"
            }}
          >
            <DinaMessage id="taxonomicChartTreemap" />
          </button>
        </div>
      </CardHeader>
      <Card>
        {chartData?.children?.length ? (
          <ReactECharts
            option={option}
            style={{ height: "800px", width: "100%" }}
            ref={chartRef}
            onChartReady={onChartReady}
            notMerge={false}
            lazyUpdate={true}
          />
        ) : (
          <div
            style={{
              height: "400px",
              justifyContent: "center",
              alignItems: "center",
              display: "flex",
              color: "#999",
              fontSize: 18
            }}
          >
            <DinaMessage id="noData" />
          </div>
        )}
      </Card>
    </div>
  );
}
