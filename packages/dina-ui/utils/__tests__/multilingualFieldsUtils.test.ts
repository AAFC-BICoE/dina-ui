import {
  multilingualFieldsForForm,
  multilingualFieldsForSave
} from "../multilingualFieldsUtils";

describe("multilingualFieldsUtils", () => {
  it("Converts the multilingual fields to the editable format.", () => {
    expect(
      multilingualFieldsForForm({
        name: "unchanged",
        multilingualTitle: { titles: [{ lang: "en", title: "Title" }] },
        multilingualDescription: {
          descriptions: [
            { lang: "en", desc: "English" },
            { lang: "de", desc: "Deutsch" }
          ]
        }
      })
    ).toEqual({
      name: "unchanged",
      multilingualTitle: { en: "Title" },
      multilingualDescription: { en: "English", de: "Deutsch" }
    });
  });

  it("Converts a null field to an empty one and leaves missing fields out.", () => {
    expect(
      multilingualFieldsForForm({ name: "name", multilingualDescription: null })
    ).toEqual({ name: "name", multilingualDescription: {} });
  });

  it("Converts the multilingual fields back, dropping blank values.", () => {
    expect(
      multilingualFieldsForSave({
        name: "unchanged",
        multilingualTitle: { en: "Title", fr: "  " },
        multilingualDescription: { en: "", de: "Deutsch" }
      })
    ).toEqual({
      name: "unchanged",
      multilingualTitle: { titles: [{ lang: "en", title: "Title" }] },
      multilingualDescription: {
        descriptions: [{ lang: "de", desc: "Deutsch" }]
      }
    });
  });

  it("Sets the multilingual fields to null when every value is blank.", () => {
    expect(
      multilingualFieldsForSave({
        multilingualTitle: { en: "", fr: undefined },
        multilingualDescription: {}
      })
    ).toEqual({ multilingualTitle: null, multilingualDescription: null });
  });

  it("Converts organization names, which are a plain list with upper-case codes.", () => {
    expect(
      multilingualFieldsForForm({
        names: [
          { languageCode: "EN", name: "Org" },
          { languageCode: "DE", name: "Organisation" }
        ]
      })
    ).toEqual({ names: { en: "Org", de: "Organisation" } });

    expect(
      multilingualFieldsForSave({
        names: { en: "Org", fr: "", de: "Organisation" }
      })
    ).toEqual({
      names: [
        { languageCode: "EN", name: "Org" },
        { languageCode: "DE", name: "Organisation" }
      ]
    });
    expect(multilingualFieldsForSave({ names: { en: " " } })).toEqual({
      names: null
    });
  });

  it("Trims the saved text, keeping the line breaks inside it.", () => {
    expect(
      multilingualFieldsForSave({
        multilingualTitle: { en: "  Title " },
        multilingualDescription: { de: "\n Line one\n\nLine two \t" },
        names: { en: " Org  " }
      })
    ).toEqual({
      multilingualTitle: { titles: [{ lang: "en", title: "Title" }] },
      multilingualDescription: {
        descriptions: [{ lang: "de", desc: "Line one\n\nLine two" }]
      },
      names: [{ languageCode: "EN", name: "Org" }]
    });
  });

  it("Leaves missing multilingual fields alone.", () => {
    expect(multilingualFieldsForSave({ name: "name" })).toEqual({
      name: "name"
    });
  });
});
