/**
 * UTC+ timezone: converting a picked date to UTC would give the previous day.
 * @jest-environment ./jest-environment-berlin.js
 */
import { mountWithAppContext } from "common-ui/lib/test-util/mock-app-context";
import QueryBuilderDateSearch from "../QueryBuilderDateSearch";
import { DinaForm } from "common-ui/lib/formik-connected/DinaForm";
import { QueryBuilderContextProvider } from "../../QueryBuilder";
import _ from "lodash";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

describe("QueryBuilderDateSearch calendar selection", () => {
  it.each(["equals", "between"])(
    "Preserves local calendar dates for the %s operator",
    async (matchType) => {
      const setValue = jest.fn();
      const { getAllByRole, container } = mountWithAppContext(
        <DinaForm initialValues={{}}>
          <QueryBuilderContextProvider
            value={{ performSubmit: _.noop, groups: [] }}
          >
            <QueryBuilderDateSearch
              matchType={matchType}
              value=""
              setValue={setValue}
            />
          </QueryBuilderContextProvider>
        </DinaForm>
      );

      const now = new Date();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const prefix = `${now.getFullYear()}-${month}`;
      const inputs = getAllByRole("textbox");

      const selectDay = async (input: HTMLElement, day: number) => {
        await userEvent.click(input);

        const dayElement = container.querySelector<HTMLElement>(
          `.react-datepicker__day--${String(day).padStart(
            3,
            "0"
          )}:not(.react-datepicker__day--outside-month)`
        );

        expect(dayElement).toBeInTheDocument();
        await userEvent.click(dayElement!);
      };

      await selectDay(inputs[0], 9);

      if (matchType === "between") {
        await selectDay(inputs[1], 19);

        expect(setValue).toHaveBeenLastCalledWith(
          JSON.stringify({
            low: `${prefix}-09`,
            high: `${prefix}-19`
          })
        );
      } else {
        expect(setValue).toHaveBeenLastCalledWith(`${prefix}-09`);
      }
    }
  );
});
