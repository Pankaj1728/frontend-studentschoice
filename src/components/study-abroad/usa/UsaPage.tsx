import './usa-page.css';
import content from '@/data/usa-page-content.json';
import { USA_MARKUP } from './markup';
import { UsaPageBehaviour } from './UsaPageBehaviour';

/**
 * Study in the USA – approved design (claude.ai artifact A6phy7R5XW1cYSDYrtCsX4).
 * The page body is server-rendered static HTML (fast, fully indexable); UsaPageBehaviour
 * adds the interactions. Header, footer, call-back popup, floating button and back-to-top
 * come from the site layout as on every other page.
 */
export function UsaPage() {
  return (
    <>
      {content.jsonLd.map((ld, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      ))}
      <div className="usa-page" dangerouslySetInnerHTML={{ __html: USA_MARKUP }} />
      <UsaPageBehaviour />
    </>
  );
}
