import { MultilingualList } from "./MultilingualField";

export type MultilingualTitle = MultilingualList<"titles", "title"> | null;

export type MultilingualTitlePair = NonNullable<
  NonNullable<MultilingualTitle>["titles"]
>[number];
