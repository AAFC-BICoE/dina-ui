import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";
import { waitFor } from "@testing-library/react";
import { DoOperationsError, mountWithAppContext } from "common-ui";
import { TabularResultsCell } from "../TabularResultsCell";
import { SequencingRunItem } from "../useMolecularAnalysisRun";
import { SEQDB_TABULAR_RESULT_VOCABULARY_ID } from "../../controlled-vocabulary/controlledVocabularyItemUtils";

const TSV = new File(["a\tb\n1\t2\n3\t4"], "results.tsv", {
  type: "text/tab-separated-values"
});
const CONVERTED = {
  0: {
    rows: [
      { rowNumber: 0, content: ["a", "b"] },
      { rowNumber: 1, content: ["1", "2"] },
      { rowNumber: 2, content: ["3", "4"] }
    ]
  }
};

const mockSave = jest.fn((ops) =>
  ops.map((op) => ({ ...op.resource, id: op?.resource?.id ?? "new-result" }))
);
const mockPost = jest.fn();
const mockGet = jest.fn<any, any>(async () => ({ data: [] }));

function mount(item: SequencingRunItem) {
  const setItems = jest.fn();
  const wrapper = mountWithAppContext(
    <TabularResultsCell
      sequencingRunItem={item}
      group="workflow-group"
      setSequencingRunItems={setItems}
    />,
    {
      apiContext: {
        save: mockSave,
        apiClient: { get: mockGet, axios: { post: mockPost } }
      } as any
    }
  );
  return { wrapper, setItems };
}

const runItem = (result?: any): SequencingRunItem => ({
  molecularAnalysisRunItemId: "ri-1",
  molecularAnalysisRunItem: {
    id: "ri-1",
    type: "molecular-analysis-run-item",
    usageType: "generic-molecular-analysis-item",
    name: "item-1.raw",
    result
  }
});

async function pickFile(wrapper: ReturnType<typeof mount>["wrapper"]) {
  const input = wrapper.container.querySelector(
    "input[type=file]"
  ) as HTMLInputElement;
  await userEvent.upload(input, TSV);
}

describe("TabularResultsCell", () => {
  beforeEach(jest.clearAllMocks);

  it("creates and links a result when the run item has none", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    const { wrapper, setItems } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
    expect(mockSave.mock.calls[0][0][0].resource).toEqual(
      expect.objectContaining({
        type: "molecular-analysis-result",
        group: "workflow-group",
        createdBy: "test-user",
        tabularResults: {
          records: [
            { a: "1", b: "2" },
            { a: "3", b: "4" }
          ]
        }
      })
    );
    expect(mockSave.mock.calls[1][0][0].resource.relationships.result).toEqual({
      data: { id: "new-result", type: "molecular-analysis-result" }
    });
    expect(setItems).toHaveBeenCalled();
  });

  it("shows an error when linking a newly created result fails", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    mockSave
      .mockImplementationOnce((ops) =>
        ops.map((op) => ({
          ...op.resource,
          id: op?.resource?.id ?? "new-result"
        }))
      )
      .mockRejectedValueOnce(new Error("link failed"));
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/the table could not be saved/i)
    ).toBeInTheDocument();
    expect(mockSave).toHaveBeenCalledTimes(2);
  });

  it("shows an invalid value error when the API rejects a value", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    mockSave.mockRejectedValueOnce(
      new Error("Bad Request: Unaccepted value detected in attributes")
    );
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/the file contains a value that isn't allowed/i)
    ).toBeInTheDocument();
  });

  it("shows the reason when the API rejects the table", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    mockSave.mockImplementationOnce(() => {
      throw new DoOperationsError(
        'Unprocessable Entity: Value "1" is invalid for controlled vocabulary key a'
      );
    });
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    const alert = await wrapper.findByRole("alert");
    expect(alert).toHaveTextContent(/the table could not be saved/i);
    expect(alert).toHaveTextContent(
      'Value "1" is invalid for controlled vocabulary key a'
    );
  });

  it("shows the reason in the full table when the API rejects a replacement", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    mockSave.mockImplementationOnce(() => {
      throw new DoOperationsError(
        'Unprocessable Entity: "b" unknown controlled vocabulary item key'
      );
    });
    const { wrapper } = mount(
      runItem({
        id: "res-1",
        type: "molecular-analysis-result",
        tabularResults: { records: [{ a: "old", b: "old" }] }
      })
    );

    await userEvent.click(
      wrapper.getByRole("button", { name: /open full table/i })
    );
    await userEvent.click(
      wrapper.getByRole("button", { name: /replace file/i })
    );
    await pickFile(wrapper);

    const alert = await wrapper.findByRole("alert");
    expect(alert).toHaveTextContent(
      '"b" unknown controlled vocabulary item key'
    );
    expect(alert).toHaveTextContent(/the existing table was kept/i);
  });

  it("only updates tabularResults on an existing result", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    const { wrapper } = mount(
      runItem({
        id: "res-1",
        type: "molecular-analysis-result",
        attachments: [{ id: "attachment-1", type: "file" }],
        tabularResults: { records: [{ a: "old", b: "old" }] }
      })
    );

    await userEvent.click(
      wrapper.getByRole("button", { name: /open full table/i })
    );
    await userEvent.click(
      wrapper.getByRole("button", { name: /replace file/i })
    );
    await pickFile(wrapper);

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0][0].resource).toEqual({
      id: "res-1",
      type: "molecular-analysis-result",
      tabularResults: {
        records: [
          { a: "1", b: "2" },
          { a: "3", b: "4" }
        ]
      }
    });
    expect(mockSave.mock.calls[0][0][0].resource).not.toHaveProperty(
      "attachments"
    );
  });

  it("does not enable upload when the run item is missing", () => {
    const { wrapper } = mount({
      molecularAnalysisRunItemId: "ri-1"
    });

    expect(wrapper.getByRole("button", { name: /upload tsv/i })).toBeDisabled();
  });

  it("shows the selected file while conversion is in progress", async () => {
    let resolveConversion:
      | ((value: { data: typeof CONVERTED }) => void)
      | undefined;
    mockPost.mockImplementation(
      () =>
        new Promise<{ data: typeof CONVERTED }>((resolve) => {
          resolveConversion = resolve;
        })
    );
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(await wrapper.findByRole("status")).toHaveTextContent("results.tsv");
    expect(mockSave).not.toHaveBeenCalled();

    resolveConversion?.({ data: CONVERTED });
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
  });

  it("shows an error with Retry and saves nothing when parsing fails", async () => {
    mockPost.mockRejectedValue(new Error("bad file"));
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/the file could not be read/i)
    ).toBeInTheDocument();
    expect(wrapper.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("shows the cause when the file can't be used", async () => {
    mockPost.mockResolvedValue({
      data: { 0: { rows: [{ rowNumber: 0, content: ["a", "b"] }] } }
    });
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/the file has no data rows/i)
    ).toBeInTheDocument();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("shows an error and saves nothing when the vocabulary can't be loaded", async () => {
    mockPost.mockResolvedValue({ data: CONVERTED });
    mockGet.mockRejectedValueOnce(new Error("vocabulary failed"));
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/the table could not be saved/i)
    ).toBeInTheDocument();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves the headers as the keys of the vocabulary items", async () => {
    mockGet.mockResolvedValueOnce({
      data: [
        { key: "kcb_hit", vocabularyElementType: "STRING" },
        { key: "e_value_decimal", vocabularyElementType: "DECIMAL" }
      ]
    });
    mockPost.mockResolvedValue({
      data: {
        0: {
          rows: [
            { rowNumber: 0, content: ["KCB hit", "e.value"] },
            { rowNumber: 1, content: ["fusarin", "0.1"] }
          ]
        }
      }
    });
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
    expect(mockSave.mock.calls[0][0][0].resource.tabularResults).toEqual({
      records: [{ kcb_hit: "fusarin", e_value_decimal: "0.1" }]
    });
    expect(mockGet).toHaveBeenCalledWith(
      "seqdb-api/controlled-vocabulary-item",
      expect.objectContaining({
        filter: {
          "controlledVocabulary.uuid": {
            EQ: SEQDB_TABULAR_RESULT_VOCABULARY_ID
          }
        },
        page: { limit: 1000 }
      })
    );
  });

  it("shows an error and saves nothing when two headers convert to the same key", async () => {
    mockPost.mockResolvedValue({
      data: {
        0: {
          rows: [
            { rowNumber: 0, content: ["KCB hit", "kcb_hit"] },
            { rowNumber: 1, content: ["1", "2"] }
          ]
        }
      }
    });
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/two or more column headers are the same/i)
    ).toBeInTheDocument();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("keeps the existing table and shows the cause when replacing fails", async () => {
    mockPost.mockRejectedValue(new Error("bad file"));
    const { wrapper } = mount(
      runItem({
        id: "res-1",
        type: "molecular-analysis-result",
        tabularResults: { records: [{ a: "old", b: "old" }] }
      })
    );

    await userEvent.click(
      wrapper.getByRole("button", { name: /open full table/i })
    );
    await userEvent.click(
      wrapper.getByRole("button", { name: /replace file/i })
    );
    await pickFile(wrapper);

    expect(
      await wrapper.findByText(/the file could not be read/i)
    ).toHaveTextContent(/the existing table was kept/i);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("allows retrying with the same file after a parse failure", async () => {
    mockPost
      .mockRejectedValueOnce(new Error("bad file"))
      .mockResolvedValueOnce({ data: CONVERTED });
    const { wrapper } = mount(runItem());

    await userEvent.click(wrapper.getByRole("button", { name: /upload tsv/i }));
    await pickFile(wrapper);
    await wrapper.findByText(/the file could not be read/i);

    await userEvent.click(wrapper.getByRole("button", { name: /retry/i }));
    await pickFile(wrapper);

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
  });

  it("removes tabular results after confirmation without deleting the result", async () => {
    const { wrapper } = mount(
      runItem({
        id: "res-1",
        type: "molecular-analysis-result",
        tabularResults: { records: [{ a: "1", b: "2" }] }
      })
    );

    await userEvent.click(
      wrapper.getByRole("button", { name: /open full table/i })
    );
    await userEvent.click(wrapper.getByRole("button", { name: /^remove$/i }));
    expect(
      wrapper.getByText(/remove the tabular results for this run item/i)
    ).toBeInTheDocument();
    await userEvent.click(
      wrapper.getAllByRole("button", { name: /^remove$/i })[0]
    );

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0][0].resource).toEqual({
      id: "res-1",
      type: "molecular-analysis-result",
      tabularResults: null
    });
  });

  it("keeps the confirmation open when removing tabular results fails", async () => {
    mockSave.mockRejectedValueOnce(new Error("remove failed"));
    const { wrapper } = mount(
      runItem({
        id: "res-1",
        type: "molecular-analysis-result",
        tabularResults: { records: [{ a: "1", b: "2" }] }
      })
    );

    await userEvent.click(
      wrapper.getByRole("button", { name: /open full table/i })
    );
    await userEvent.click(wrapper.getByRole("button", { name: /^remove$/i }));
    await userEvent.click(
      wrapper.getAllByRole("button", { name: /^remove$/i })[0]
    );

    await waitFor(() =>
      expect(
        wrapper.getByText(/remove the tabular results for this run item/i)
      ).toBeInTheDocument()
    );
  });
});
