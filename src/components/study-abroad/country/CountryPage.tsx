import '../usa/usa-page.css';
import './country-extra.css';
import { CountryPageBehaviour, type CountryPageData } from './CountryPageBehaviour';

export type CountryContent = {
  meta: { title: string; description: string; canonical: string };
  pageData: CountryPageData;
  jsonLd: unknown[];
};

/**
 * Country pages (/study-abroad/<slug>) – same design, CSS and approach as the USA page (UsaPage):
 * the page body is server-rendered static HTML (fast, fully indexable) and CountryPageBehaviour adds
 * the interactions. The USA page's CSS is reused as is (hence the usa-page class); country-extra.css
 * adds the few rules the country pages need. Header, footer, call-back popup, floating button and
 * back-to-top come from the site layout as on every other page.
 */
export function CountryPage({ content, markup }: { content: CountryContent; markup: string }) {
  return (
    <>
      {content.jsonLd.map((ld, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      ))}
      <div className="usa-page country-page" dangerouslySetInnerHTML={{ __html: markup }} />
      <CountryPageBehaviour data={content.pageData} />
    </>
  );
}
