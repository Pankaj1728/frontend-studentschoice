import type { Metadata } from 'next';
import { PageShell } from '@/components/layout/PageShell';
import { UsaPage } from '@/components/study-abroad/usa/UsaPage';
import content from '@/data/usa-page-content.json';

export const metadata: Metadata = {
  title: "Study in the USA | Student's Choice",
  description: content.meta.description,
  alternates: { canonical: content.meta.canonical },
};

export default function USAPage() {
  return (
    <PageShell>
      <UsaPage />
    </PageShell>
  );
}
