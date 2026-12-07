/** Makes every property optional and nullable, as the APIs may omit or null them. */
type Nullable<T> = { [K in keyof T]?: T[K] | null };

/** One language and its text, e.g. { lang: "en", desc: "..." } or { languageCode: "en", name: "..." }. */
export type MultilingualPair<
  TextKey extends string,
  LangKey extends string = "lang"
> = Record<LangKey | TextKey, string>;

/** A stored multilingual field: a list of language and text pairs, e.g. { descriptions: [...] }. */
export type MultilingualList<ListKey extends string, TextKey extends string> = {
  [K in ListKey]?: Nullable<MultilingualPair<TextKey>>[] | null;
};

/** The editable { lang: text } format used by the MultilingualTextFields component. */
export type MultilingualFormValue = Partial<Record<string, string>>;
