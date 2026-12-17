import { mountWithAppContext } from "common-ui";
import { useMaterialSampleRelationshipColumns } from "../useMaterialSampleRelationshipColumns";

describe("Child material sample columns", () => {
  it("Displays the primary scientific name of a child sample", () => {
    function TestComponent() {
      const { ELASTIC_SEARCH_COLUMN_CHILDREN_VIEW } =
        useMaterialSampleRelationshipColumns();

      const column = ELASTIC_SEARCH_COLUMN_CHILDREN_VIEW.find(
        (col) => col.id === "scientificName"
      );

      expect(column).toBeDefined();

      const cell = column?.cell as (context: any) => React.ReactNode;

      return (
        <>
          {cell({
            row: {
              original: {
                type: "material-sample",
                included: {
                  organism: [
                    {
                      type: "organism",
                      attributes: {
                        determination: [
                          {
                            isPrimary: true,
                            scientificName: "Diptera"
                          }
                        ]
                      }
                    }
                  ]
                }
              }
            }
          })}
        </>
      );
    }

    const { getByText } = mountWithAppContext(<TestComponent />);
    expect(getByText("Diptera")).toBeTruthy();
  });
});
