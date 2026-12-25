"use client";

import { FormField } from "@/components/forms/form-field";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import type { OrganizationMembership } from "@/types/organization";
import type { Rfq } from "@/types/rfq";

/** Chooses the RFQ to work on. The organization is asked only if there are several. */
export function RfqPicker({
  organizations,
  organizationId,
  onOrganizationChange,
  rfqs,
  rfqId,
  onRfqChange,
}: {
  organizations: OrganizationMembership[];
  organizationId: string;
  onOrganizationChange: (id: string) => void;
  rfqs: Rfq[];
  rfqId: string;
  onRfqChange: (id: string) => void;
}) {
  // A link can open an RFQ that is not in the list, such as an ended one.
  const isListed = rfqs.some((rfq) => rfq.id === rfqId);
  return (
    <Card className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
      {organizations.length > 1 && (
        <FormField label="Organization" htmlFor="quotation-organization">
          <Select
            id="quotation-organization"
            value={organizationId}
            onChange={(event) => onOrganizationChange(event.target.value)}
          >
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name || "Unnamed organization"}
              </option>
            ))}
          </Select>
        </FormField>
      )}
      <FormField label="RFQ" htmlFor="quotation-rfq">
        <Select
          id="quotation-rfq"
          value={rfqId}
          onChange={(event) => onRfqChange(event.target.value)}
        >
          <option value="">Choose an RFQ</option>
          {rfqId && !isListed && <option value={rfqId}>RFQ {rfqId}</option>}
          {rfqs.map((rfq) => (
            <option key={rfq.id} value={rfq.id}>
              {rfq.title} ({rfq.status})
            </option>
          ))}
        </Select>
      </FormField>
    </Card>
  );
}
