import type { Metadata } from 'next';
import { PageShell } from '@/components/layout/PageShell';
import { EligibilityReport } from '@/components/eligibility-report/EligibilityReport';

export const metadata: Metadata = {
  title: "Your Education Loan Report | Student's Choice",
  description: 'Your indicative education loan profile, best route, lenders to compare and EMI illustration.',
  // Personal report: keep it out of search results.
  robots: { index: false, follow: false },
};

export default function EligibilityReportPage() {
  return (
    <PageShell>
      <EligibilityReport />
    </PageShell>
  );
}
