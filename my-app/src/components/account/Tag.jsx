/**
 * Figma « Tag » (929:1573): white, secondary-200 line, radius 8, 22 px
 * high, 11 px caps. `dot`: the gold « Status dot » before the text
 * (« Заплановано » on the confirmation card, 976:4756).
 */
export default function Tag({ dot = false, children }) {
  return (
    <span className="border-secondary-200 font-montserrat inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-lg border bg-white px-2 text-[0.6875rem] leading-normal font-semibold tracking-[0.06em] whitespace-nowrap text-gray-900 uppercase">
      {dot ? (
        <span aria-hidden className="bg-primary-200 size-1.5 rounded-full" />
      ) : null}
      {children}
    </span>
  );
}
