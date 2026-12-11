/**
 * The save buttons of a long admin form. While there are unsaved changes
 * (`active`), the row sticks to the bottom of the screen so the admin can
 * save without scrolling down (owner's choice 2026-12-11: a bar at the
 * bottom, only with unsaved changes). It stays inside its form: once the
 * form's end is on screen the row is back in its place.
 *
 * `surface`: the row has no background of its own (plain buttons), so the
 * bar gets one; rows already drawn as a card only get the shadow.
 */
export default function StickyActions({
  active,
  surface = false,
  className = '',
  children,
}) {
  const stuck = active
    ? `sticky bottom-0 z-20 shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.35)] ${
        surface
          ? 'bg-cream/95 rounded-t-2xl border-t border-black/10 px-4 py-3 backdrop-blur-sm sm:px-5'
          : ''
      }`
    : '';
  return <div className={`${className} ${stuck}`.trim()}>{children}</div>;
}
