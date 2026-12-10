'use client';

import { useEffect } from 'react';

import './globals.css';
import { bodyClassName } from './fonts';

/*
 * Last resort: the root layout itself failed (app/[lang]/error.js handles
 * the pages). It replaces <html>, so it has no I18nProvider, header or
 * footer, and plain links instead of the router. It is part of every
 * page's JavaScript, so it imports no component and no dictionary: its few
 * texts live here (not in src/i18n/messages) and the button copies the
 * classes of PillButton « primary ».
 */

const LANGS = ['fr', 'en', 'uk', 'ru'];
const BUTTON =
  'rounded-pill bg-primary-200 text-on-gold font-montserrat text-label focus-visible:outline-primary-200 hover:shadow-button-hover active:bg-primary-100 inline-flex min-h-[54px] w-fit items-center justify-center gap-2 border border-transparent px-btn-x py-btn-y font-medium uppercase hover:border-[#f3bb78] focus-visible:outline-2 focus-visible:outline-offset-2';
const TEXTS = {
  fr: {
    title: 'Une erreur est survenue',
    body: 'Le site n’a pas pu s’afficher. Réessayez dans quelques instants.',
    retry: 'Réessayer',
    home: 'Retour à l’accueil',
  },
  en: {
    title: 'An error occurred',
    body: 'The site could not be displayed. Please try again in a moment.',
    retry: 'Try again',
    home: 'Back to home',
  },
  uk: {
    title: 'Сталася помилка',
    body: 'Не вдалося показати сайт. Спробуйте ще раз за мить.',
    retry: 'Спробувати ще раз',
    home: 'На головну',
  },
  ru: {
    title: 'Произошла ошибка',
    body: 'Не удалось показать сайт. Попробуйте ещё раз через минуту.',
    retry: 'Попробовать снова',
    home: 'На главную',
  },
};

export default function GlobalError({ error, unstable_retry }) {
  const prefix =
    typeof window === 'undefined'
      ? null
      : window.location.pathname.split('/')[1];
  const lang = LANGS.includes(prefix) ? prefix : 'fr';
  const text = TEXTS[lang] ?? TEXTS.fr;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang={lang} suppressHydrationWarning>
      <body className={bodyClassName(lang)}>
        <title>{text.title}</title>
        <main className="bg-secondary-900 px-page flex flex-1 flex-col justify-center py-24">
          <div className="max-w-content mx-auto flex w-full flex-col gap-6">
            <h1 className="text-section-title text-gray-50">{text.title}</h1>
            <p className="font-montserrat max-w-xl text-[16px] leading-[1.5] text-gray-100">
              {text.body}
            </p>
            <div className="sm:gap-actions-inline flex flex-col gap-4 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => unstable_retry()}
                className={BUTTON}
              >
                {text.retry}
              </button>
              {/* A full page load: the router may be what failed. */}
              <a
                href={lang === 'fr' ? '/' : `/${lang}`}
                className="font-montserrat text-label inline-flex min-h-10 items-center px-3 py-2 font-medium text-gray-50 uppercase underline underline-offset-4"
              >
                {text.home}
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
