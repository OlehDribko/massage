'use client';

import { useEffect, useId, useRef } from 'react';

import SuccessCheck from '@/components/booking/SuccessCheck';
import PillButton from '@/components/ui/PillButton';

/**
 * Modal « it worked » after a setting was saved: the animated check of the
 * booking success page (played each time it opens), a title, a short text
 * and one button. Native <dialog>: focus stays inside, Escape closes, focus
 * goes back to the opener. `open` false renders nothing inside, so the
 * check plays again on the next opening.
 */
export default function SuccessDialog({
  open,
  title,
  children,
  closeLabel,
  onClose,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const handleCancel = (event) => {
      event.preventDefault();
      onCloseRef.current();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="rounded-card m-auto w-[min(30rem,calc(100vw-2rem))] max-w-none bg-white p-0 text-gray-900 shadow-xl backdrop:bg-[rgba(28,25,20,0.6)]"
    >
      {open ? (
        <div className="flex flex-col items-center gap-4 px-6 pt-6 pb-8 text-center sm:px-10 sm:pb-10">
          <SuccessCheck />
          <h2
            id={titleId}
            className="font-faustina text-secondary-900 text-[2rem] leading-[1.15] sm:text-[2.25rem]"
          >
            {title}
          </h2>
          {children ? (
            <div className="font-montserrat text-body text-gray-800">
              {children}
            </div>
          ) : null}
          <PillButton onClick={onClose} className="mt-2 min-w-[12rem]">
            {closeLabel}
          </PillButton>
        </div>
      ) : null}
    </dialog>
  );
}
