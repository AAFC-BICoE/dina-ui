import { DinaForm } from "common-ui";
import { ViewPageLayout } from "../../components";
import { Organization } from "../../types/agent-api/resources/Organization";
import { OrganizationFields } from "../../components/organization/OrganizationForm";
import { multilingualFieldsForForm } from "../../utils/multilingualFieldsUtils";

export default function OrganizationDetailsPage() {
  return (
    <ViewPageLayout<Organization>
      form={(props) => {
        const organization = { ...props.initialValues };

        if (organization.createdOn) {
          organization.createdOn = new Date(organization.createdOn).toString();
        }

        return (
          <DinaForm<Organization>
            {...props}
            initialValues={multilingualFieldsForForm(organization) as any}
          >
            <OrganizationFields />
          </DinaForm>
        );
      }}
      query={(id) => ({ path: `agent-api/organization/${id}` })}
      entityLink="/organization"
      type="organization"
      apiBaseUrl="/agent-api"
      nameField={["names[0].name", "names[1].name", "names[2].name"]}
      showRevisionsLink={true}
    />
  );
}
