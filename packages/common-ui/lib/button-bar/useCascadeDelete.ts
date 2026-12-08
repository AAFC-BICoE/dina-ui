import _ from "lodash";
import { useApiClient } from "../api-client/ApiClientContext";

interface CascadeDeleteParams {
  apiBaseUrl?: string;
  type: string;
  id: string;
  /** Relationships whose records are deleted along with the resource. */
  relationships?: string[];
}

/** Deletes a resource, then the linked records that the API doesn't delete with it. */
export function useCascadeDelete() {
  const { apiClient, bulkDeleteResources } = useApiClient();

  return async function cascadeDelete(
    { apiBaseUrl = "", type, id, relationships }: CascadeDeleteParams,
    deleteResource: () => Promise<unknown>
  ) {
    if (!relationships?.length) {
      await deleteResource();
      return;
    }

    // The links can only be read while the resource still exists.
    const { data } = await apiClient.get<any>(`${apiBaseUrl}/${type}/${id}`, {
      include: relationships.join(",")
    });

    await deleteResource();

    const linked = _.compact(relationships.flatMap((name) => data[name]));
    for (const [resourceType, resources] of Object.entries(
      _.groupBy(linked, "type")
    )) {
      await bulkDeleteResources(
        resources.map((resource: any) => resource.id),
        { apiBaseUrl, resourceType }
      );
    }
  };
}
