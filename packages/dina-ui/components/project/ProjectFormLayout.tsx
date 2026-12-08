import {
  CustomQueryPageView,
  DataEntryField,
  DateField,
  generateUUIDTree,
  TextField,
  useDinaFormContext,
  MultilingualTextFields
} from "common-ui";
import { AttachmentsField, GroupSelectField, ProjectSelectField } from "..";
import { DinaMessage, useDinaIntl } from "../../intl/dina-ui-intl";
import { useRouter } from "next/router";
import { useMaterialSampleRelationshipColumns } from "../collection/material-sample/useMaterialSampleRelationshipColumns";
import { AgentRolesField } from "../collection/AgentRolesField";
import { generateSearchURLFromSimpleRows } from "common-ui/lib/list-page/query-url/queryUtils";
import RelatedObjectTypeChart from "../collection/charts/RelatedObjectTypeChart";
import RecordsAddedChart from "../collection/charts/RecordsAddedChart";

export function ProjectFormLayout() {
  const { readOnly } = useDinaFormContext();
  const { formatMessage } = useDinaIntl();
  const router = useRouter();
  const uuid = String(router?.query?.id);
  const customViewQuery = generateUUIDTree(
    uuid,
    "data.relationships.projects.data.id"
  );
  const { ELASTIC_SEARCH_COLUMN } = useMaterialSampleRelationshipColumns();
  // Material samples in this project.
  const samplesQuery = {
    bool: {
      must: [
        {
          bool: {
            filter: [{ match: { "data.relationships.projects.data.id": uuid } }]
          }
        }
      ]
    }
  };

  const relationshipPresenceUUIDSearch = generateSearchURLFromSimpleRows([
    {
      f: "_relationshipPresence",
      o: "uuid",
      v: "projects",
      t: "relationshipPresence",
      d: uuid ?? ""
    }
  ]);

  const linkObject = {
    pathname: `/collection/material-sample/list`,
    query: {
      queryTree: relationshipPresenceUUIDSearch
    }
  };

  return (
    <div>
      <div className="row">
        {!readOnly && (
          <GroupSelectField
            name="group"
            enableStoredDefaultGroup={true}
            className="col-md-6"
            requiredField={true}
          />
        )}
        <TextField
          className="col-md-6 name"
          name="name"
          label={formatMessage("field_projectName")}
          requiredField={true}
        />
      </div>
      <div className="row">
        <ProjectSelectField
          className="col-md-6"
          name="parentProject"
          label={formatMessage("field_parentProject")}
          isMulti={false}
        />
        <TextField
          className="col-md-6 status"
          name="status"
          label={formatMessage("field_projectStatus")}
        />
      </div>
      <div className="row">
        <DateField
          className="col-md-6 startDate"
          name="startDate"
          label={formatMessage("field_startDate")}
        />
        <DateField
          className="col-md-6 endDate"
          name="endDate"
          label={formatMessage("field_endDate")}
        />
      </div>
      <MultilingualTextFields
        name="multilingualDescription"
        labelPrefix="field_description"
        multiLines={true}
      />
      <DataEntryField
        legend={<DinaMessage id="projectFieldExtensions" />}
        name="extensionValues"
        readOnly={readOnly}
        blockOptionsEndpoint={`collection-api/extension`}
        blockOptionsFilter={{
          "extension.fields.dinaComponent": "PROJECT"
        }}
        width={"100%"}
      />
      <AttachmentsField
        name="attachment"
        title={<DinaMessage id="projectAttachments" />}
        formId="project-attachments-section"
        allowNewFieldName="attachmentsConfig.allowNew"
        allowExistingFieldName="attachmentsConfig.allowExisting"
        hideAddAttchmentBtn={true}
      />
      <AgentRolesField
        fieldName="contributors"
        readOnly={readOnly}
        resourcePath="collection-api/project"
        forContributor={true}
        title={<DinaMessage id="contributors" />}
      />

      {readOnly && (
        <CustomQueryPageView
          titleKey="attachedMaterialSamples"
          uniqueName="attached-material-samples-project"
          columns={ELASTIC_SEARCH_COLUMN}
          indexName={"dina_material_sample_index"}
          viewMode={readOnly}
          linkObject={linkObject}
          linkMessageId="viewAttachedMaterialSamples"
          customViewQuery={readOnly ? customViewQuery : undefined}
          customViewFilterGroups={false}
          customViewFields={
            readOnly
              ? [
                  {
                    fieldName: "data.relationships.projects.data.id",
                    type: "uuid"
                  }
                ]
              : undefined
          }
          reactTableProps={{
            enableSorting: true,
            enableMultiSort: true
          }}
        />
      )}

      {readOnly && (
        <div className="row">
          <div className="col-md-6">
            <RecordsAddedChart inputQuery={samplesQuery} />
          </div>
          <div className="col-md-6">
            <RelatedObjectTypeChart query={samplesQuery} />
          </div>
        </div>
      )}
    </div>
  );
}
