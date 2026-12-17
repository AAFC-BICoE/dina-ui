import { ChangeEvent, Dispatch, SetStateAction, useMemo } from "react";
import {
  DeleteArgs,
  FieldHeader,
  SaveArgs,
  Tooltip,
  useAccount,
  useApiClient,
  useStringComparator
} from "common-ui";
import { DinaMessage, useDinaIntl } from "../../intl/dina-ui-intl";
import {
  AttachmentSelectCheckBox,
  SelectableAttachment
} from "./AttachmentSelection";
import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { MolecularAnalysisRunItem } from "packages/dina-ui/types/seqdb-api/resources/molecular-analysis/MolecularAnalysisRunItem";
import { ResourceIdentifierObject } from "jsonapi-typescript";
import { AddAttachmentsButton } from "../object-store";
import { MolecularAnalysisResult } from "packages/dina-ui/types/seqdb-api/resources/molecular-analysis/MolecularAnalysisResult";
import { Metadata } from "packages/dina-ui/types/objectstore-api";
import React from "react";
import { SequencingRunItem } from "./useMolecularAnalysisRun";
import { QualityControlWithAttachment } from "../seqdb/molecular-analysis-workflow/useGenericMolecularAnalysisRun";
import { VocabularyOption } from "../collection/VocabularySelectField";
import { TabularResultsCell } from "./TabularResultsCell";
import { FaExclamationTriangle, FaTrashAlt, FaUnlink } from "react-icons/fa";
import _ from "lodash";

interface UseMolecularAnalysisRunColumnsProps {
  type: string;
  setMolecularAnalysisRunItemNames?: Dispatch<
    SetStateAction<Record<string, string>>
  >;
  readOnly?: boolean;
  setReloadGenericMolecularAnalysisRun?: Dispatch<SetStateAction<number>>;
  qualityControls?: QualityControlWithAttachment[];
  updateExistingQualityControls?: (
    updatedQualityControlsCopy?: QualityControlWithAttachment[]
  ) => Promise<void>;
  qualityControlTypes?: VocabularyOption[];
  setSequencingRunItems?: Dispatch<
    SetStateAction<SequencingRunItem[] | undefined>
  >;
  /** Group of the workflow, used when creating results from tabular files. */
  group?: string;
  deps?: any[]; // Dependency array for useMemo, to allow for dynamic dependencies based on input
}

export function useMolecularAnalysisRunColumns({
  type,
  setMolecularAnalysisRunItemNames,
  readOnly,
  setReloadGenericMolecularAnalysisRun,
  qualityControls,
  updateExistingQualityControls,
  qualityControlTypes,
  setSequencingRunItems,
  group,
  deps = []
}: UseMolecularAnalysisRunColumnsProps) {
  const { compareByStringAndNumber } = useStringComparator();
  const { formatMessage } = useDinaIntl();
  const { save } = useApiClient();
  const { groupNames, username } = useAccount();

  function handleNameChange(materialSampleId: string, newName: string) {
    setSequencingRunItems?.((prev) => {
      if (!prev) return prev;

      const updatedItems = prev.map((item) => {
        if (item.materialSampleId === materialSampleId) {
          if (item.molecularAnalysisRunItem) {
            item.molecularAnalysisRunItem.name = newName;
          }

          const updatedRunItem: SequencingRunItem = {
            ...item,
            molecularAnalysisRunItem: item.molecularAnalysisRunItem
          };
          return updatedRunItem;
        }
        return item;
      });

      return updatedItems;
    });

    setMolecularAnalysisRunItemNames?.((prev) => ({
      ...prev,
      [materialSampleId]: newName
    }));
  }

  // Table columns to display for the sequencing run.
  const SEQ_REACTION_COLUMNS: ColumnDef<SequencingRunItem>[] = [
    {
      id: "materialSampleName",
      cell: ({ row: { original } }) => {
        const materialSampleName =
          original?.materialSampleSummary?.materialSampleName;
        return (
          <>
            <Link
              href={`/collection/material-sample/view?id=${original.materialSampleId}`}
            >
              {materialSampleName || original.materialSampleId}
            </Link>
            {" ("}
            {original?.seqReaction?.seqPrimer?.name}
            {")"}
          </>
        );
      },
      header: () => <FieldHeader name="materialSampleName" />,
      accessorKey: "materialSampleSummary.materialSampleName",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.materialSampleSummary?.materialSampleName,
          b?.original?.materialSampleSummary?.materialSampleName
        ),
      enableSorting: true
    },
    {
      id: "molecularAnalysisRunItem.name",
      cell: ({ row: { original } }) => {
        return readOnly ? (
          <>{original.molecularAnalysisRunItem?.name}</>
        ) : (
          <input
            type="text"
            className="w-100 form-control"
            defaultValue={original.molecularAnalysisRunItem?.name}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              setMolecularAnalysisRunItemNames?.(
                handleMolecularAnalysisRunItemNames(original, event)
              );
            }}
          />
        );
      },
      header: () => <FieldHeader name="molecularAnalysisRunItemName" />,
      accessorKey: "molecularAnalysisRunItem.name",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.materialSampleSummary?.materialSampleName,
          b?.original?.materialSampleSummary?.materialSampleName
        ),
      enableSorting: true
    },
    {
      id: "wellCoordinates",
      cell: ({ row }) => {
        return (
          <>
            {!row.original?.storageUnitUsage ||
            row.original?.storageUnitUsage?.wellRow === null ||
            row.original?.storageUnitUsage?.wellColumn === null
              ? ""
              : `${row.original.storageUnitUsage?.wellRow}${row.original.storageUnitUsage?.wellColumn}`}
          </>
        );
      },
      header: () => <FieldHeader name={"wellCoordinates"} />,
      accessorKey: "wellCoordinates",
      sortingFn: (a: any, b: any): number => {
        const aString =
          !a.original?.storageUnitUsage ||
          a.original?.storageUnitUsage?.wellRow === null ||
          a.original?.storageUnitUsage?.wellColumn === null
            ? ""
            : `${a.original.storageUnitUsage?.wellRow}${a.original.storageUnitUsage?.wellColumn}`;
        const bString =
          !b.original?.storageUnitUsage ||
          b.original?.storageUnitUsage?.wellRow === null ||
          b.original?.storageUnitUsage?.wellColumn === null
            ? ""
            : `${b.original.storageUnitUsage?.wellRow}${b.original.storageUnitUsage?.wellColumn}`;
        return compareByStringAndNumber(aString, bString);
      }
    },
    {
      id: "tubeNumber",
      cell: ({ row: { original } }) =>
        original?.storageUnitUsage?.cellNumber === undefined ? (
          <></>
        ) : (
          <>{original.storageUnitUsage?.cellNumber}</>
        ),
      header: () => <FieldHeader name={"tubeNumber"} />,
      accessorKey: "tubeNumber",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.storageUnitUsage?.cellNumber?.toString(),
          b?.original?.storageUnitUsage?.cellNumber?.toString()
        )
    }
  ];

  const GENERIC_MOLECULAR_ANALYSIS_COLUMNS: ColumnDef<SequencingRunItem>[] = [
    {
      id: "materialSampleName",
      cell: ({ row: { original } }) => {
        const materialSampleName =
          original?.materialSampleSummary?.materialSampleName;
        return (
          <>
            <Link
              href={`/collection/material-sample/view?id=${original.materialSampleId}`}
            >
              {materialSampleName || original.materialSampleId}
            </Link>
          </>
        );
      },
      header: () => <FieldHeader name="materialSampleName" />,
      accessorKey: "materialSampleSummary.materialSampleName",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.materialSampleSummary?.materialSampleName,
          b?.original?.materialSampleSummary?.materialSampleName
        ),
      enableSorting: true
    },
    {
      id: "molecularAnalysisRunItem.name",
      cell: ({ row: { original } }) => {
        return readOnly ? (
          <>{original.molecularAnalysisRunItem?.name}</>
        ) : (
          <input
            type="text"
            className="w-100 form-control"
            value={original.molecularAnalysisRunItem?.name}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              if (original.materialSampleId) {
                handleNameChange(
                  original.materialSampleId,
                  (event.target as HTMLTextAreaElement | HTMLInputElement).value
                );
              }
            }}
          />
        );
      },
      header: () => <DinaMessage id="molecularAnalysisRunItemName" />,
      accessorKey: "molecularAnalysisRunItem.name",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.materialSampleSummary?.materialSampleName,
          b?.original?.materialSampleSummary?.materialSampleName
        ),
      enableSorting: true
    },
    {
      id: "wellCoordinates",
      cell: ({ row }) => {
        return (
          <>
            {!row.original?.storageUnitUsage ||
            row.original?.storageUnitUsage?.wellRow === null ||
            row.original?.storageUnitUsage?.wellColumn === null
              ? ""
              : `${row.original.storageUnitUsage?.wellRow}${row.original.storageUnitUsage?.wellColumn}`}
          </>
        );
      },
      header: () => <FieldHeader name={"wellCoordinates"} />,
      accessorKey: "wellCoordinates",
      sortingFn: (a: any, b: any): number => {
        const aString =
          !a.original?.storageUnitUsage ||
          a.original?.storageUnitUsage?.wellRow === null ||
          a.original?.storageUnitUsage?.wellColumn === null
            ? ""
            : `${a.original.storageUnitUsage?.wellRow}${a.original.storageUnitUsage?.wellColumn}`;
        const bString =
          !b.original?.storageUnitUsage ||
          b.original?.storageUnitUsage?.wellRow === null ||
          b.original?.storageUnitUsage?.wellColumn === null
            ? ""
            : `${b.original.storageUnitUsage?.wellRow}${b.original.storageUnitUsage?.wellColumn}`;
        return compareByStringAndNumber(aString, bString);
      }
    },
    {
      id: "tubeNumber",
      cell: ({ row: { original } }) =>
        original?.storageUnitUsage?.cellNumber === undefined ? (
          <></>
        ) : (
          <>{original.storageUnitUsage?.cellNumber}</>
        ),
      header: () => <FieldHeader name={"tubeNumber"} />,
      accessorKey: "tubeNumber",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.storageUnitUsage?.cellNumber?.toString(),
          b?.original?.storageUnitUsage?.cellNumber?.toString()
        )
    }
  ];

  const GENERIC_MOLECULAR_ANALYSIS_RESULTS_COLUMNS: ColumnDef<SequencingRunItem>[] =
    [
      {
        id: "materialSampleName",
        cell: ({ row: { original } }) => {
          const materialSampleName =
            original?.materialSampleSummary?.materialSampleName;
          return (
            <>
              <Link
                href={`/collection/material-sample/view?id=${original.materialSampleId}`}
              >
                {materialSampleName || original.materialSampleId}
              </Link>
            </>
          );
        },
        header: () => <FieldHeader name="materialSampleName" />,
        accessorKey: "materialSampleSummary.materialSampleName",
        sortingFn: (a: any, b: any): number =>
          compareByStringAndNumber(
            a?.original?.materialSampleSummary?.materialSampleName,
            b?.original?.materialSampleSummary?.materialSampleName
          ),
        enableSorting: true
      },
      {
        id: "molecularAnalysisRunItem.name",
        cell: ({ row: { original } }) => {
          return readOnly ? (
            <>{original.molecularAnalysisRunItem?.name}</>
          ) : (
            <input
              type="text"
              className="w-100 form-control"
              defaultValue={original.molecularAnalysisRunItem?.name}
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                setMolecularAnalysisRunItemNames?.(
                  (molecularAnalysisRunItemNames) => {
                    const molecularAnalysisRunItemNamesMap =
                      molecularAnalysisRunItemNames;
                    if (
                      original?.materialSampleSummary?.id &&
                      (event.target as HTMLTextAreaElement | HTMLInputElement)
                        .value
                    ) {
                      molecularAnalysisRunItemNamesMap[
                        original?.materialSampleSummary?.id
                      ] = (
                        event.target as HTMLTextAreaElement | HTMLInputElement
                      ).value;
                    }
                    return molecularAnalysisRunItemNamesMap;
                  }
                );
              }}
            />
          );
        },
        header: () => <DinaMessage id="molecularAnalysisRunItemName" />,
        accessorKey: "molecularAnalysisRunItem.name",
        sortingFn: (a: any, b: any): number =>
          compareByStringAndNumber(
            a?.original?.materialSampleSummary?.materialSampleName,
            b?.original?.materialSampleSummary?.materialSampleName
          ),
        enableSorting: true
      },
      {
        id: "resultAttachment",
        cell: ({ row: { original } }) => {
          const attachments =
            original.molecularAnalysisRunItem?.result?.attachments ?? [];
          const attachmentElements = attachments.map((attachment, index) => {
            if (!attachment || (attachment as any).issue) {
              const isDeleted = (attachment as any).issue === "deleted";
              const isLoadingIssue =
                (attachment as any).issue === "loadingIssue";

              return (
                <React.Fragment key={`missing-${index}`}>
                  <Tooltip
                    visibleElement={
                      <span className="text-danger">
                        {isDeleted ? (
                          <FaTrashAlt className="me-1" />
                        ) : (
                          <FaExclamationTriangle className="me-1" />
                        )}
                        <DinaMessage
                          id={
                            isLoadingIssue
                              ? "loadingIssueAttachmentText"
                              : "deletedAttachmentText"
                          }
                        />
                      </span>
                    }
                    id={
                      isDeleted
                        ? "deletedAttachmentTooltipText"
                        : "loadingIssueTooltipText"
                    }
                  />
                  {index < attachments.length - 1 && ", "}
                </React.Fragment>
              );
            }

            return (
              <SelectableAttachment
                key={attachment.id}
                id={attachment.id as string}
                label={formatMessage("selectAttachment", {
                  filename: attachment.originalFilename
                })}
                comma={index < attachments.length - 1}
              >
                <Link href={`/object-store/object/view?id=${attachment.id}`}>
                  {attachment.originalFilename}
                </Link>
              </SelectableAttachment>
            );
          });

          return <>{attachmentElements}</>;
        },
        header: ({ table }) => (
          <div className="d-flex align-items-center gap-2">
            <AttachmentSelectCheckBox
              label={formatMessage("selectAllAttachments")}
              ids={(table.options.data as SequencingRunItem[]).flatMap((item) =>
                (item.molecularAnalysisRunItem?.result?.attachments ?? [])
                  .filter((a) => a?.id && !(a as any).issue)
                  .map((a) => a.id as string)
              )}
            />
            <FieldHeader name={"attachments"} />
          </div>
        ),
        accessorKey: "resultAttachment",
        sortingFn: (a: any, b: any): number =>
          compareByStringAndNumber(
            a?.original?.storageUnitUsage?.cellNumber?.toString(),
            b?.original?.storageUnitUsage?.cellNumber?.toString()
          )
      },
      {
        id: "tabularResults",
        enableSorting: false,
        size: 300,
        cell: ({ row: { original } }) => (
          <TabularResultsCell
            sequencingRunItem={original}
            group={group}
            setSequencingRunItems={setSequencingRunItems}
          />
        ),
        header: () => <DinaMessage id="tabularResults_column" />,
        accessorKey: "tabularResults"
      },
      {
        id: "action",
        enableSorting: false,
        size: 300,
        cell: ({ row: { original } }) => {
          return (
            <div className="settings-button-container">
              <AddAttachmentsButton
                key={0}
                removeMargin={true}
                style={{
                  paddingLeft: "15px",
                  paddingRight: "15px",
                  width: "6rem"
                }}
                buttonTextElement={<DinaMessage id="addButtonText" />}
                value={
                  (original.molecularAnalysisRunItem?.result
                    ?.attachments as ResourceIdentifierObject[]) ?? []
                }
                readOnly={readOnly ?? true}
                onChange={async (newMetadatas) => {
                  if (original.molecularAnalysisRunItem) {
                    const existingResultId =
                      original.molecularAnalysisRunItem.result?.id;
                    // Keep the existing result (it may hold tabularResults) instead of replacing it.
                    if (existingResultId) {
                      await save?.<MolecularAnalysisResult>(
                        [
                          {
                            type: "molecular-analysis-result",
                            resource: {
                              id: existingResultId,
                              type: "molecular-analysis-result",
                              relationships: {
                                attachments: {
                                  data: _.map(newMetadatas, (item) =>
                                    _.pick(item, "id", "type")
                                  ) as Metadata[]
                                }
                              }
                            }
                          } as any
                        ],
                        { apiBaseUrl: "/seqdb-api" }
                      );
                      setReloadGenericMolecularAnalysisRun?.(Date.now());
                      return;
                    }

                    const molecularAnalysisRunResultSaveArgs: SaveArgs<MolecularAnalysisResult>[] =
                      [
                        {
                          type: "molecular-analysis-result",
                          resource: {
                            type: "molecular-analysis-result",
                            group: groupNames?.[0],
                            createdBy: username,
                            relationships: {
                              attachments: {
                                data: _.map(newMetadatas, (item) =>
                                  _.pick(item, "id", "type")
                                ) as Metadata[]
                              }
                            }
                          }
                        } as any
                      ];

                    const savedMolecularAnalysisResult =
                      await save?.<MolecularAnalysisResult>(
                        molecularAnalysisRunResultSaveArgs,
                        {
                          apiBaseUrl: "/seqdb-api"
                        }
                      );
                    const molecularAnalysisRunItemSaveArgs: SaveArgs<MolecularAnalysisRunItem>[] =
                      [
                        {
                          type: "molecular-analysis-run-item",
                          resource: {
                            ...original.molecularAnalysisRunItem,
                            relationships: {
                              result: {
                                data: {
                                  id: savedMolecularAnalysisResult?.[0].id,
                                  type: "molecular-analysis-result"
                                }
                              }
                            }
                          }
                        } as any
                      ];
                    await save?.<MolecularAnalysisRunItem>(
                      molecularAnalysisRunItemSaveArgs,
                      {
                        apiBaseUrl: "/seqdb-api"
                      }
                    );
                    setReloadGenericMolecularAnalysisRun?.(Date.now());
                  }
                }}
                onDetachMetadataIds={async (metadataIds: string[]) => {
                  if (
                    original.molecularAnalysisRunItem &&
                    original.molecularAnalysisRunItem.result &&
                    original.molecularAnalysisRunItem.result.id
                  ) {
                    const resultId =
                      original.molecularAnalysisRunItem.result.id;
                    const resultType =
                      original.molecularAnalysisRunItem.result.type;

                    // Get current attachments
                    const currentAttachments =
                      (original.molecularAnalysisRunItem.result
                        .attachments as ResourceIdentifierObject[]) ?? [];

                    // Filter out the attachments that correspond to the IDs to be detached
                    const remainingAttachments = currentAttachments.filter(
                      (attachment) => !metadataIds.includes(attachment.id)
                    );

                    // If no attachments remain (and no tabular results), delete the result entirely
                    if (
                      remainingAttachments.length === 0 &&
                      !original.molecularAnalysisRunItem.result.tabularResults
                    ) {
                      // 1. Unlink the Result from the Run Item
                      const molecularAnalysisRunItemSaveArgs: SaveArgs<MolecularAnalysisRunItem>[] =
                        [
                          {
                            resource: {
                              id: original.molecularAnalysisRunItem.id,
                              type: original.molecularAnalysisRunItem.type,
                              relationships: {
                                result: {
                                  data: null
                                }
                              }
                            },
                            type: "molecular-analysis-run-item"
                          } as any
                        ];
                      await save?.<MolecularAnalysisRunItem>(
                        molecularAnalysisRunItemSaveArgs,
                        {
                          apiBaseUrl: "/seqdb-api"
                        }
                      );

                      // 2. Delete the Result resource
                      const molecularAnalysisRunResultDeleteArgs: DeleteArgs[] =
                        [
                          {
                            delete: {
                              id: resultId,
                              type: resultType
                            }
                          }
                        ];
                      await save?.(molecularAnalysisRunResultDeleteArgs, {
                        apiBaseUrl: "/seqdb-api"
                      });
                    } else {
                      // Otherwise, just update the relationship with the remaining attachments
                      const molecularAnalysisRunResultSaveArgs: SaveArgs<MolecularAnalysisResult>[] =
                        [
                          {
                            type: "molecular-analysis-result",
                            resource: {
                              id: resultId,
                              type: "molecular-analysis-result",
                              relationships: {
                                attachments: {
                                  data: _.map(remainingAttachments, (item) =>
                                    _.pick(item, "id", "type")
                                  ) as Metadata[]
                                }
                              }
                            }
                          } as any
                        ];

                      await save?.<MolecularAnalysisResult>(
                        molecularAnalysisRunResultSaveArgs,
                        {
                          apiBaseUrl: "/seqdb-api"
                        }
                      );
                    }

                    setReloadGenericMolecularAnalysisRun?.(Date.now());
                  }
                }}
              />
              <button
                className={`btn btn-danger delete-button`}
                style={{
                  paddingLeft: "15px",
                  paddingRight: "15px",
                  width: "9rem"
                }}
                type="button"
                key={1}
                onClick={async () => {
                  if (
                    original.molecularAnalysisRunItem &&
                    original.molecularAnalysisRunItem.result
                  ) {
                    try {
                      // Keep the result when it holds tabular results: only clear its attachments.
                      if (
                        original.molecularAnalysisRunItem.result.tabularResults
                      ) {
                        await save?.<MolecularAnalysisResult>(
                          [
                            {
                              type: "molecular-analysis-result",
                              resource: {
                                id: original.molecularAnalysisRunItem.result.id,
                                type: "molecular-analysis-result",
                                relationships: { attachments: { data: [] } }
                              }
                            } as any
                          ],
                          { apiBaseUrl: "/seqdb-api" }
                        );
                        setReloadGenericMolecularAnalysisRun?.(Date.now());
                        return;
                      }
                      const molecularAnalysisRunItemSaveArgs = [
                        {
                          resource: {
                            id: original.molecularAnalysisRunItem.id,
                            type: original.molecularAnalysisRunItem.type,
                            relationships: {
                              result: {
                                data: null
                              }
                            }
                          },
                          type: original.molecularAnalysisRunItem.type
                        }
                      ];
                      await save?.<MolecularAnalysisRunItem>(
                        molecularAnalysisRunItemSaveArgs,
                        {
                          apiBaseUrl: "/seqdb-api"
                        }
                      );
                      if (original.molecularAnalysisRunItem.result.id) {
                        const molecularAnalysisRunResultDeleteArgs: DeleteArgs[] =
                          [
                            {
                              delete: {
                                id: original.molecularAnalysisRunItem.result.id,
                                type: original.molecularAnalysisRunItem.result
                                  .type
                              }
                            }
                          ];
                        await save?.(molecularAnalysisRunResultDeleteArgs, {
                          apiBaseUrl: "/seqdb-api"
                        });
                      }
                      setReloadGenericMolecularAnalysisRun?.(Date.now());
                    } catch (error) {
                      console.error(error);
                    }
                  }
                }}
              >
                <FaUnlink className="me-2" />
                <DinaMessage id="removeAllButtonText" />
              </button>
            </div>
          );
        },
        header: () => <FieldHeader name={"action"} />,
        accessorKey: "action",
        sortingFn: (a: any, b: any): number =>
          compareByStringAndNumber(
            a?.original?.storageUnitUsage?.cellNumber?.toString(),
            b?.original?.storageUnitUsage?.cellNumber?.toString()
          )
      }
    ];

  const QUALITY_CONTROL_COLUMNS: ColumnDef<QualityControlWithAttachment>[] = [
    {
      id: "name",
      cell: ({ row: { original } }) => {
        return <>{original?.name}</>;
      },
      header: () => <FieldHeader name="name" />,
      accessorKey: "name",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(a?.original?.name, b?.original?.name),
      enableSorting: true
    },
    {
      id: "qcType",
      cell: ({ row: { original } }) => {
        const qcType = qualityControlTypes?.find(
          (qcT) => qcT.value === original.qcType
        );
        return <>{qcType?.label}</>;
      },
      header: () => <FieldHeader name="qualityControlType" />,
      accessorKey: "qcType",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(a?.original?.qcType, b?.original?.qcType),
      enableSorting: true
    },
    {
      id: "resultAttachment",
      cell: ({ row: { original } }) => {
        const attachments = original.attachments ?? [];
        const attachmentElements = attachments?.map((attachment, index) => {
          if (!attachment || (attachment as any).issue) {
            const isDeleted = (attachment as any).issue === "deleted";
            const isLoadingIssue = (attachment as any).issue === "loadingIssue";

            return (
              <React.Fragment key={`missing-${index}`}>
                <Tooltip
                  visibleElement={
                    <span className="text-danger">
                      {isDeleted ? (
                        <FaTrashAlt className="me-1" />
                      ) : (
                        <FaExclamationTriangle className="me-1" />
                      )}
                      <DinaMessage
                        id={
                          isLoadingIssue
                            ? "loadingIssueAttachmentText"
                            : "deletedAttachmentText"
                        }
                      />
                    </span>
                  }
                  id={
                    isDeleted
                      ? "deletedAttachmentTooltipText"
                      : "loadingIssueTooltipText"
                  }
                />
                {index < attachments.length - 1 && ", "}
              </React.Fragment>
            );
          }

          return (
            <SelectableAttachment
              key={attachment.id}
              id={attachment.id as string}
              label={formatMessage("selectAttachment", {
                filename: (attachment as any)?.originalFilename
              })}
              comma={index < attachments.length - 1}
            >
              <Link href={`/object-store/object/view?id=${attachment.id}`}>
                {(attachment as any)?.originalFilename}
              </Link>
            </SelectableAttachment>
          );
        });

        return <>{attachmentElements}</>;
      },
      header: ({ table }) => (
        <div className="d-flex align-items-center gap-2">
          <AttachmentSelectCheckBox
            label={formatMessage("selectAllAttachments")}
            ids={(table.options.data as QualityControlWithAttachment[]).flatMap(
              (qc) =>
                (qc.attachments ?? [])
                  .filter((a) => a?.id && !(a as any).issue)
                  .map((a) => a.id as string)
            )}
          />
          <FieldHeader name={"attachments"} />
        </div>
      ),
      accessorKey: "resultAttachment",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.storageUnitUsage?.cellNumber?.toString(),
          b?.original?.storageUnitUsage?.cellNumber?.toString()
        )
    },
    {
      id: "action",
      enableSorting: false,
      size: 300,
      cell: ({ row: { original, index } }) => {
        return (
          <div className="settings-button-container">
            <AddAttachmentsButton
              key={0}
              removeMargin={true}
              style={{
                paddingLeft: "15px",
                paddingRight: "15px",
                width: "6rem"
              }}
              readOnly={readOnly ?? true}
              buttonTextElement={<DinaMessage id="addButtonText" />}
              value={original.attachments ?? []}
              onChange={async (newMetadatas) => {
                const updatedQualityControlsCopy = [
                  ...(qualityControls ?? [])
                ] as QualityControlWithAttachment[];
                const updatedQc = {
                  ...updatedQualityControlsCopy[index],
                  attachments: _.map(newMetadatas, (item) =>
                    _.pick(item, "id", "type")
                  ) as ResourceIdentifierObject[]
                };
                updatedQualityControlsCopy[index] = updatedQc;

                await updateExistingQualityControls?.(
                  updatedQualityControlsCopy
                );
                setReloadGenericMolecularAnalysisRun?.(Date.now());
              }}
              onDetachMetadataIds={async (metadataIds: string[]) => {
                const updatedQualityControlsCopy = [
                  ...(qualityControls ?? [])
                ] as QualityControlWithAttachment[];

                const currentAttachments =
                  updatedQualityControlsCopy[index].attachments ?? [];

                const remainingAttachments = currentAttachments.filter(
                  (attachment) => !metadataIds.includes(attachment.id)
                );

                const updatedQc = {
                  ...updatedQualityControlsCopy[index],
                  attachments: _.map(remainingAttachments, (item) =>
                    _.pick(item, "id", "type")
                  ) as ResourceIdentifierObject[]
                };
                updatedQualityControlsCopy[index] = updatedQc;

                await updateExistingQualityControls?.(
                  updatedQualityControlsCopy
                );
                setReloadGenericMolecularAnalysisRun?.(Date.now());
              }}
            />
            <button
              className="btn btn-danger delete-button"
              style={{
                paddingLeft: "15px",
                paddingRight: "15px",
                width: "9rem"
              }}
              type="button"
              key={1}
              onClick={async () => {
                const updatedQualityControlsCopy = [
                  ...(qualityControls ?? [])
                ] as QualityControlWithAttachment[];
                updatedQualityControlsCopy[index] = {
                  ...updatedQualityControlsCopy[index],
                  attachments: []
                };

                await updateExistingQualityControls?.(
                  updatedQualityControlsCopy
                );
                setReloadGenericMolecularAnalysisRun?.(Date.now());
              }}
            >
              <FaUnlink className="me-2" />
              <DinaMessage id="removeAllButtonText" />
            </button>
          </div>
        );
      },
      header: () => <FieldHeader name={"action"} />,
      accessorKey: "action",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.storageUnitUsage?.cellNumber?.toString(),
          b?.original?.storageUnitUsage?.cellNumber?.toString()
        )
    }
  ];

  const METAGENOMICS_BATCH_ITEM_COLUMNS: ColumnDef<SequencingRunItem>[] = [
    {
      id: "materialSampleName",
      cell: ({ row: { original } }) => {
        const materialSampleName =
          original?.materialSampleSummary?.materialSampleName;
        return (
          <>
            <Link
              href={`/collection/material-sample/view?id=${original.materialSampleId}`}
            >
              {materialSampleName || original.materialSampleId}
            </Link>
          </>
        );
      },
      header: () => <FieldHeader name="materialSampleName" />,
      accessorKey: "materialSampleSummary.materialSampleName",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.materialSampleSummary?.materialSampleName,
          b?.original?.materialSampleSummary?.materialSampleName
        ),
      enableSorting: true
    },
    {
      id: "molecularAnalysisRunItem.name",
      cell: ({ row: { original } }) => {
        return readOnly ? (
          <>{original.molecularAnalysisRunItem?.name}</>
        ) : (
          <input
            type="text"
            className="w-100 form-control"
            defaultValue={original.molecularAnalysisRunItem?.name}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              setMolecularAnalysisRunItemNames?.(
                handleMolecularAnalysisRunItemNames(original, event)
              );
            }}
          />
        );
      },
      header: () => <DinaMessage id="molecularAnalysisRunItemName" />,
      accessorKey: "molecularAnalysisRunItem.name",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.materialSampleSummary?.materialSampleName,
          b?.original?.materialSampleSummary?.materialSampleName
        ),
      enableSorting: true
    },
    {
      id: "wellCoordinates",
      cell: ({ row }) => {
        return (
          <>
            {!row.original?.storageUnitUsage ||
            row.original?.storageUnitUsage?.wellRow === null ||
            row.original?.storageUnitUsage?.wellColumn === null
              ? ""
              : `${row.original.storageUnitUsage?.wellRow}${row.original.storageUnitUsage?.wellColumn}`}
          </>
        );
      },
      header: () => <FieldHeader name={"wellCoordinates"} />,
      accessorKey: "wellCoordinates",
      sortingFn: (a: any, b: any): number => {
        const aString =
          !a.original?.storageUnitUsage ||
          a.original?.storageUnitUsage?.wellRow === null ||
          a.original?.storageUnitUsage?.wellColumn === null
            ? ""
            : `${a.original.storageUnitUsage?.wellRow}${a.original.storageUnitUsage?.wellColumn}`;
        const bString =
          !b.original?.storageUnitUsage ||
          b.original?.storageUnitUsage?.wellRow === null ||
          b.original?.storageUnitUsage?.wellColumn === null
            ? ""
            : `${b.original.storageUnitUsage?.wellRow}${b.original.storageUnitUsage?.wellColumn}`;
        return compareByStringAndNumber(aString, bString);
      }
    },
    {
      id: "tubeNumber",
      cell: ({ row: { original } }) =>
        original?.storageUnitUsage?.cellNumber === undefined ? (
          <></>
        ) : (
          <>{original.storageUnitUsage?.cellNumber}</>
        ),
      header: () => <FieldHeader name={"tubeNumber"} />,
      accessorKey: "tubeNumber",
      sortingFn: (a: any, b: any): number =>
        compareByStringAndNumber(
          a?.original?.storageUnitUsage?.cellNumber?.toString(),
          b?.original?.storageUnitUsage?.cellNumber?.toString()
        )
    }
  ];
  const MOLECULAR_ANALYSIS_RUN_COLUMNS_MAP = {
    "seq-reaction": SEQ_REACTION_COLUMNS,
    "generic-molecular-analysis-item": GENERIC_MOLECULAR_ANALYSIS_COLUMNS,
    "metagenomics-batch-item": METAGENOMICS_BATCH_ITEM_COLUMNS,
    "generic-molecular-analysis-results":
      GENERIC_MOLECULAR_ANALYSIS_RESULTS_COLUMNS,
    "quality-control": QUALITY_CONTROL_COLUMNS
  };

  return useMemo(() => MOLECULAR_ANALYSIS_RUN_COLUMNS_MAP[type], deps);

  function handleMolecularAnalysisRunItemNames(
    original: SequencingRunItem,
    event: ChangeEvent<HTMLInputElement>
  ): SetStateAction<Record<string, string>> {
    return (molecularAnalysisRunItemNames) => {
      const molecularAnalysisRunItemNamesMap = molecularAnalysisRunItemNames;
      if (original?.materialSampleSummary?.id) {
        molecularAnalysisRunItemNamesMap[original?.materialSampleSummary?.id] =
          (event.target as HTMLTextAreaElement | HTMLInputElement).value;
      }
      return molecularAnalysisRunItemNamesMap;
    };
  }
}
