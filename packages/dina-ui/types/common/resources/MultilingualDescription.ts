import { MultilingualList } from "./MultilingualField";

export type MultilingualDescription = MultilingualList<
  "descriptions",
  "desc"
> | null;

export type MultilingualDescriptionPair = NonNullable<
  NonNullable<MultilingualDescription>["descriptions"]
>[number];
