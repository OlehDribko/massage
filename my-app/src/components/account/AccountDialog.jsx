'use client';

import { useEffect, useId, useRef } from 'react';

/**
 * Modal of the client area (Figma « Modal / Header » 929:1686 and the
 * « Модальні вікна » frames 933:2779): white, radius 24 (phone 20),
 * padding 32 (phone 24×20), at most 480 px, 96 px from the top, scrim
 * secondary-900 at 55 %. Title Faustina 30 (phone 26), text 16 px, actions
 * 28 px below.
 *
 * Native <dialog>: focus stays inside, the page is inert, Escape closes
 * (not while `busy`); focus returns to the opener.
 */
export default function AccountDialog({
  open,
  title,
  children,
  actions,
  busy = false,
  onClose,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => {
    onCloseRef.current = onClose;
    busyRef.current = busy;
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
      if (!busyRef.current) onCloseRef.current?.();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-busy={busy || undefined}
      className="font-montserrat mx-auto mt-24 mb-4 w-[min(480px,calc(100vw-2rem))] max-w-none rounded-[20px] bg-white px-5 py-6 text-gray-900 backdrop:bg-[rgba(28,25,20,0.55)] sm:rounded-3xl sm:p-8"
    >
      <h2
        id={titleId}
        className="font-faustina text-secondary-900 text-[1.625rem] leading-[1.15] font-normal sm:text-[1.875rem]"
      >
        {title}
      </h2>
      <div className="text-body pt-3 tracking-[0.01em] text-gray-900">
        {children}
      </div>
      {actions ? <div className="pt-7">{actions}</div> : null}
    </dialog>
  );
}
