import LegalPage, { legalMetadata } from '@/components/legal/LegalPage';
import { LEGAL_PATHS } from '@/content/legal';
import { setRequestLocale } from '@/i18n/server';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  return legalMetadata('notice', lang, LEGAL_PATHS.notice);
}

export default async function LegalNoticePage({ params }) {
  const { lang } = await params;
  setRequestLocale(lang);
  return <LegalPage kind="notice" lang={lang} />;
}
