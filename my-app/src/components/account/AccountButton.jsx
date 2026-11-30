'use client';

import { Link } from '@/i18n/client';

// Buttons of the client area (Figma « Button / Light » 929:1641 and the
// gold DS button, 48 px): 14 px caps, pill, at least 248 px on tablet and
// desktop, the full width on a phone (mobile frames 931:2161).
// - gold: primary/200 on black text; disabled = 45 % opacity;
// - outline: gray-900 line and text;
// - dark: secondary-900 fill, white text;
// - danger: underlined error-coloured text link (16 px, 600).
// `busy` shows the DS loader before the label (« Gold Busy », 962:4001).
const BASE =
  'font-montserrat inline-flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-pill border px-8 text-[0.875rem] leading-normal font-medium tracking-[0.05em] whitespace-nowrap uppercase transition-[color,background-color,border-color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed motion-reduce:transition-none';

const STYLES = {
  gold: 'border-transparent bg-primary-200 text-on-gold hover:border-[#f3bb78] disabled:opacity-45 disabled:hover:border-transparent focus-visible:outline-primary-200',
  outline:
    'border-gray-900 text-gray-900 hover:border-third-200 hover:text-third-200 disabled:opacity-50 disabled:hover:border-gray-900 disabled:hover:text-gray-900 focus-visible:outline-gray-900',
  dark: 'border-secondary-900 bg-secondary-900 text-white hover:bg-gray-900 disabled:opacity-50 focus-visible:outline-secondary-900',
};

const DANGER =
  'font-montserrat text-error inline-flex min-h-11 items-center justify-center text-base leading-normal font-semibold tracking-[0.01em] underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error disabled:opacity-50';

/**
 * Two buttons side by side in a 480 px dialog: equal halves, a long label
 * (French « UN AUTRE MASSAGE ») wraps to a second line instead of pushing
 * the button out of the dialog. Use with `wide={false}` in a
 * `grid sm:grid-cols-2` row.
 */
export const DIALOG_PAIR =
  'h-auto! min-h-12 w-full min-w-0 px-4 py-2.5 text-center whitespace-normal!';

export function Spinner() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 16 px DS loader
    <img
      src="/icons/account/loader.svg"
      alt=""
      width={16}
      height={16}
      className="size-4 animate-spin motion-reduce:animate-none"
    />
  );
}

export default function AccountButton({
  variant = 'gold',
  busy = false,
  wide = true,
  href,
  className = '',
  children,
  ...props
}) {
  const classes =
    variant === 'danger'
      ? `${DANGER} ${className}`
      : `${BASE} ${STYLES[variant]} ${wide ? 'w-full sm:w-auto sm:min-w-[248px]' : ''} ${className}`;
  const content = (
    <>
      {busy ? <Spinner /> : null}
      {children}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={classes.trim()} {...props}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      className={classes.trim()}
      {...props}
    >
      {content}
    </button>
  );
}
