import * as echarts from "echarts";
import {
  HierarchyData,
  HierarchyNode,
  buildHierarchyOption,
  hierarchyNodeFromSource,
  hierarchyScientificNames
} from "../materialSampleHierarchyOption";

const MESSAGES = {
  noStorageUnit: "No storage unit",
  destroyedLabel: "Destroyed",
  hierarchyMoreLevels: "{count} more",
  hierarchyShowMoreLevels: "Show {count} more levels",
  field_materialSampleType: "Material Sample Type",
  field_preparationType: "Preparation Type",
  field_materialSampleState: "Material Sample State",
  field_storageUnit: "Storage Unit"
};

const formatMessage = (id: string, values?: Record<string, any>) =>
  (MESSAGES[id] ?? id).replace(/\{(\w+)\}/g, (_m, key) => values?.[key]);

const sample = (id: string, extra: Partial<HierarchyNode> = {}) => ({
  id,
  name: id,
  ...extra
});

const baseData = (extra: Partial<HierarchyData> = {}): HierarchyData => ({
  current: sample("current", { materialSampleType: "WHOLE_ORGANISM" }),
  ancestors: [],
  ancestorTotal: 0,
  children: {},
  unloadedChildCount: {},
  ...extra
});

/** Walks down the first-child path, returning the nodes in order. */
function firstChildPath(node: any): any[] {
  const path = [node];
  while (node.children?.length) {
    node = node.children[0];
    path.push(node);
  }
  return path;
}

const rootOf = (data: HierarchyData, loading?: Set<string>) =>
  buildHierarchyOption(data, formatMessage, loading).option.series[0].data[0];

describe("buildHierarchyOption", () => {
  it("Gives the current sample a 2px navy border and others a 1px grey one", () => {
    const root = rootOf(baseData({ children: { current: [sample("child")] } }));

    expect(root.raw.id).toEqual("current");
    // The id lets the section find the current card to scroll to it.
    expect(root.id).toEqual("current");
    expect(root.label).toMatchObject({
      borderColor: "#335075",
      borderWidth: 2,
      borderType: "solid"
    });
    expect(root.children[0].label).toMatchObject({
      borderColor: "#dee2e6",
      borderWidth: 1,
      borderType: "solid"
    });
  });

  it("Shows destroyed samples dashed and muted with a Destroyed suffix", () => {
    const { option, hasDestroyed } = buildHierarchyOption(
      baseData({
        children: {
          current: [sample("gone", { materialSampleState: "destroyed" })]
        }
      }),
      formatMessage
    );
    const destroyed = option.series[0].data[0].children[0];

    expect(hasDestroyed).toEqual(true);
    expect(destroyed.label).toMatchObject({
      borderColor: "#adb5bd",
      borderType: "dashed"
    });
    expect(destroyed.label.formatter).toEqual(
      "{idMuted|gone}\n{d_OTHER|}{t|  No storage unit · Destroyed}"
    );
  });

  it("Colours the type dot by material sample type and lists the types present", () => {
    const { option, typesPresent, hasDestroyed } = buildHierarchyOption(
      baseData({
        children: {
          current: [
            sample("part", { materialSampleType: "ORGANISM_PART" }),
            sample("dna", { materialSampleType: "MOLECULAR_SAMPLE" }),
            sample("mix", { materialSampleType: "MIXED_ORGANISMS" })
          ]
        }
      }),
      formatMessage
    );
    const root = option.series[0].data[0];
    const dots = [root, ...root.children].map(
      (node) => node.label.formatter.match(/\{(d_\w+)\|\}/)[1]
    );

    expect(dots).toEqual([
      "d_WHOLE_ORGANISM",
      "d_ORGANISM_PART",
      "d_MOLECULAR_SAMPLE",
      "d_OTHER"
    ]);
    expect(root.label.rich.d_WHOLE_ORGANISM.backgroundColor).toEqual("#335075");
    expect(root.label.rich.d_ORGANISM_PART.backgroundColor).toEqual("#117c8d");
    expect(root.label.rich.d_MOLECULAR_SAMPLE.backgroundColor).toEqual(
      "#61a1fe"
    );
    expect(root.label.rich.d_OTHER.backgroundColor).toEqual("#adb5bd");
    expect(typesPresent.sort()).toEqual([
      "MOLECULAR_SAMPLE",
      "ORGANISM_PART",
      "OTHER",
      "WHOLE_ORGANISM"
    ]);
    expect(hasDestroyed).toEqual(false);
  });

  it("Shows the storage unit on line 2, or 'No storage unit'", () => {
    const root = rootOf(
      baseData({
        current: sample("current", {
          materialSampleType: "WHOLE_ORGANISM",
          storageUnit: "Drawer 12"
        }),
        children: { current: [sample("child")] }
      })
    );

    expect(root.label.formatter).toEqual(
      "{id|current}\n{d_WHOLE_ORGANISM|}{t|  Drawer 12}"
    );
    expect(root.children[0].label.formatter).toEqual(
      "{id|child}\n{d_OTHER|}{t|  No storage unit}"
    );
  });

  it("Adds an attachment count pill after the storage unit", () => {
    const { option, hasAttachment } = buildHierarchyOption(
      baseData({
        children: {
          current: [
            sample("a", { attachmentCount: 4, storageUnit: "Box ".repeat(30) })
          ]
        }
      }),
      formatMessage
    );
    const root = option.series[0].data[0];
    const child = root.children[0];

    expect(hasAttachment).toEqual(true);
    expect(root.label.formatter).not.toContain("{pill|}");
    // A long storage unit is shortened so the pill stays on the card.
    expect(child.label.formatter).toMatch(/\.\.\.\}\{pill\|\}$/);
    expect(
      decodeURIComponent(child.label.rich.pill.backgroundColor.image)
    ).toContain(">4</text>");
    expect(option.tooltip.formatter({ data: child })).toContain(
      "hierarchyAttachmentCount"
    );
  });

  it("Places a (+) left of the topmost loaded ancestor and right of unloaded children", () => {
    // 12-level lineage: 5 of 7 ancestors loaded, 5 generations of descendants loaded.
    const ancestors = ["p1", "p2", "p3", "p4", "p5"].map((id) => sample(id));
    const children = {
      current: [sample("c1")],
      c1: [sample("c2")],
      c2: [sample("c3")],
      c3: [sample("c4")],
      c4: [sample("c5")]
    };
    const root = rootOf(
      baseData({
        ancestors,
        ancestorTotal: 7,
        children,
        unloadedChildCount: { c5: 3 }
      })
    );
    const path = firstChildPath(root);

    // (+), 5 ancestors (topmost first), current, 5 descendants, (+).
    expect(path.map((node) => node.raw?.id ?? node.kind)).toEqual([
      "expander",
      "p5",
      "p4",
      "p3",
      "p2",
      "p1",
      "current",
      "c1",
      "c2",
      "c3",
      "c4",
      "c5",
      "expander"
    ]);

    const up = path[0];
    expect(up).toMatchObject({
      kind: "expander",
      direction: "up",
      parentId: "up",
      symbolSize: 24
    });
    expect(up.label).toMatchObject({ position: "left", formatter: "2 more" });

    const down = path[path.length - 1];
    expect(down).toMatchObject({
      kind: "expander",
      direction: "down",
      parentId: "c5",
      symbolSize: 24
    });
    expect(down.label).toMatchObject({ position: "right", formatter: "+3" });
  });

  it("Has no (+) once the whole lineage is loaded", () => {
    const root = rootOf(
      baseData({
        ancestors: [sample("p1")],
        ancestorTotal: 1,
        children: { current: [sample("c1")] }
      })
    );
    const path = firstChildPath(root);

    expect(path.map((node) => node.raw.id)).toEqual(["p1", "current", "c1"]);
  });

  it("Swaps the (+) symbol while that direction is loading", () => {
    const data = baseData({ ancestors: [], ancestorTotal: 3 });

    expect(rootOf(data, new Set(["up"])).symbol).not.toEqual(
      rootOf(data).symbol
    );
  });

  it("Sizes the chart from the visible leaves and depth", () => {
    const small = buildHierarchyOption(
      baseData({ children: { current: [sample("c1")] } }),
      formatMessage
    );
    expect(small.height).toEqual(240);
    expect(small.width).toEqual(1 * 290 + 90 + 230);

    const wide = buildHierarchyOption(
      baseData({
        children: {
          current: Array.from({ length: 40 }, (_v, i) => sample(`c${i}`))
        }
      }),
      formatMessage
    );
    // A full row per leaf inside the 30px top and bottom margins.
    expect(wide.height).toEqual(40 * 66 + 60);
  });

  it("Escapes HTML in the tooltip", () => {
    const { option } = buildHierarchyOption(
      baseData({
        current: sample("<img src=x onerror=alert(1)>", {
          preparationType: "Pinned"
        })
      }),
      formatMessage
    );
    const html = option.tooltip.formatter({
      data: option.series[0].data[0]
    });

    expect(html).toContain("<b>&lt;img src=x onerror=alert(1)&gt;</b>");
    expect(html).toContain("Preparation Type</div>Pinned</div>");
    // Fields without data are left out.
    expect(html).not.toContain("Storage Unit");
    expect(html).not.toContain("hierarchyAttachmentCount");
  });

  it("Survives loading the last ancestors in real ECharts", () => {
    const ancestors = Array.from({ length: 7 }, (_v, i) => sample(`a${i}`));
    const chart = echarts.init(null as any, null as any, {
      renderer: "svg",
      ssr: true,
      width: 3000,
      height: 600
    });
    const render = (loaded: number) =>
      chart.setOption(
        buildHierarchyOption(
          baseData({ ancestors: ancestors.slice(0, loaded), ancestorTotal: 7 }),
          formatMessage
        ).option as any,
        true
      );

    render(5);
    // The root (+) disappears here while its children stay.
    expect(() => render(7)).not.toThrow();
    chart.dispose();
  });

  it("Keeps a big last subtree below its childless siblings (bug 82813)", () => {
    // Childless siblings, then a last child with many children: the tidy tree centred those beside the siblings.
    const siblings = Array.from({ length: 9 }, (_v, i) => sample(`s${i}`));
    const last = sample("last");
    const grandchildren = Array.from({ length: 17 }, (_v, i) =>
      sample(`g${i}`)
    );
    const { option, height } = buildHierarchyOption(
      baseData({
        children: { current: [...siblings, last], last: grandchildren }
      }),
      formatMessage
    );
    const chart = echarts.init(null as any, null as any, {
      renderer: "svg",
      ssr: true,
      width: 2000,
      height
    });
    chart.setOption(option as any);
    const tree = (chart as any).getModel().getSeriesByIndex(0).getData().tree;
    const y = (id: string) => tree.getNodeById(id).getLayout().y;

    const lastSiblingY = y("s8");
    expect(grandchildren.every((g) => y(g.id) > lastSiblingY)).toEqual(true);
    // One row per leaf, parents centred on their children.
    const rowHeight = y("s1") - y("s0");
    expect(y("g0") - lastSiblingY).toBeCloseTo(rowHeight);
    expect(y("last")).toBeCloseTo((y("g0") + y("g16")) / 2);
    chart.dispose();
  });

  it("Leaves a gap between cards and forks the lines between columns", () => {
    // 4 leaves: just over the 240px minimum height, where rows used to be squeezed.
    const { option, height, width } = buildHierarchyOption(
      baseData({
        children: {
          current: [sample("a"), sample("b"), sample("c")],
          a: [sample("a1"), sample("a2")]
        }
      }),
      formatMessage
    );
    const chart = echarts.init(null as any, null as any, {
      renderer: "svg",
      ssr: true,
      width,
      height
    });
    chart.setOption(option as any);
    const tree = (chart as any).getModel().getSeriesByIndex(0).getData().tree;
    const layout = (id: string) => tree.getNodeById(id).getLayout();
    // A card is 222px wide and 56px tall, hanging to the right of its node.
    expect(layout("c").y - layout("b").y).toBeGreaterThan(56);
    const fork =
      (parseFloat(option.series[0].edgeForkPosition) / 100) *
      (layout("a").x - layout("current").x);
    expect(fork).toBeGreaterThan(222);
    expect(fork).toBeLessThan(layout("a").x - layout("current").x);
    chart.dispose();
  });

  it("Levels a parent with its middle child when it has an odd number of children", () => {
    // Uneven subtrees: p1 has 3 children, p3 has 9, the rest have none.
    const parents = ["p1", "p2", "p3", "p4", "p5"].map((id) => sample(id));
    const kids = (prefix: string, n: number) =>
      Array.from({ length: n }, (_v, i) => sample(`${prefix}c${i}`));
    const { option, height } = buildHierarchyOption(
      baseData({
        children: { current: parents, p1: kids("p1", 3), p3: kids("p3", 9) }
      }),
      formatMessage
    );
    const chart = echarts.init(null as any, null as any, {
      renderer: "svg",
      ssr: true,
      width: 2000,
      height
    });
    chart.setOption(option as any);
    const tree = (chart as any).getModel().getSeriesByIndex(0).getData().tree;
    const y = (id: string) => tree.getNodeById(id).getLayout().y;

    expect(y("current")).toBeCloseTo(y("p3"));
    expect(y("p3")).toBeCloseTo(y("p3c4"));
    chart.dispose();
  });
});

describe("hierarchyNodeFromSource", () => {
  it("Reads the node fields and parent id from a search hit", () => {
    const { node, parentId } = hierarchyNodeFromSource({
      data: {
        id: "child-id",
        attributes: {
          materialSampleName: "CNC-1-A",
          materialSampleType: "ORGANISM_PART",
          materialSampleState: "destroyed",
          hierarchy: [
            { uuid: "child-id", rank: 1 },
            { uuid: "parent-id", rank: 2 }
          ]
        },
        relationships: {
          attachment: { data: [{ id: "metadata-id", type: "metadata" }] }
        }
      },
      included: [
        { type: "project", attributes: { name: "Project A" } },
        { type: "preparation-type", attributes: { name: "Pinned" } },
        { type: "storage-unit-usage", attributes: { storageUnitName: "Box 3" } }
      ]
    });

    expect(node).toEqual({
      id: "child-id",
      name: "CNC-1-A",
      materialSampleType: "ORGANISM_PART",
      materialSampleState: "destroyed",
      preparationType: "Pinned",
      storageUnit: "Box 3",
      attachmentCount: 1
    });
    expect(parentId).toEqual("parent-id");
  });
});

describe("hierarchyScientificNames", () => {
  it("Includes primary determinations from all organisms without duplicates", () => {
    expect(
      hierarchyScientificNames([
        {
          isTarget: true,
          determination: [
            { isPrimary: true, scientificName: "Diptera" },
            { isPrimary: false, scientificName: "Insecta" }
          ]
        },
        {
          attributes: {
            determination: [
              { isPrimary: true, verbatimScientificName: "Hymenoptera" },
              { isPrimary: true, scientificName: "Diptera" }
            ]
          }
        }
      ])
    ).toEqual("Diptera, Hymenoptera");
  });

  it("Returns undefined when no determinations are available", () => {
    expect(hierarchyScientificNames([])).toBeUndefined();
    expect(hierarchyScientificNames([{}])).toBeUndefined();
  });

  it("Extracts scientific names from indexed organisms", () => {
    const { node } = hierarchyNodeFromSource({
      data: {
        id: "sample-id",
        attributes: { materialSampleName: "SMF-Be 123" }
      },
      included: [
        {
          type: "organism",
          attributes: {
            determination: [{ isPrimary: true, scientificName: "Diptera" }]
          }
        }
      ]
    });

    expect(node.scientificNames).toEqual("Diptera");
  });

  it("Displays scientific names on cards and in tooltips", () => {
    const { option } = buildHierarchyOption(
      baseData({
        current: sample("current", {
          scientificNames: "Diptera, Hymenoptera",
          storageUnit: "Drawer 12"
        })
      }),
      formatMessage
    );

    const root = option.series[0].data[0];

    expect(root.label.formatter).toContain("{taxon|Diptera, Hymenoptera}");
    expect(root.label.formatter).toContain("Drawer 12");
    expect(option.tooltip.formatter({ data: root })).toContain(
      "Diptera, Hymenoptera"
    );
  });

  it("Allocates additional vertical space for taxonomic information", () => {
    const { height } = buildHierarchyOption(
      baseData({
        children: {
          current: Array.from({ length: 10 }, (_, i) =>
            sample(`child-${i}`, { scientificNames: "Diptera" })
          )
        }
      }),
      formatMessage
    );

    expect(height).toEqual(10 * 84 + 60);
  });
});

describe("Immediate sibling visibility", () => {
  it("Displays siblings while preserving the current sample's descendants", () => {
    const current = sample("current");
    const parent = sample("parent");
    const sibling = sample("sibling", {
      scientificNames: "Diptera"
    });

    const { option } = buildHierarchyOption(
      baseData({
        current,
        ancestors: [parent],
        ancestorTotal: 1,
        children: {
          parent: [current, sibling],
          current: [sample("child")]
        }
      }),
      formatMessage
    );

    const root = option.series[0].data[0];

    expect(root.children).toHaveLength(2);
    expect(root.children[0].children).toHaveLength(1);
    expect(root.children[1].label.formatter).toContain("Diptera");
    expect(root.children[1].children).toHaveLength(0);
  });
});

describe("Immediate sibling visibility", () => {
  it("Displays siblings while preserving the current sample's descendants", () => {
    const current = sample("current");
    const parent = sample("parent");
    const sibling = sample("sibling", {
      scientificNames: "Diptera"
    });

    const { option } = buildHierarchyOption(
      baseData({
        current,
        ancestors: [parent],
        ancestorTotal: 1,
        children: {
          parent: [current, sibling],
          current: [sample("child")]
        }
      }),
      formatMessage
    );

    const root = option.series[0].data[0];

    expect(root.children).toHaveLength(2);
    expect(root.children[0].children).toHaveLength(1);
    expect(root.children[1].label.formatter).toContain("Diptera");
    expect(root.children[1].children).toHaveLength(0);
  });
});
