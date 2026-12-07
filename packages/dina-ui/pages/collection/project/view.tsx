import { DinaForm, processExtensionValuesLoading } from "common-ui";
import { AgentRole } from "packages/dina-ui/types/collection-api";
import { ViewPageLayout } from "../../../components";
import { ProjectFormLayout } from "../../../components/project/ProjectFormLayout";
import { Project } from "../../../types/collection-api/resources/Project";
import { multilingualFieldsForForm } from "../../../utils/multilingualFieldsUtils";

export default function ProjectDetailsPage() {
  return (
    <ViewPageLayout<Project>
      form={(props) => (
        <DinaForm<Project>
          {...props}
          initialValues={{
            ...multilingualFieldsForForm(props.initialValues),
            extensionValues: props.initialValues.extensionValues
              ? processExtensionValuesLoading(
                  props.initialValues.extensionValues
                )
              : undefined,
            contributors: (props.initialValues.contributors ?? []).map(
              (agentRole) =>
                ({
                  ...agentRole,
                  agent: { id: agentRole.agent, type: "person" }
                } as AgentRole)
            )
          }}
        >
          <ProjectFormLayout />
        </DinaForm>
      )}
      query={(id) => ({
        path: `collection-api/project/${id}`,
        include: "attachment,parentProject"
      })}
      entityLink="/collection/project"
      type="project"
      apiBaseUrl="/collection-api"
      showRevisionsLink={true}
    />
  );
}
