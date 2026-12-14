import { PRIORITY, format, registerLayout } from "echarts";
import _ from "lodash";
import { getDeterminations } from "./organismUtils";

/**
 * ECharts' tidy tree lets a subtree spread up beside childless siblings, so its edges
 * run past their cards. Tree series with `rowPerLeaf` are re-placed after the built-in
 * layout: each leaf gets its own row and each parent is centred on its children
 * (on the middle child when there is an odd number of them).
 *
 * AI assisted in generating this layout adjustment for ECharts' tidy tree.
 */
registerLayout(PRIORITY.VISUAL.LAYOUT + 1, (ecModel) => {
  ecModel.eachSeriesByType("tree", (series: any) => {
    const root =
      series.get("rowPerLeaf") && series.getData().tree.root.children[0];
    if (!root) return;
    const rowOf = new Map<any, number>();
    let leaves = 0;
    const assignRow = (node: any): number => {
      const childRows = node.children.map(assignRow);
      const count = childRows.length;
      // Odd: level with the middle child; uneven subtrees would pull the first/last midpoint off it.
      const row = !count
        ? leaves++
        : count % 2
        ? childRows[(count - 1) / 2]
        : (childRows[0] + childRows[count - 1]) / 2;
      rowOf.set(node, row);
      return row;
    };
    assignRow(root);
    // x (the column) stays as ECharts set it; only y changes.
    const rowHeight = series.layoutInfo.height / leaves;
    rowOf.forEach((row, node) =>
      node.setLayout({ y: (row + 0.5) * rowHeight }, true)
    );
  });
});

/** How many levels are shown on load, and added by each (+) click. */
export const HIERARCHY_LEVELS = 5;

export interface HierarchyNode {
  id: string;
  name: string;
  materialSampleType?: string;
  materialSampleState?: string;
  preparationType?: string;
  storageUnit?: string;
  attachmentCount?: number;
  scientificNames?: string;
}

export interface HierarchyData {
  current: HierarchyNode;
  /** Loaded ancestors, parent first. */
  ancestors: HierarchyNode[];
  /** Number of ancestors in the whole lineage, loaded or not. */
  ancestorTotal: number;
  /** Loaded children by parent id. */
  children: Record<string, HierarchyNode[]>;
  /** Direct child count of nodes whose children are not loaded yet. */
  unloadedChildCount: Record<string, number>;
}

type FormatMessage = (id: any, values?: Record<string, any>) => string;

const NAVY = "#335075";
const MUTED = "#6c757d";
const BORDER = "#dee2e6";
const DESTROYED_BORDER = "#adb5bd";

export const TYPE_COLOR: Record<string, string> = {
  WHOLE_ORGANISM: NAVY,
  ORGANISM_PART: "#117c8d",
  MOLECULAR_SAMPLE: "#61a1fe",
  OTHER: "#adb5bd"
};

export const HIERARCHY_FONT =
  '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';

const CARD_ROW_HEIGHT = 66;
const TAXON_CARD_ROW_HEIGHT = 84;
const CARD_TEXT_WIDTH = 196;
const CARD_WIDTH = CARD_TEXT_WIDTH + 26;
const MARGIN_Y = 30;
const COLUMN_WIDTH = 290;
// Cards hang to the right of their node, so the right margin must fit a whole card.
const MARGIN_RIGHT = 230;
// Room for the "{n} more" label left of the topmost (+), with French headroom.
const MARGIN_LEFT = 90;

export const dotKey = (type?: string) =>
  type && TYPE_COLOR[type] ? type : "OTHER";

export const isDestroyed = (state?: string) =>
  state?.toLowerCase() === "destroyed";

// Feather "paperclip", for the canvas pill and the popup.
const PAPERCLIP = `fill="none" stroke="${NAVY}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"`;

/** Attachment count pill: one image, as rich text can't put an icon and text on a shared background. */
function attachmentPill(count: number) {
  const width = 27 + String(count).length * 7;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="18"><rect width="${width}" height="18" rx="9" fill="#e8eef6"/>` +
    `<path transform="translate(7 3.5) scale(.46)" ${PAPERCLIP}/>` +
    `<text x="20" y="13" font-family='${HIERARCHY_FONT}' font-size="11" font-weight="600" fill="${NAVY}">${count}</text></svg>`;
  return {
    width,
    height: 18,
    align: "right",
    backgroundColor: {
      image: "data:image/svg+xml;utf8," + encodeURIComponent(svg)
    }
  };
}

const RICH = {
  id: {
    color: "#333",
    fontWeight: 600,
    fontSize: 13,
    fontFamily: HIERARCHY_FONT,
    lineHeight: 20
  },
  idMuted: {
    color: MUTED,
    fontWeight: 600,
    fontSize: 13,
    fontFamily: HIERARCHY_FONT,
    lineHeight: 20
  },
  taxon: {
    color: "#333",
    fontSize: 12,
    fontFamily: HIERARCHY_FONT,
    lineHeight: 18
  },
  t: { color: MUTED, fontSize: 12, fontFamily: HIERARCHY_FONT, lineHeight: 18 },
  ..._.mapValues(
    _.mapKeys(TYPE_COLOR, (_c, k) => `d_${k}`),
    (color) => ({
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: color
    })
  )
};

const svgSymbol = (inner: string) =>
  "image://data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="11.5" fill="#fff" stroke="${BORDER}"/>${inner}</svg>`
  );

const PLUS_SYMBOL = svgSymbol(
  `<path d="M12 7v10M7 12h10" stroke="${NAVY}" stroke-width="2.5" stroke-linecap="round"/>`
);
// shortcut: canvas can't animate, so the "spinner" is a static ellipsis.
const LOADING_SYMBOL = svgSymbol(
  `<g fill="${MUTED}"><circle cx="7" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="17" cy="12" r="1.6"/></g>`
);

// Rich text can't escape "}", so drop braces from user-entered text.
const richSafe = (text: string) => text.replace(/[{}]/g, "");

/**
 * Builds the ECharts tree option for the lineage, plus the size the chart needs.
 *
 * @param loading ids of (+) expanders that are loading: "up" or the parent id.
 */
export function buildHierarchyOption(
  data: HierarchyData,
  formatMessage: FormatMessage,
  loading: ReadonlySet<string> = new Set()
) {
  const typesPresent = new Set<string>();
  let hasDestroyed = false;
  let hasAttachment = false;
  let hasScientificNames = false;

  const card = (node: HierarchyNode) => {
    const isCurrent = node.id === data.current.id;
    const destroyed = isDestroyed(node.materialSampleState);
    const type = dotKey(node.materialSampleType);
    typesPresent.add(type);
    hasDestroyed = hasDestroyed || destroyed;
    hasAttachment = hasAttachment || !!node.attachmentCount;

    hasScientificNames = hasScientificNames || !!node.scientificNames;

    const taxonText = node.scientificNames
      ? format.truncateText(
          richSafe(node.scientificNames),
          CARD_TEXT_WIDTH,
          `12px ${HIERARCHY_FONT}`
        )
      : "";

    const sub =
      (node.storageUnit ?? formatMessage("noStorageUnit")) +
      (destroyed ? ` · ${formatMessage("destroyedLabel")}` : "");

    const pill = node.attachmentCount
      ? attachmentPill(node.attachmentCount)
      : undefined;
    // ECharts truncates left to right, which would drop the pill: shorten the text to leave it room.
    const subText = pill
      ? format.truncateText(
          sub,
          CARD_TEXT_WIDTH - pill.width - 22,
          `12px ${HIERARCHY_FONT}`
        )
      : sub;

    return {
      id: node.id,
      name: node.name,
      raw: node,
      label: {
        show: true,
        position: "inside",
        backgroundColor: "#fff",
        borderRadius: 6,
        padding: [8, 12],
        width: CARD_TEXT_WIDTH,
        align: "left",
        overflow: "truncate",
        rich: pill ? { ...RICH, pill } : RICH,
        borderColor: isCurrent ? NAVY : destroyed ? DESTROYED_BORDER : BORDER,
        borderWidth: isCurrent ? 2 : 1,
        borderType: destroyed ? "dashed" : "solid",
        formatter:
          `{${destroyed ? "idMuted" : "id"}|${richSafe(node.name)}}\n` +
          (taxonText ? `{taxon|${taxonText}}\\n` : "") +
          `{d_${type}|}{t|  ${richSafe(subText)}}` +
          (pill ? "{pill|}" : "")
      }
    };
  };

  const expander = (
    direction: "up" | "down",
    parentId: string,
    count: number
  ) => ({
    name: "",
    kind: "expander",
    direction,
    parentId,
    symbol: loading.has(parentId) ? LOADING_SYMBOL : PLUS_SYMBOL,
    symbolSize: 24,
    label: {
      show: true,
      position: direction === "up" ? "left" : "right",
      color: MUTED,
      fontSize: 12,
      fontFamily: HIERARCHY_FONT,
      formatter:
        direction === "up"
          ? formatMessage("hierarchyMoreLevels", { count })
          : `+${count}`
    }
  });

  const descendants = (id: string): any[] => {
    const kids: any[] = (data.children[id] ?? []).map((child) => ({
      ...card(child),
      children: descendants(child.id)
    }));
    const unloaded = data.unloadedChildCount[id];
    if (unloaded) {
      kids.push(expander("down", id, unloaded));
    }
    return kids;
  };

  let root: any = {
    ...card(data.current),
    children: descendants(data.current.id)
  };
  for (const ancestor of data.ancestors) {
    const branch = root;
    const siblings =
      ancestor.id === data.ancestors[0]?.id
        ? data.children[ancestor.id] ?? []
        : [];

    const branches = siblings.map((sibling) =>
      sibling.id === data.current.id
        ? branch
        : { ...card(sibling), children: [] }
    );

    if (!siblings.some((sibling) => sibling.id === data.current.id)) {
      branches.unshift(branch);
    }

    root = { ...card(ancestor), children: branches };
  }
  const hiddenUp = data.ancestorTotal - data.ancestors.length;
  if (hiddenUp > 0) {
    root = { ...expander("up", "up", hiddenUp), children: [root] };
  }

  // Leaves set the height (one card row each); edge depth sets the width.
  const measure = (node: any, depth: number): [number, number] =>
    node.children?.length
      ? node.children
          .map((child) => measure(child, depth + 1))
          .reduce(([l1, d1], [l2, d2]) => [l1 + l2, Math.max(d1, d2)])
      : [1, depth];
  const [leafCount, depth] = measure(root, 0);

  /** Popup body: the name, then only the fields that have data. */
  const tooltip = (node: HierarchyNode) => {
    const rule = `border-top:1px solid ${BORDER};margin-top:8px;padding-top:8px;`;
    const fields = [
      ["field_determination.scientificName", node.scientificNames],
      ["field_materialSampleType", node.materialSampleType],
      ["field_preparationType", node.preparationType],
      ["field_materialSampleState", node.materialSampleState],
      ["field_storageUnit", node.storageUnit]
    ]
      .filter(([, value]) => value)
      .map(
        ([labelKey, value]) =>
          `<div style="margin-top:8px"><div style="color:${MUTED};font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase">${_.escape(
            formatMessage(labelKey as string)
          )}</div>${_.escape(value)}</div>`
      )
      .join("");
    const attachments = node.attachmentCount
      ? `<div style="display:flex;align-items:center;gap:6px;color:${NAVY};font-weight:600;${
          fields ? rule : ""
        }"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24"><path ${PAPERCLIP}/></svg>${_.escape(
          formatMessage("hierarchyAttachmentCount", {
            count: node.attachmentCount
          })
        )}</div>`
      : "";
    const body = fields + attachments;
    return (
      `<b>${_.escape(node.name)}</b>` +
      (body ? `<div style="${rule}"></div>` : "") +
      // The first block sits right under the title's line.
      (body && `<div style="margin-top:-8px">${body}</div>`)
    );
  };

  const option = {
    animation: false,
    tooltip: {
      trigger: "item",
      backgroundColor: "#fff",
      borderColor: BORDER,
      borderWidth: 1,
      padding: [10, 14],
      textStyle: { color: "#333", fontSize: 13, fontFamily: HIERARCHY_FONT },
      // Outside the chart's scroll box, which would clip it.
      appendToBody: true,
      // ECharts defaults to nowrap; long unbroken names must wrap anywhere.
      extraCssText:
        "max-width:min(360px,90vw);white-space:normal;overflow-wrap:anywhere;" +
        "box-shadow:0 .5rem 1rem rgba(0,0,0,.15);border-radius:.375rem;",
      formatter: (params: any) => {
        const item = params.data;
        if (item?.kind === "expander") {
          return _.escape(
            formatMessage("hierarchyShowMoreLevels", {
              count: HIERARCHY_LEVELS
            })
          );
        }
        return item?.raw ? tooltip(item.raw) : "";
      }
    },
    series: [
      {
        type: "tree",
        rowPerLeaf: true,
        // A new root gets a new view: ECharts' tree diff crashes removing the root (+) when animation is off.
        id: root.id ?? "up",
        orient: "LR",
        left: MARGIN_LEFT,
        right: MARGIN_RIGHT,
        top: MARGIN_Y,
        bottom: MARGIN_Y,
        roam: false,
        animation: false,
        expandAndCollapse: false,
        initialTreeDepth: -1,
        symbol: "circle",
        symbolSize: 1,
        edgeShape: "polyline",
        edgeForkPosition: `${
          ((CARD_WIDTH + COLUMN_WIDTH) / 2 / COLUMN_WIDTH) * 100
        }%`,
        lineStyle: { color: "#ced4da", width: 1.5 },
        itemStyle: { color: "#ced4da", borderWidth: 0 },
        emphasis: {
          focus: "ancestor",
          lineStyle: { color: NAVY, width: 2 }
        },
        data: [root]
      }
    ]
  };

  return {
    option,
    height: Math.max(
      240,
      leafCount *
        (hasScientificNames ? TAXON_CARD_ROW_HEIGHT : CARD_ROW_HEIGHT) +
        2 * MARGIN_Y
    ),
    width: depth * COLUMN_WIDTH + MARGIN_LEFT + MARGIN_RIGHT,
    typesPresent: [...typesPresent],
    hasDestroyed,
    hasAttachment
  };
}

/** Primary scientific determinations of all directly associated organisms. */
export function hierarchyScientificNames(
  organisms: ReadonlyArray<any> = []
): string | undefined {
  const names = organisms
    .flatMap((organism) => {
      const determinations =
        organism?.determination ?? organism?.attributes?.determination ?? [];

      return determinations.map((determination) =>
        getDeterminations([determination])
      );
    })
    .filter(Boolean);

  return [...new Set(names)].join(", ") || undefined;
}

/** Converts a dina_material_sample_index hit _source into a node and its parent id. */
export function hierarchyNodeFromSource(source: any): {
  node: HierarchyNode;
  parentId?: string;
} {
  const attributes = source?.data?.attributes ?? {};
  const included = (type: string) =>
    source?.included?.find((item) => item?.type === type)?.attributes;
  return {
    node: {
      id: source.data.id,
      name: attributes.materialSampleName || source.data.id,
      materialSampleType: attributes.materialSampleType ?? undefined,
      materialSampleState: attributes.materialSampleState ?? undefined,
      preparationType: included("preparation-type")?.name,
      storageUnit: included("storage-unit-usage")?.storageUnitName,
      attachmentCount: source.data.relationships?.attachment?.data?.length,
      scientificNames: hierarchyScientificNames(
        source?.included?.filter((item) => item?.type === "organism")
      )
    },
    parentId: attributes.hierarchy?.find((item) => item.rank === 2)?.uuid
  };
}
