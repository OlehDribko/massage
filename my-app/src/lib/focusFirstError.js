/*
 * After a refused submit (checks of the form or an answer of the server),
 * the screen moves to the first error so the visitor or the admin sees
 * what to fix (owner's request 2026-12-10, client forms 2026-12-17).
 *
 * An error is, in page order: a field marked aria-invalid="true", a
 * role="alert" block, or a message marked data-form-error (Notice and
 * StatusMessage in their error tone, often inside a role="status" region).
 * Empty alert regions kept in the page are skipped.
 *
 * Pure part (`firstError`, `focusTarget`) tested with `node --test`;
 * `focusFirstError` waits two frames so the error rendered by the state
 * update is there.
 */

export const ERROR_SELECTOR =
  '[aria-invalid="true"], [role="alert"], [data-form-error]';
const FIELD = '[aria-invalid="true"]';
const FOCUSABLE = 'input, select, textarea, button, a[href]';

/** The first error element inside `root` (or null); empty alerts are skipped. */
export function firstError(root) {
  const found = root?.querySelectorAll?.(ERROR_SELECTOR) ?? [];
  for (const element of found) {
    if (element.matches?.(FIELD) || element.textContent?.trim()) return element;
  }
  return null;
}

/** The element to focus for an error: itself if focusable, else its first focusable child. */
export function focusTarget(element) {
  if (!element) return null;
  if (element.matches?.(FOCUSABLE)) return element;
  return element.querySelector?.(FOCUSABLE) ?? null;
}

/**
 * Scrolls to the first error of `root` (an element or a ref to it) and
 * focuses it. Smooth unless reduced motion is asked for. Nothing happens
 * when there is no error.
 */
export function focusFirstError(root) {
  if (typeof window === 'undefined') return;
  const run = () => {
    const element = firstError(root?.current ?? root);
    if (!element) return;
    const reduce = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    // Centred: clear of the sticky header and of a save bar below.
    element.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'center',
    });
    focusTarget(element)?.focus({ preventScroll: true });
  };
  window.requestAnimationFrame(() => window.requestAnimationFrame(run));
}
