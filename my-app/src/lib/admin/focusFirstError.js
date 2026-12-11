/*
 * After a refused submit (checks of the form or an answer of the server),
 * the screen moves to the first error so the admin sees what to fix
 * (owner's request 2026-12-10). The first error is the first field marked
 * aria-invalid="true" or the first role="alert" block, in page order.
 *
 * Pure part (`firstError`) tested with `node --test`; `focusFirstError`
 * waits two frames so the error rendered by the state update is there.
 */

export const ERROR_SELECTOR = '[aria-invalid="true"], [role="alert"]';
const FOCUSABLE = 'input, select, textarea, button, a[href]';

/** The first error element inside `root` (or null). */
export function firstError(root) {
  return root?.querySelector?.(ERROR_SELECTOR) ?? null;
}

/** The element to focus for an error: itself if focusable, else its first focusable child. */
export function focusTarget(element) {
  if (!element) return null;
  if (element.matches?.(FOCUSABLE)) return element;
  return element.querySelector?.(FOCUSABLE) ?? null;
}

/**
 * Scrolls to the first error of `root` (a form or section element, or a
 * ref to it) and focuses it. Smooth unless the visitor asked for reduced
 * motion. Nothing happens when there is no error.
 */
export function focusFirstError(root) {
  if (typeof window === 'undefined') return;
  const run = () => {
    const element = firstError(root?.current ?? root);
    if (!element) return;
    const reduce = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    // Centred: clear of the sticky header and of the save bar below.
    element.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'center',
    });
    focusTarget(element)?.focus({ preventScroll: true });
  };
  window.requestAnimationFrame(() => window.requestAnimationFrame(run));
}
