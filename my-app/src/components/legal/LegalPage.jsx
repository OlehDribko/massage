import Header from '@/components/layout/Header';
import ConsentButton from '@/components/legal/ConsentButton';
import SectionEyebrow from '@/components/ui/SectionEyebrow';
import { legalPage } from '@/content/legal';
import { Link } from '@/i18n/client';
import { getFormat, getT } from '@/i18n/server';
import { pageMetadata } from '@/lib/seo';

/** The text of a legal page in the request's language. */
export function legalText(kind, lang) {
  const { formatLocalDate } = getFormat(lang);
  return legalPage(kind, lang, (date) =>
    formatLocalDate(date, { weekday: undefined, year: true })
  );
}

export function legalMetadata(kind, lang, path) {
  const page = legalText(kind, lang);
  return pageMetadata({
    title: page.title,
    description: page.description,
    path,
    locale: lang,
  });
}

/**
 * A legal page (no mock-up: a plain text page in the style of the
 * client area): eyebrow, title, last update, then the sections, each with
 * an anchor (#cookies…). Indexable, not in the sitemap.
 */
export default function LegalPage({ kind, lang }) {
  const t = getT(lang);
  const page = legalText(kind, lang);
  return (
    <>
      <Header variant="solid" />
      <main className="px-page bg-secondary-50 flex-1 pt-12 pb-20 sm:pt-24 sm:pb-30">
        <article className="font-montserrat mx-auto flex w-full max-w-[772px] flex-col">
          <SectionEyebrow>{t('Informations légales')}</SectionEyebrow>
          <h1 className="font-faustina text-secondary-900 pt-6 text-[2.5rem] leading-[1.1] font-normal sm:text-[3.375rem]">
            {page.title}
          </h1>
          <p className="text-body-sm pt-4 text-gray-800">{page.updated}</p>
          <div className="flex flex-col gap-10 pt-10 sm:gap-12 sm:pt-14">
            {page.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-title`}
                className="flex scroll-mt-28 flex-col gap-3"
              >
                <h2
                  id={`${section.id}-title`}
                  className="font-faustina text-secondary-900 text-[1.625rem] leading-[1.2] font-normal sm:text-[1.875rem]"
                >
                  {section.heading}
                </h2>
                {section.body.map((block, index) =>
                  typeof block === 'string' ? (
                    <p
                      key={index}
                      className="text-body tracking-[0.01em] text-gray-900"
                    >
                      {block}
                    </p>
                  ) : (
                    <ul
                      key={index}
                      className="text-body flex list-disc flex-col gap-1.5 pl-5 tracking-[0.01em] text-gray-900"
                    >
                      {block.list.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )
                )}
                {section.link ? (
                  <Link
                    href={section.link.href}
                    className="text-body text-secondary-900 hover:text-third-200 self-start font-semibold underline underline-offset-4"
                  >
                    {section.link.label}
                  </Link>
                ) : null}
                {section.consentButton ? (
                  <ConsentButton className="rounded-pill text-secondary-900 hover:border-third-200 hover:text-third-200 focus-visible:outline-third-200 mt-2 inline-flex h-11 items-center self-start border border-gray-900 px-6 text-[14px] font-medium tracking-[0.05em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2">
                    {section.consentButton}
                  </ConsentButton>
                ) : null}
              </section>
            ))}
          </div>
        </article>
      </main>
    </>
  );
}
