import { DinaForm, mountWithAppContext } from "common-ui";
import { MultilingualTextFields } from "../MultilingualTextFields";
import "@testing-library/jest-dom";

describe("MultilingualTextFields component", () => {
  it("Shows one field per supported language.", () => {
    const wrapper = mountWithAppContext(
      <DinaForm initialValues={{}}>
        <MultilingualTextFields
          name="multilingualTitle"
          labelPrefix="field_title"
        />
      </DinaForm>,
      { instanceContext: { supportedLanguages: "en,de" } }
    );

    expect(wrapper.getAllByRole("textbox")).toHaveLength(2);
    expect(wrapper.getByText("English Title")).toBeInTheDocument();
    expect(wrapper.getByText("German Title")).toBeInTheDocument();
    expect(wrapper.queryByText("French Title")).not.toBeInTheDocument();
  });

  it("Also shows a language the record already has, with its value.", () => {
    const wrapper = mountWithAppContext(
      <DinaForm initialValues={{ multilingualTitle: { fr: "Titre" } }}>
        <MultilingualTextFields
          name="multilingualTitle"
          labelPrefix="field_title"
        />
      </DinaForm>,
      { instanceContext: { supportedLanguages: "en,de" } }
    );

    expect(wrapper.getAllByRole("textbox")).toHaveLength(3);
    expect(
      wrapper.getByRole("textbox", { name: "French Title" })
    ).toHaveDisplayValue("Titre");
  });
});
