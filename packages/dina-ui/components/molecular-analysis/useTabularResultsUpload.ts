import { Dispatch, SetStateAction, useState } from "react";
import {
  DoOperationsError,
  IFileWithMeta,
  SaveArgs,
  useAccount,
  useApiClient
} from "common-ui";
import { SequencingRunItem } from "./useMolecularAnalysisRun";
import { MolecularAnalysisResult } from "../../types/seqdb-api/resources/molecular-analysis/MolecularAnalysisResult";
import { MolecularAnalysisRunItem } from "../../types/seqdb-api/resources/molecular-analysis/MolecularAnalysisRunItem";
import { useWorkbookConversion } from "../workbook/utils/useWorkbookConversion";
import { SEQDB_TABULAR_RESULT_VOCABULARY_ID } from "../controlled-vocabulary/controlledVocabularyItemUtils";
import { ControlledVocabularyItem } from "../../types/collection-api/resources/ControlledVocabularyItem";
import { TabularResultsError, toTabularResults } from "./tabularResultsUtils";

export interface TabularResultsUploadError {
  messageKey:
    | TabularResultsError
    | "tabularResults_errorInvalidValue"
    | "tabularResults_errorSave";
  /** Reason given by the API, e.g. a value that doesn't match the type of its column. */
  detail?: string;
}

export interface UseTabularResultsUploadProps {
  sequencingRunItem: SequencingRunItem;
  /** Group of the workflow, used when creating a new result. */
  group?: string;
  setSequencingRunItems?: Dispatch<
    SetStateAction<SequencingRunItem[] | undefined>
  >;
}

/**
 * Handles uploading/replacing/removing the TSV of a single run item. The file is parsed by the
 * workbook converter and only the parsed table is saved on the run item's result.
 */
export function useTabularResultsUpload({
  sequencingRunItem,
  group,
  setSequencingRunItems
}: UseTabularResultsUploadProps) {
  const { apiClient, save } = useApiClient();
  const { username } = useAccount();
  const { convertWorkbookFile } = useWorkbookConversion();

  const [status, setStatus] = useState<"idle" | "busy">("idle");
  const [error, setError] = useState<TabularResultsUploadError>();
  const [fileName, setFileName] = useState<string>("");

  /** This will update the table row in memory and not trigger a full reload of the table. */
  function patchRow(result: MolecularAnalysisResult) {
    setSequencingRunItems?.((previous) =>
      previous?.map((item) =>
        item.molecularAnalysisRunItem?.id ===
        sequencingRunItem.molecularAnalysisRunItem?.id
          ? {
              ...item,
              molecularAnalysisRunItem: {
                ...item.molecularAnalysisRunItem!,
                result
              }
            }
          : item
      )
    );
  }

  async function saveTabularResults(
    tabularResults: MolecularAnalysisResult["tabularResults"]
  ) {
    const runItem = sequencingRunItem.molecularAnalysisRunItem;
    const existingResult = runItem?.result;

    // If an existing result exists, update it with the new tabular results.
    if (existingResult?.id) {
      await save<MolecularAnalysisResult>(
        [
          {
            type: "molecular-analysis-result",
            resource: {
              id: existingResult.id,
              type: "molecular-analysis-result",
              tabularResults
            }
          } as SaveArgs<MolecularAnalysisResult>
        ],
        { apiBaseUrl: "/seqdb-api" }
      );
      patchRow({ ...existingResult, tabularResults });
      return;
    }

    // If no existing result exists, create a new one and link it to the run item.
    const [savedResult] = await save<MolecularAnalysisResult>(
      [
        {
          type: "molecular-analysis-result",
          resource: {
            type: "molecular-analysis-result",
            group,
            createdBy: username,
            tabularResults
          }
        } as SaveArgs<MolecularAnalysisResult>
      ],
      { apiBaseUrl: "/seqdb-api" }
    );

    // Link the newly created result to the run item.
    await save<MolecularAnalysisRunItem>(
      [
        {
          type: "molecular-analysis-run-item",
          resource: {
            ...runItem,
            relationships: {
              result: {
                data: { id: savedResult.id, type: "molecular-analysis-result" }
              }
            }
          }
        } as any
      ],
      { apiBaseUrl: "/seqdb-api" }
    );
    patchRow({
      id: savedResult.id,
      type: "molecular-analysis-result",
      attachments: [],
      tabularResults
    } as MolecularAnalysisResult);
  }

  /** Items defining the columns that can be used in the tabular results. */
  async function fetchVocabularyItems() {
    const { data } = await apiClient.get<ControlledVocabularyItem[]>(
      "seqdb-api/controlled-vocabulary-item",
      {
        filter: {
          "controlledVocabulary.uuid": {
            EQ: SEQDB_TABULAR_RESULT_VOCABULARY_ID
          }
        },
        page: { limit: 1000 }
      }
    );
    return data;
  }

  /** Upload (or replace) with a file. Sets `error` when it can't be parsed or saved. */
  async function submit(file: File) {
    setFileName(file.name);
    setError(undefined);
    setStatus("busy");
    // convertWorkbookFile doesn't throw, it resolves undefined on failure.
    const workbook = await convertWorkbookFile([{ file } as IFileWithMeta]);
    try {
      const tabularResults = toTabularResults(
        workbook,
        workbook && (await fetchVocabularyItems())
      );
      if (typeof tabularResults === "string") {
        setError({ messageKey: tabularResults });
      } else {
        await saveTabularResults(tabularResults);
      }
    } catch (saveError) {
      console.error(saveError);
      // The API rejects values that look like HTML (e.g. "<tab>") with this message.
      if (String(saveError).includes("Unaccepted value")) {
        setError({ messageKey: "tabularResults_errorInvalidValue" });
      } else {
        setError({
          messageKey: "tabularResults_errorSave",
          detail:
            saveError instanceof DoOperationsError
              ? saveError.message
              : undefined
        });
      }
    }
    setStatus("idle");
  }

  async function remove(): Promise<boolean> {
    try {
      await saveTabularResults(null);
      setError(undefined);
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  return {
    status,
    error,
    fileName,
    submit,
    remove
  };
}
