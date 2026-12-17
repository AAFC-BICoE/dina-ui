import { TAXONOMIC_RANK_VOCABULARY_PATH } from "@dina-ui/components/controlled-vocabulary/controlledVocabularyItemUtils";
import { mountWithAppContext } from "common-ui/lib/test-util/mock-app-context";
import { DinaForm } from "common-ui/lib/formik-connected/DinaForm";
import { QueryBuilderContextProvider } from "../../QueryBuilder";
import _ from "lodash";
import userEvent from "@testing-library/user-event";
import { Vocabulary } from "packages/dina-ui/types/collection-api";
import QueryRowClassificationSearch, {
  SUPPORTED_CLASSIFICATION_OPERATORS,
  transformClassificationToDSL
} from "../QueryBuilderClassificationSearch";

const TEST_CLASSIFICATIONS: Vocabulary = {
  id: "taxonomicRank",
  type: "vocabulary",
  vocabularyElements: [
    {
      key: "kingdom",
      name: "kingdom",
      multilingualTitle: {
        titles: [
          {
            lang: "en",
            title: "kingdom"
          },
          {
            lang: "fr",
            title: "règne"
          }
        ]
      }
    }
  ]
};

const mockGet = jest.fn<any, any>(async (path) => {
  switch (path) {
    case TAXONOMIC_RANK_VOCABULARY_PATH:
      return { data: TEST_CLASSIFICATIONS.vocabularyElements };
  }
});

const apiContext: any = {
  apiClient: { get: mockGet }
};

describe("QueryBuilderClassificationSearch", () => {
  describe("QueryBuilderClassificationSearch Component", () => {
    it("Display field if match type is equals", async () => {
      // This test will just ensure the layout does not change unexpectedly.
      // Any changes to the layout, the snapshots will need to be updated.
      const textSearchEquals = mountWithAppContext(
        <DinaForm initialValues={{}}>
          <QueryBuilderContextProvider
            value={{ performSubmit: _.noop, groups: [] }}
          >
            <QueryRowClassificationSearch
              value='{"searchValue":"","selectedOperator":"exactMatch","selectedClassificationRank":"class"}'
              setValue={jest.fn}
              isInColumnSelector={false}
            />
          </QueryBuilderContextProvider>
        </DinaForm>,
        {
          apiContext
        }
      );

      // Expect a snapshot with the text field being displayed.
      expect(textSearchEquals.asFragment()).toMatchSnapshot(
        "Expect text field to be displayed since match type is equals"
      );

      const textSearchEmpty = mountWithAppContext(
        <DinaForm initialValues={{}}>
          <QueryBuilderContextProvider
            value={{ performSubmit: _.noop, groups: [] }}
          >
            <QueryRowClassificationSearch
              value='{"searchValue":"","selectedOperator":"empty","selectedClassificationRank":"class"}'
              setValue={jest.fn}
              isInColumnSelector={false}
            />
          </QueryBuilderContextProvider>
        </DinaForm>,
        {
          apiContext
        }
      );

      // Expect a snapshot without the text field being displayed.
      expect(textSearchEmpty.asFragment()).toMatchSnapshot(
        "Expect text field not to be displayed since the match type is not equals"
      );
    });

    it("Should call performSubmit on enter key press in textfield", async () => {
      const mockPerformSubmit = jest.fn();
      const wrapper = mountWithAppContext(
        <DinaForm initialValues={{}}>
          <QueryBuilderContextProvider
            value={{ performSubmit: mockPerformSubmit, groups: [] }}
          >
            <QueryRowClassificationSearch
              value='{"searchValue":"","selectedOperator":"exactMatch","selectedClassificationRank":"class"}'
              setValue={jest.fn}
              isInColumnSelector={false}
            />
          </QueryBuilderContextProvider>
        </DinaForm>,
        {
          apiContext
        }
      );

      // Find the text field element
      const textField = wrapper.getByRole("textbox");

      // Expect performSubmit to not be called yet.
      expect(mockPerformSubmit).toHaveBeenCalledTimes(0);

      // Simulate user typing "enter" key
      await userEvent.type(textField, "{enter}");

      // Expect performSubmit to be called once
      expect(mockPerformSubmit).toHaveBeenCalledTimes(1);
    });
  });

  describe("transformClassificationToDSL function", () => {
    // Loop through all the possible operators and generate a snapshot for each.
    SUPPORTED_CLASSIFICATION_OPERATORS.forEach((operator) => {
      test(`Operation: ${operator}`, async () => {
        // Attribute level
        expect(
          transformClassificationToDSL({
            value: `{"selectedClassificationRank":"kingdom","selectedOperator":"${operator}","searchValue":"Animalia"}`,
            fieldPath:
              "included.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification",
            fieldInfo: {
              path: "included.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification",
              distinctTerm: false,
              hideField: false,
              keywordMultiFieldSupport: false,
              containsSupport: false,
              endsWithSupport: false,
              keywordNumericSupport: false,
              optimizedPrefix: false,
              label: "Target Organism Primary Classification",
              type: "classification",
              value: ""
            },
            operation: "noOperator",
            queryType: "classification"
          })
        ).toMatchSnapshot();

        // Parent level test
        expect(
          transformClassificationToDSL({
            value: `{"selectedClassificationRank":"kingdom","selectedOperator":"${operator}","searchValue":"Animalia"}`,
            fieldPath:
              "included.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification",
            fieldInfo: {
              path: "included.attributes.targetIdentifiableEntitySummary.primaryDetermination.classification",
              parentName: "parentMaterialSample",
              parentType: "material-sample",
              distinctTerm: false,
              hideField: false,
              keywordMultiFieldSupport: false,
              containsSupport: false,
              endsWithSupport: false,
              keywordNumericSupport: false,
              optimizedPrefix: false,
              label: "Target Organism Primary Classification",
              type: "classification",
              value: ""
            },
            operation: "noOperator",
            queryType: "classification"
          })
        ).toMatchSnapshot();
      });
    });
  });
});
