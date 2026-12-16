import type { Metadata } from 'next';
import { PageShell } from '@/components/layout/PageShell';
import { EligibilityFrame } from '@/components/tools/EligibilityFrame';

export const metadata: Metadata = {
  title: "Education Loan Eligibility Check – Sia AI | Student's Choice",
  description:
    'Check your study abroad education loan eligibility in a few quick steps with Sia, the Students Choice AI loan guide, and get a call from a dedicated loan expert.',
};

export default function LoanEligibilityPage() {
  return (
    <PageShell>
      <EligibilityFrame />
    </PageShell>
  );
}
