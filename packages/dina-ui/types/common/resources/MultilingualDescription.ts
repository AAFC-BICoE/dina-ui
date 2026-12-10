import { MultilingualList } from "./MultilingualField";

export type MultilingualDescription = MultilingualList<
  "descriptions",
  "desc"
> | null;
