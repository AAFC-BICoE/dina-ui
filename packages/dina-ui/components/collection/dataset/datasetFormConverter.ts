import type { JsonTree } from "@react-awesome-query-builder/ui";
import { InputResource } from "kitsu";
import { AgentRole, Dataset } from "../../../types/collection-api";
import { License } from "../../../types/objectstore-api";
import {
  MultilingualFormValues,
  multilingualFieldsForForm,
  multilingualFieldsForSave
} from "../../../utils/multilingualFieldsUtils";

/** The Dataset shape the form works with: multilingual fields as flat dictionaries. */
export interface DatasetFormValues
  extends Omit<MultilingualFormValues<InputResource<Dataset>>, "query"> {
  /** The curated query tree, serialized as JSON when saved. */
  query?: JsonTree;

  /**
   * Client-side-only field holding the License resource picked in the dropdown.
   * usageRights.licenseName/licenseUrl are derived from it on save, the same way
   * the Object Store derives Metadata.xmpRightsWebStatement from its picker.
   */
  license?: License | null;
}

/** The version pre-populated when creating a new Dataset. */
export const DEFAULT_DATASET_VERSION = "1.0";

/** A Dataset with the License resolved from usageRights.licenseUrl. */
export type DatasetWithLicense = Dataset & { license?: License | null };

/**
 * The stored licence name. Uses the English title so the name persisted for EML
 * export stays the same no matter which locale the record was edited in.
 */
function licenseNameOf(license: License): string {
  return (
    license.titles?.en ?? Object.values(license.titles ?? {})[0] ?? license.url
  );
}

/** The API transports the query as a JSON string; the form edits the tree. */
function parseDatasetQuery(query?: unknown): JsonTree | undefined {
  if (!query) {
    return undefined;
  }
  // Tolerate a back-end that returns the parsed object instead of a string.
  if (typeof query !== "string") {
    return query as JsonTree;
  }
  try {
    return JSON.parse(query) as JsonTree;
  } catch {
    return undefined;
  }
}

/** Agents are stored as UUIDs but edited as Person objects. */
function agentRolesToFormData(agentRoles?: AgentRole[] | null): AgentRole[] {
  return (agentRoles ?? []).map((agentRole) => ({
    ...agentRole,
    agent:
      typeof agentRole.agent === "string"
        ? { id: agentRole.agent, type: "person" }
        : agentRole.agent
  }));
}

function formDataToAgentRoles(agentRoles?: AgentRole[] | null): AgentRole[] {
  return (agentRoles ?? []).map((agentRole) => ({
    ...agentRole,
    agent:
      typeof agentRole.agent === "object"
        ? agentRole.agent?.id
        : agentRole.agent
  }));
}

export function convertDatasetToFormData(
  dataset?: DatasetWithLicense
): DatasetFormValues {
  if (!dataset) {
    return { type: "dataset", datasetVersion: DEFAULT_DATASET_VERSION };
  }

  return {
    ...multilingualFieldsForForm(dataset),
    // The API stores the query as a JSON string; the form edits the tree.
    query: parseDatasetQuery(dataset.query),
    agentRoles: agentRolesToFormData(dataset.agentRoles),
    project: dataset.project
      ? {
          ...dataset.project,
          personnel: agentRolesToFormData(dataset.project.personnel)
        }
      : undefined
  };
}

export function convertFormDataToDataset(
  values: DatasetFormValues
): InputResource<Dataset> {
  // The licence dropdown is the source of truth for the stored name and URL:
  const { license, query, ...rest } = values;
  const usageTerms = values.usageRights?.usageTerms;
  const usageRights =
    license || usageTerms
      ? {
          licenseName: license ? licenseNameOf(license) : undefined,
          licenseUrl: license?.url,
          usageTerms
        }
      : undefined;

  return {
    ...multilingualFieldsForSave(rest),
    // The API expects the query as a JSON string.
    query: query ? JSON.stringify(query) : undefined,
    usageRights,
    agentRoles: formDataToAgentRoles(values.agentRoles),
    project: values.project
      ? {
          ...values.project,
          personnel: formDataToAgentRoles(values.project.personnel)
        }
      : undefined
    // The query is opaque JSON to the API, so it isn't mapped to a resource link.
  } as InputResource<Dataset>;
}
