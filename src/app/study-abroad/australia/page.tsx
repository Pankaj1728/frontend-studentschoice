import type { Metadata } from 'next';
import { PageShell } from '@/components/layout/PageShell';
import { CountryPage, type CountryContent } from '@/components/study-abroad/country/CountryPage';
import { MARKUP } from '@/components/study-abroad/country/markup/australia';
import data from '@/data/study-abroad/australia.json';

const content = data as unknown as CountryContent;

export const metadata: Metadata = {
  title: content.meta.title,
  description: content.meta.description,
  alternates: { canonical: content.meta.canonical },
};

export default function StudyAustraliaPage() {
  return (
    <PageShell>
      <CountryPage content={content} markup={MARKUP} />
    </PageShell>
  );
}
