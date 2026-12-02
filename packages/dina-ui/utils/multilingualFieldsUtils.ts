import {
  MultilingualDescription,
  MultilingualFormValue,
  MultilingualTitle
} from "../types/common";
import { MultiligualName } from "../types/common/resources/MultilingualName";

/** How the API stores a multilingual field. */
interface MultilingualFieldConfig {
  /** Key holding the list in the stored object. Left out when the field is the list itself. */
  listKey?: string;
  /** Key holding the language in each pair. Defaults to "lang". */
  langKey?: string;
  /** Key holding the text in each pair. */
  textKey: string;
  /** The API stores upper-case language codes (e.g. "EN"), while forms use the instance's lower-case ones. */
  upperCaseLang?: boolean;
}

/** Each multilingual field, and how the API stores it. */
const MULTILINGUAL_FIELDS = {
  multilingualTitle: { listKey: "titles", textKey: "title" },
  multilingualDescription: { listKey: "descriptions", textKey: "desc" },
  // Organization names: [{ languageCode: "EN", name: "..." }]
  names: { langKey: "languageCode", textKey: "name", upperCaseLang: true }
} satisfies Record<string, MultilingualFieldConfig>;

type MultilingualField = keyof typeof MULTILINGUAL_FIELDS;

const FIELD_CONFIGS = Object.entries(MULTILINGUAL_FIELDS) as [
  MultilingualField,
  MultilingualFieldConfig
][];

/** The stored type of each multilingual field. */
interface StoredMultilingualFields {
  multilingualTitle: MultilingualTitle;
  multilingualDescription: MultilingualDescription;
  names: MultiligualName[] | null;
}

/** A resource as a form holds it: each multilingual field it has becomes { lang: text }. */
export type MultilingualFormValues<T> = Omit<T, MultilingualField> & {
  [K in MultilingualField as K extends keyof T
    ? K
    : never]?: MultilingualFormValue;
};

/** Form values as the API stores them: each multilingual field it has is converted back. */
export type MultilingualStoredValues<T> = Omit<T, MultilingualField> & {
  [K in MultilingualField as K extends keyof T
    ? K
    : never]?: StoredMultilingualFields[K];
};

/**
 * Converts each multilingual field the resource has from the stored format to the editable
 * { lang: text } format.
 */
export function multilingualFieldsForForm<T extends object>(
  resource: T
): MultilingualFormValues<T> {
  const values: Record<string, any> = { ...resource };
  for (const [field, config] of FIELD_CONFIGS) {
    if (field in values) {
      const { listKey, langKey = "lang", textKey, upperCaseLang } = config;
      const stored = values[field];
      const pairs: Record<string, any>[] =
        (listKey ? stored?.[listKey] : stored) ?? [];
      values[field] = Object.fromEntries(
        pairs.map((pair) => {
          const lang: string = pair[langKey] ?? "";
          return [
            upperCaseLang ? lang.toLowerCase() : lang,
            pair[textKey] ?? ""
          ];
        })
      );
    }
  }
  return values as MultilingualFormValues<T>;
}

/**
 * Converts each multilingual field the form values have back to the stored format.
 * Text is trimmed, languages without text are dropped, and a field without any text is set to null.
 */
export function multilingualFieldsForSave<T extends object>(
  values: T
): MultilingualStoredValues<T> {
  const resource: Record<string, any> = { ...values };
  for (const [field, config] of FIELD_CONFIGS) {
    if (field in resource) {
      const { listKey, langKey = "lang", textKey, upperCaseLang } = config;
      const pairs = Object.entries<unknown>(resource[field] ?? {})
        .filter(([, text]) => typeof text === "string" && text.trim())
        .map(([lang, text]) => ({
          [langKey]: upperCaseLang ? lang.toUpperCase() : lang,
          [textKey]: (text as string).trim()
        }));
      resource[field] = !pairs.length
        ? null
        : listKey
        ? { [listKey]: pairs }
        : pairs;
    }
  }
  return resource as MultilingualStoredValues<T>;
}
