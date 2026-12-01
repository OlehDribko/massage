'use client';

import { useEffect, useId, useRef, useState } from 'react';

import DatePicker from '@/components/ui/DatePicker';
import { useFormat, useT } from '@/i18n/client';

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden
      className="text-third-200 size-5 shrink-0"
    >
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

/**
 * A date shown as a pill button; a click opens the month calendar below
 * it. Escape or a click outside closes it; picking a date closes it too.
 * `wide`: the button fills its column, taller, its content centred (a
 * period « Du / Au » side by side); the calendar opens centred under it.
 */
export default function DateField({
  value,
  onChange,
  today,
  min,
  max,
  label,
  variant = 'pill',
  invalid = false,
  describedBy,
  buttonId,
  wide = false,
}) {
  const t = useT();
  const { formatLocalDate } = useFormat();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={`relative ${variant === 'title' ? '' : wide ? 'w-full' : 'w-full sm:w-auto'}`}
    >
      {variant === 'title' ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={t('{label} : {date} — changer de date', {
            label,
            date: value ? formatLocalDate(value, { year: true }) : '',
          })}
          onClick={() => setOpen((current) => !current)}
          className="font-faustina text-third-900 hover:text-third-200 focus-visible:outline-third-200 flex min-w-0 items-center gap-1.5 rounded-xl px-1 text-[1.5rem] leading-tight transition-colors focus-visible:outline-2 sm:gap-2 sm:px-2 sm:text-[2.125rem]"
        >
          <span className="first-letter:uppercase">
            {value ? formatLocalDate(value) : t('Choisir')}
          </span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
            className={`text-third-200 size-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      ) : (
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-describedby={describedBy}
          onClick={() => setOpen((current) => !current)}
          className={`rounded-pill font-montserrat text-body hover:border-third-200 focus-visible:outline-third-200 flex w-full items-center border bg-white text-gray-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${wide ? 'min-h-16 justify-center gap-4 px-6 py-3 text-center' : 'min-h-12 gap-3 px-5 text-left sm:w-auto'} ${invalid ? 'border-error' : 'border-black/15'}`}
        >
          <CalendarIcon />
          <span
            className={`flex flex-col leading-tight ${wide ? 'items-center gap-1' : ''}`}
          >
            <span className="text-label-sm font-medium text-gray-800 uppercase">
              {label}
            </span>
            <span
              className={`font-medium first-letter:uppercase ${wide ? 'text-[1.125rem]' : ''}`}
            >
              {value ? formatLocalDate(value, { year: true }) : t('Choisir')}
            </span>
          </span>
        </button>
      )}
      {open ? (
        <div
          id={panelId}
          className={`absolute top-full z-30 mt-2 w-[min(24rem,calc(100vw-2rem))] shadow-xl [&>div]:max-w-none ${wide ? 'left-1/2 -translate-x-1/2' : 'left-0'}`}
        >
          <DatePicker
            value={value}
            today={today}
            min={min}
            max={max}
            label={label}
            onChange={(date) => {
              onChange(date);
              setOpen(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
