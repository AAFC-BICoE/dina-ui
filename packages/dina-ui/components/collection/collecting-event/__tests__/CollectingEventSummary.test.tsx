import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { useDinaFormContext } from "common-ui";
import { CollectingEventSummary } from "../CollectingEventSummary";
import { CollectingEventAttributes } from "../../../../types/collection-api/resources/CollectingEvent";

jest.mock("common-ui", () => ({
  useDinaFormContext: jest.fn(),
  SectionHeading: ({ children }) => <h2>{children}</h2>
}));

jest.mock("../../../resource-select-fields/resource-select-fields", () => ({
  PersonSelectField: () => null
}));

function renderSummary(attributes: Partial<CollectingEventAttributes>) {
  (useDinaFormContext as jest.Mock).mockReturnValue({
    initialValues: {
      type: "collecting-event",
      ...attributes
    }
  });

  return render(<CollectingEventSummary />);
}

describe("CollectingEventSummary dates", () => {
  beforeEach(jest.clearAllMocks);

  it("Displays structured date ranges alongside verbatim dates", () => {
    renderSummary({
      startEventDateTime: "2015-04-30T00:00:00",
      endEventDateTime: "2015-05-08T00:00:00",
      verbatimEventDateTime: "beginning of the raining season"
    });

    expect(screen.getByText("Date", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("2015-04-30 – 2015-05-08")).toBeInTheDocument();
    expect(screen.getByText("Verbatim Date")).toBeInTheDocument();
    expect(
      screen.getByText("beginning of the raining season")
    ).toBeInTheDocument();
  });

  it("Displays both boundaries when no verbatim date exists", () => {
    renderSummary({
      startEventDateTime: "2015-04-30",
      endEventDateTime: "2015-05-08"
    });

    expect(screen.getByText("2015-04-30 – 2015-05-08")).toBeInTheDocument();
    expect(screen.queryByText("Verbatim Date")).not.toBeInTheDocument();
  });

  it("Displays identical start and end dates only once", () => {
    renderSummary({
      startEventDateTime: "2016-06-18T09:00:00",
      endEventDateTime: "2016-06-18T11:00:00"
    });

    expect(screen.getByText("2016-06-18")).toBeInTheDocument();
  });

  it("Displays a start-only date", () => {
    renderSummary({
      startEventDateTime: "2015-04-30"
    });

    expect(screen.getByText("Date", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("2015-04-30")).toBeInTheDocument();
  });

  it("Labels an end-only date correctly", () => {
    renderSummary({
      endEventDateTime: "2015-05-08"
    });

    expect(screen.getByText("End Date")).toBeInTheDocument();
    expect(screen.getByText("2015-05-08")).toBeInTheDocument();
  });

  it.each(["V. 2015", "2011", "18.06.2016"])(
    "Preserves verbatim-only dates: %s",
    (verbatimEventDateTime) => {
      renderSummary({ verbatimEventDateTime });

      expect(screen.getByText("Verbatim Date")).toBeInTheDocument();
      expect(screen.getByText(verbatimEventDateTime)).toBeInTheDocument();
      expect(
        screen.queryByText("Date", { exact: true })
      ).not.toBeInTheDocument();
    }
  );

  it("Preserves partial structured date precision", () => {
    renderSummary({
      startEventDateTime: "2015-04",
      endEventDateTime: "2015-05"
    });

    expect(screen.getByText("2015-04 – 2015-05")).toBeInTheDocument();
  });

  it("Does not display empty date rows", () => {
    renderSummary({
      startEventDateTime: null,
      endEventDateTime: null,
      verbatimEventDateTime: ""
    });

    expect(screen.queryByText("Date", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText("End Date")).not.toBeInTheDocument();
    expect(screen.queryByText("Verbatim Date")).not.toBeInTheDocument();
  });
});
