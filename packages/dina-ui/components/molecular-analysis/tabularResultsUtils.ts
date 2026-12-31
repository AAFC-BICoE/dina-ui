import _ from "lodash";
import { TabularResults } from "../../types/seqdb-api/resources/molecular-analysis/MolecularAnalysisResult";
import { ControlledVocabularyItem } from "../../types/collection-api/resources/ControlledVocabularyItem";
import { WorkbookJSON } from "../workbook/types/Workbook";

/** Message key describing why a file can't be used as tabular results. */
export type TabularResultsError =
  | "tabularResults_errorUnreadable"
  | "tabularResults_errorEmpty"
  | "tabularResults_errorInvalidCharacters"
  | "tabularResults_errorColumns"
  | "tabularResults_errorDuplicateColumns"
  | "tabularResults_errorNoRows";

export type TabularResultsVocabularyItem = Pick<
  ControlledVocabularyItem,
  "key" | "vocabularyElementType"
>;

/**
 * Converts a name to a vocabulary key with the same rules as the API (VocabularyKeyHelper in
 * dina-base-api): words are split on case, digit and symbol changes, e.g. "KCB hit2" becomes
 * "kcb_hit_2". Returns an empty string when the name has no letter (a-z) or digit.
 */
export function toVocabularyKey(name: string): string {
  // An uppercase letter followed by a lowercase one starts a new word ("GCContent" = GC, Content).
  const words = name.match(/\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+|\p{Nd}+/gu) ?? [];
  return words
    .map((word) => word.toLowerCase().replace(/[^a-z0-9]/g, ""))
    .filter((word) => word)
    .join("_");
}

/**
 * Finds the key of the vocabulary item matching a header. The key of an item can end with its
 * type ("region_integer"). A header without an item keeps its own key, the API rejects it.
 */
function toColumnKey(
  header: string | null | undefined,
  vocabularyItems: TabularResultsVocabularyItem[]
): string {
  const key = toVocabularyKey(header ?? "");
  if (!key || vocabularyItems.some((item) => item.key === key)) {
    return key;
  }
  return (
    vocabularyItems.find(
      (item) =>
        item.key === `${key}_${item.vocabularyElementType?.toLowerCase()}`
    )?.key ?? key
  );
}

/**
 * Converts the workbook converter output (first sheet; first row = headers) into the
 * `tabularResults` shape stored on a MolecularAnalysisResult. Headers are converted to the keys
 * of the vocabulary items and blank cells to null, since the API validates any other value
 * against the type of its column. Returns the error message key when the file can't be used.
 */
export function toTabularResults(
  workbook: WorkbookJSON | undefined,
  vocabularyItems: TabularResultsVocabularyItem[] = []
): TabularResults | TabularResultsError {
  // The converter returns undefined when it couldn't read the file.
  if (!workbook) {
    return "tabularResults_errorUnreadable";
  }

  const rows = workbook[0]?.rows ?? [];
  if (!rows.length) {
    return "tabularResults_errorEmpty";
  }

  // Postgres jsonb can't store NUL characters, so the save would fail.
  if (rows.some((row) => row.content?.some((cell) => cell?.includes("\0")))) {
    return "tabularResults_errorInvalidCharacters";
  }

  const columnKeys = (rows[0].content ?? []).map((header) =>
    toColumnKey(header, vocabularyItems)
  );
  const usedKeys = _.compact(columnKeys);
  if (usedKeys.length < 2) {
    return "tabularResults_errorColumns";
  }
  if (_.uniq(usedKeys).length < usedKeys.length) {
    return "tabularResults_errorDuplicateColumns";
  }

  const records = rows
    .slice(1)
    .filter((row) => row.content?.some((cell) => cell?.trim()))
    .map((row) => {
      const record: TabularResults["records"][number] = {};
      columnKeys.forEach((key, index) => {
        if (key) {
          const cell = row.content[index];
          record[key] = cell?.trim() ? cell : null;
        }
      });
      return record;
    });

  return records.length ? { records } : "tabularResults_errorNoRows";
}
