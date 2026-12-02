import { KitsuResource } from "kitsu";
import { HasDinaMetaInfo } from "../../DinaJsonMetaInfo";
import { MultilingualDescription } from "../../common";

export interface InstitutionAttributes {
  createdOn?: string;
  createdBy?: string;
  name?: string;
  multilingualDescription?: MultilingualDescription;
  webpage?: string;
  address?: string;
  remarks?: string;
}

export type Institution = KitsuResource &
  InstitutionAttributes &
  HasDinaMetaInfo;
