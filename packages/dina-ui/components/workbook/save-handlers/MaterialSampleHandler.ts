import { uniqBy } from "lodash";
import { SimpleSearchFilterBuilder } from "common-ui";
import { MaterialSample } from "../../../types/collection-api";
import {
  ResourceHandler,
  SaveResourceContext,
  SaveResourceResult,
  WorkbookSaveError
} from "./types";

export const materialSampleHandler: ResourceHandler = {
  async processResource(
    context: SaveResourceContext
  ): Promise<SaveResourceResult> {
    const {
      resource,
      group,
      apiClient,
      workbookColumnMap,
      appendData,
      linkRelationshipAttribute,
      userSelectedSameNameExistingResource,
      sameNameExistingResources,
      userSelectedSameNameParentSample,
      sameNameParentSamples,
      resourcesUpdatedCount
    } = context;

    // Apply sourceSet field.
    resource.sourceSet = context.sourceSet;

    // Handle appendData logic
    if (!userSelectedSameNameExistingResource.current) {
      if (appendData) {
        const resp = await apiClient.get<MaterialSample[]>(
          "collection-api/material-sample",
          {
            filter: SimpleSearchFilterBuilder.create<MaterialSample>()
              .where("materialSampleName", "EQ", resource?.materialSampleName)
              .where("group", "EQ", group)
              .build(),
            include: "attachment"
          }
        );
        // Verify exact name match in case the back-end stripped special characters during filtering
        const matches = resp.data.filter(
          (sample) => sample.materialSampleName === resource?.materialSampleName
        );

        if (matches.length > 1) {
          sameNameExistingResources.current = matches;
          return { shouldPause: true };
        } else if (matches[0]) {
          resource.id = matches[0].id;
          userSelectedSameNameExistingResource.current = matches[0];
          resourcesUpdatedCount.current = resourcesUpdatedCount.current + 1;
        } else {
          // No matching record found - throw error instead of creating new record
          throw new WorkbookSaveError("appendDataNoMatchingRecordError", {
            materialSampleName: resource?.materialSampleName,
            group
          });
        }
      }
    } else {
      resource.id = userSelectedSameNameExistingResource.current.id;
      resourcesUpdatedCount.current = resourcesUpdatedCount.current + 1;
    }

    // Handle checking parent samples with same name logic
    const parentSampleName = resource?.parentMaterialSample?.materialSampleName;

    if (parentSampleName) {
      if (!userSelectedSameNameParentSample.current) {
        for (const columnMapping of Object.values(workbookColumnMap)) {
          if (
            columnMapping.fieldPath ===
            "parentMaterialSample.materialSampleName"
          ) {
            const multipleValueMappings =
              columnMapping?.multipleValueMappings?.[parentSampleName];

            if (multipleValueMappings && multipleValueMappings.length > 1) {
              sameNameParentSamples.current = multipleValueMappings.map(
                (parentSample) => ({
                  ...parentSample,
                  materialSampleName: parentSampleName
                })
              );
              return { shouldPause: true };
            }
          }
        }
      } else {
        for (const columnMapping of Object.values(workbookColumnMap)) {
          if (
            columnMapping &&
            columnMapping.fieldPath ===
              "parentMaterialSample.materialSampleName"
          ) {
            columnMapping.valueMapping[parentSampleName] = {
              id: userSelectedSameNameParentSample.current.id,
              type: userSelectedSameNameParentSample.current.type
            };
          }
        }
      }
    }

    // Link relationships
    for (const key of Object.keys(resource)) {
      await linkRelationshipAttribute(resource, workbookColumnMap, key, group);
      appendDataToArrayField(
        key,
        resource,
        userSelectedSameNameExistingResource.current
      );
    }

    return { shouldPause: false };
  }
};

function appendDataToArrayField(
  key: string,
  resource: any,
  existingResource: any
) {
  if (existingResource && Array.isArray(existingResource[key])) {
    if (resource[key]) {
      resource[key] = [...resource[key], ...existingResource[key]];
    } else if (resource.relationships?.[key]) {
      const combined = [
        ...resource.relationships[key].data,
        ...existingResource[key]
      ];

      // Attachment relationships must contain unique resource identifiers.
      resource.relationships[key].data =
        key === "attachment" ? uniqBy(combined, "id") : combined;
    }
  }
}
