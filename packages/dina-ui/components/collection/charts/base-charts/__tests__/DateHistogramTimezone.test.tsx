/**
 * UTC+ timezone: converting local dates to UTC would give the previous day.
 * @jest-environment ./jest-environment-berlin.js
 */
import { mountWithAppContext } from "common-ui";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Utils } from "@react-awesome-query-builder/ui";
import DateHistogram from "../DateHistogram";

let mockClick: ((params: { name: string }) => void) | undefined;

jest.mock("echarts-for-react", () => ({
  __esModule: true,
  default: (props: any) => {
    mockClick = props.onEvents?.click;
    return <div data-testid="histogram" />;
  }
}));

const field = "data.attributes.createdOn";
const mockPost = jest.fn(async () => ({
  data: {
    aggregations: {
      by_date: { buckets: [{ key_as_string: "2026-03-15", doc_count: 1 }] }
    }
  }
}));

const OriginalDate = global.Date;
const fixedTime = OriginalDate.parse("2026-03-14T23:30:00Z");

describe("DateHistogram in a timezone ahead of UTC", () => {
  let setQueryBuilderTree: jest.Mock;
  let setSubmittedQueryBuilderTree: jest.Mock;

  beforeEach(async () => {
    // 00:30 on March 15 in Berlin is still March 14 in UTC.
    global.Date = new Proxy(OriginalDate, {
      construct(target, args) {
        return Reflect.construct(
          target,
          args.length === 0 ? [fixedTime] : args
        );
      }
    });
    mockPost.mockClear();
    mockClick = undefined;
    setQueryBuilderTree = jest.fn();
    setSubmittedQueryBuilderTree = jest.fn();

    mountWithAppContext(
      <DateHistogram
        indexName="dina_material_sample_index"
        dateFieldPath={field}
        queryBuilderFieldPath={field}
        renderTitle={() => "Title"}
        addFilter
        queryBuilderTree={Utils.loadTree({
          id: "root",
          type: "group",
          children1: []
        })}
        setQueryBuilderTree={setQueryBuilderTree}
        setSubmittedQueryBuilderTree={setSubmittedQueryBuilderTree}
      />,
      { apiContext: { apiClient: { axios: { post: mockPost } } as any } }
    );
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    await screen.findByTestId("histogram");
  });

  afterEach(() => {
    cleanup();
    global.Date = OriginalDate;
  });

  const selectPreset = async (label: string) => {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "All Time" }));
    await user.click(screen.getByRole("button", { name: label }));
  };

  const lastRule = () => {
    expect(setQueryBuilderTree).toHaveBeenCalledTimes(1);
    const tree: any = Utils.getTree(setQueryBuilderTree.mock.calls[0][0]);
    return tree.children1[0].properties;
  };

  it("adds a filter for the clicked day", async () => {
    expect(new Date().getTimezoneOffset()).toBe(-60);
    await selectPreset("Last 7 days");
    mockClick!({ name: "2026-03-15" });

    expect(lastRule()).toMatchObject({
      field,
      operator: "equals",
      value: ["2026-03-15"]
    });
    expect(setSubmittedQueryBuilderTree).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["Last 24 hours", "2026-03-15 00:00", "equals", "2026-03-15"],
    [
      "Last 3 months",
      "2026-03",
      "between",
      '{ "low": "2026-03-01", "high": "2026-03-31" }'
    ],
    [
      "All Time",
      "2026",
      "between",
      '{ "low": "2026-01-01", "high": "2026-12-31" }'
    ]
  ])(
    "preserves the clicked date with the %s preset and bucket %s",
    async (preset, bucket, operator, value) => {
      if (preset !== "All Time") {
        await selectPreset(preset);
      }
      mockClick!({ name: bucket });

      expect(lastRule()).toMatchObject({
        field,
        operator,
        value: [value]
      });
    }
  );

  it.each([
    ["Last 7 days", "2026-03-08", "2026-03-15"],
    ["Last 30 days", "2026-02-13", "2026-03-15"],
    ["Last 3 months", "2025-12-15", "2026-03-15"],
    ["Last 6 months", "2025-09-15", "2026-03-15"],
    ["This Year", "2026-01-01", "2026-03-15"],
    ["Last Year", "2025-03-15", "2026-03-15"]
  ])("uses local dates for the %s range", async (preset, start, end) => {
    mockPost.mockClear();
    await selectPreset(preset);

    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const query: any = (mockPost.mock.calls[0] as any)[1];
    expect(query.query.bool.must).toContainEqual({
      range: { [field]: { gte: start, lte: end } }
    });
  });

  it("keeps exact timestamps for the last 24 hours", async () => {
    mockPost.mockClear();
    await selectPreset("Last 24 hours");

    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const query: any = (mockPost.mock.calls[0] as any)[1];
    expect(query.query.bool.must).toContainEqual({
      range: {
        [field]: {
          gte: "2026-03-13T23:30:00.000Z",
          lte: "2026-03-14T23:30:00.000Z"
        }
      }
    });
  });
});
