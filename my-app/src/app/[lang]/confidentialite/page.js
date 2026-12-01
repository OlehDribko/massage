import LegalPage, { legalMetadata } from '@/components/legal/LegalPage';
import { LEGAL_PATHS } from '@/content/legal';
import { setRequestLocale } from '@/i18n/server';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  return legalMetadata('privacy', lang, LEGAL_PATHS.privacy);
}

export default async function PrivacyPage({ params }) {
  const { lang } = await params;
  setRequestLocale(lang);
  return <LegalPage kind="privacy" lang={lang} />;
}
