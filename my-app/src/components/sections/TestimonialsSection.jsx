'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import AccountDialog from '@/components/account/AccountDialog';
import PlanityBadge from '@/components/ui/PlanityBadge';
import RatingStars from '@/components/ui/RatingStars';
import { REVIEW_QUOTES } from '@/content/i18n/reviewQuotes';
import { REVIEWS } from '@/content/reviews';
import { useFormat, useLocale, useT } from '@/i18n/client';

const formatReviewDate = (intlLocale, date) =>
  new Intl.DateTimeFormat(intlLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));

function Arrow({ back = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden
      className={`size-6 ${back ? 'rotate-180' : ''}`}
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/**
 * The reviews in `locale`: the translation (content/i18n/reviewQuotes.js)
 * when there is one, else the French original. `lang` follows the text.
 */
function localizedReviews(locale) {
  return REVIEWS.items.map((review) => {
    const quote =
      locale === 'fr' ? null : REVIEW_QUOTES[review.quote]?.[locale];
    return quote
      ? { ...review, quote, lang: locale }
      : { ...review, lang: 'fr' };
  });
}

/** « … » in French, Ukrainian and Russian; “…” in English. */
const quoted = (locale, text) =>
  locale === 'en' ? `“${text}”` : `« ${text} »`;

const AUTOPLAY_MS = 7000;
// How long the outgoing review stays for its exit (globals.css).
const EXIT_MS = 600;

/*
 * The featured review keeps one height whatever its length (no jump when
 * it changes):
 * - its type size steps down with the length (an editorial pattern), so a
 *   long review does not need much more room than a short one;
 * - every review sits invisibly in the same grid cell, so the cell is as
 *   tall as the tallest one at the current width (pure CSS, follows
 *   resizing; aria-hidden, so read once);
 * - a review longer than 7 lines (phone) / 5 lines (from 640 px) is cut
 *   with « Lire la suite », which opens it whole. None is today: this is
 *   the safety net for future ones.
 */
const QUOTE =
  'font-faustina text-secondary-900 font-light break-words italic line-clamp-7 sm:line-clamp-5 [grid-area:1/1]';

/** Type size by length: short as in the mock-up (34 / 44 px), then smaller. */
function quoteSize(quote) {
  if (quote.length <= 80) {
    return 'text-[34px] leading-[1.12] tracking-[-0.22px] sm:text-h4';
  }
  if (quote.length <= 140) {
    return 'text-[28px] leading-[1.15] tracking-[-0.2px] sm:text-[36px] sm:leading-[1.14]';
  }
  return 'text-[24px] leading-[1.2] tracking-[-0.15px] sm:text-[30px] sm:leading-[1.18]';
}

/** True while the element shows fewer lines than its text has. */
function useClamped(ref, key) {
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const check = () =>
      setClamped(element.scrollHeight > element.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, key]);
  return clamped;
}

const arrowButton =
  'border-third-200 text-third-200 hover:bg-third-200 hover:text-on-dark focus-visible:outline-third-200 flex size-11 shrink-0 items-center sm:size-12 justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';

/**
 * Figma «discover-techniques» (577:760, mobile 704:1685): the reviews of
 * the studio's Planity page (content/reviews.js). One featured review with
 * previous / next arrows, the next two listed on the right (desktop), and
 * the Planity rating linking to the page with all reviews.
 *
 * Autoplay: the next review every 7 s while the section is on screen,
 * paused on hover / keyboard focus; it stops for good once the visitor
 * changes the review (arrows or swipe), so they read at their own pace.
 * Never with reduced motion. No pause button (design choice). A changed
 * review slides in. The section keeps one height (see QUOTE).
 */
export default function TestimonialsSection({ id }) {
  const t = useT();
  const { intlLocale } = useFormat();
  const locale = useLocale();
  const formatDate = (date) => formatReviewDate(intlLocale, date);
  const [current, setCurrent] = useState(0);
  // Planity reviews in the page's language (French original otherwise).
  const items = localizedReviews(locale);
  const total = items.length;
  const featured = items[current];
  const following = [1, 2]
    .map((offset) => (current + offset) % total)
    .filter((index) => index !== current)
    .map((index) => ({ index, review: items[index] }));
  // Direction of the last change: the new review slides in from that side.
  const [direction, setDirection] = useState('next');
  // The review leaving: kept a moment so it slides out under the new one.
  const [leaving, setLeaving] = useState(null);
  // Set once the visitor changes the review: no more autoplay.
  const [stopped, setStopped] = useState(false);
  // « Lire la suite »: the featured review whole, in a dialog.
  const [reading, setReading] = useState(false);
  const quoteRef = useRef(null);
  const clamped = useClamped(quoteRef, current);
  const shownRef = useRef(0);
  const reducedRef = useRef(true);
  const change = (next, side) => {
    setDirection(side);
    // Reduced motion: no exit (nor slide), the review just changes.
    if (!reducedRef.current) setLeaving({ index: shownRef.current, side });
    shownRef.current = next;
    setCurrent(next);
  };
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => setLeaving(null), EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  // Arrows and swipe: the visitor takes over, autoplay stops.
  const go = (delta) => {
    setStopped(true);
    change(
      (shownRef.current + delta + total) % total,
      delta < 0 ? 'prev' : 'next'
    );
  };

  // Phones: a horizontal swipe on the review changes it.
  const touchStart = useRef(null);
  const onTouchStart = (event) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      go(dx < 0 ? 1 : -1);
    }
  };

  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedRef.current = query.matches;
      setReduced(query.matches);
    };
    update();
    query.addEventListener('change', update);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.35 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => {
      query.removeEventListener('change', update);
      observer.disconnect();
    };
  }, []);

  const running = visible && !hovered && !stopped && !reduced;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(
      () => change((shownRef.current + 1) % total, 'next'),
      AUTOPLAY_MS
    );
    return () => clearTimeout(timer);
  }, [running, current, total]);

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby={`${id}-title`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setHovered(false);
        }
      }}
      className="bg-secondary-100 px-page overflow-x-clip pt-40 pb-40 lg:pb-[200px]"
    >
      <h2 id={`${id}-title`} className="sr-only">
        {t('Avis clients')}
      </h2>
      <div className="max-w-content mx-auto flex flex-col gap-16 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-12 lg:max-w-[661px] lg:flex-1 lg:gap-20">
          <figure
            className="flex touch-pan-y flex-col gap-8"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <div className="flex items-center justify-between gap-3 sm:gap-6">
              <figcaption className="flex min-w-0 flex-col">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-montserrat text-body-lg font-semibold text-gray-900">
                    {t('Avis Planity')}
                  </span>
                  <RatingStars count={Math.round(featured.rating)} />
                  <span className="sr-only">
                    {t('{rating} sur 5', {
                      rating: String(featured.rating).replace(
                        '.',
                        t.locale === 'en' ? '.' : ','
                      ),
                    })}
                  </span>
                </span>
                <span
                  key={current}
                  className="font-montserrat text-body fade-in text-gray-800"
                >
                  {formatDate(featured.date)}
                </span>
              </figcaption>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label={t('Avis précédent')}
                  className={arrowButton}
                >
                  <Arrow back />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label={t('Avis suivant')}
                  className={arrowButton}
                >
                  <Arrow />
                </button>
              </div>
            </div>
            {/* The new review slides in while the previous one slides out,
                both in the same grid cell (globals.css). The invisible copies
                of every review hold the cell at the tallest one (divs, so
                HomeMotion's paragraph reveal leaves them alone). */}
            <div className="relative grid">
              {items.map((review, index) => (
                <div
                  key={`size-${index}`}
                  aria-hidden
                  className={`${QUOTE} ${quoteSize(review.quote)} invisible`}
                >
                  {quoted(locale, review.quote)}
                </div>
              ))}
              {leaving && leaving.index !== current ? (
                <blockquote
                  lang={items[leaving.index].lang}
                  key={`out-${leaving.index}`}
                  aria-hidden
                  className={`slide-out-${leaving.side} ${QUOTE} ${quoteSize(items[leaving.index].quote)} pointer-events-none self-start`}
                >
                  {quoted(locale, items[leaving.index].quote)}
                </blockquote>
              ) : null}
              <blockquote
                lang={featured.lang}
                key={current}
                ref={quoteRef}
                aria-live={running ? 'off' : 'polite'}
                className={`slide-${direction} ${QUOTE} ${quoteSize(featured.quote)} self-start`}
              >
                {quoted(locale, featured.quote)}
              </blockquote>
              {clamped ? (
                <button
                  type="button"
                  onClick={() => {
                    setStopped(true);
                    setReading(true);
                  }}
                  className="font-montserrat text-body text-secondary-900 hover:text-third-200 focus-visible:outline-third-200 from-secondary-100/0 via-secondary-100 to-secondary-100 absolute right-0 bottom-0 bg-gradient-to-r from-0% via-30% pl-16 font-semibold underline underline-offset-4 focus-visible:outline-2"
                >
                  {t('Lire la suite')}
                </button>
              ) : null}
            </div>
          </figure>

          <PlanityBadge />
        </div>

        {/* Mobile mock-up: only the featured review. */}
        {/* data-motion="self": the items slide in by themselves (CSS);
            HomeMotion must not animate them too — its reveal read their
            opacity during the CSS delay (0) and left them invisible until
            the first change. */}
        <ul
          data-motion="self"
          className="hidden flex-col gap-10 lg:flex lg:w-[554px] lg:shrink-0"
        >
          {following.map(({ index: key, review }, index) => (
            <li
              key={key}
              style={{ animationDelay: `${0.25 + index * 0.12}s` }}
              className={`slide-${direction} flex flex-col gap-8 ${index ? 'border-t border-black/7 pt-10' : ''}`}
            >
              <RatingStars count={Math.round(review.rating)} />
              {/* Whole review, always as tall as the longest one: every
                  review sits invisibly in the same grid cell. */}
              <div className="font-montserrat text-body-lg grid text-gray-900">
                {items.map((other, otherIndex) => (
                  <p
                    key={otherIndex}
                    aria-hidden
                    className="invisible [grid-area:1/1]"
                  >
                    {quoted(locale, other.quote)}
                  </p>
                ))}
                <blockquote lang={review.lang} className="[grid-area:1/1]">
                  {quoted(locale, review.quote)}
                </blockquote>
              </div>
              <p className="font-montserrat text-body-lg font-semibold text-gray-900">
                {formatDate(review.date)}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <AccountDialog
        open={reading}
        title={t('Avis Planity')}
        closeLabel={t('Fermer')}
        onClose={() => setReading(false)}
      >
        <div className="flex flex-col gap-3">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <RatingStars count={Math.round(featured.rating)} />
            <span className="text-body-sm text-gray-800">
              {formatDate(featured.date)}
            </span>
          </p>
          <blockquote
            lang={featured.lang}
            className="font-faustina text-secondary-900 text-2xl leading-[1.25] font-light italic"
          >
            {quoted(locale, featured.quote)}
          </blockquote>
        </div>
      </AccountDialog>
    </section>
  );
}
