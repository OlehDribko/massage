// Figma « Status message » (929:1599): the result of a save. Success /
// Mail — gold frame, Error — red frame (radius 8, padding 12×16, 20 px
// icon, 16 px text); Note — a line without a frame (14 px).
const ICONS = {
  success: '/icons/account/check-circled.svg',
  error: '/icons/account/warning.svg',
  mail: '/icons/account/mail.svg',
  note: '/icons/account/info.svg',
};

const FRAMES = {
  success: 'border border-primary-200 rounded-lg px-4 py-3 items-center',
  mail: 'border border-primary-200 rounded-lg px-4 py-3 items-center',
  error: 'border border-error rounded-lg px-4 py-3 items-center',
  note: 'items-start',
};

export default function StatusMessage({
  type = 'success',
  children,
  className = '',
}) {
  const note = type === 'note';
  return (
    <div
      data-form-error={type === 'error' || undefined}
      className={`font-montserrat flex w-full ${note ? 'gap-2' : 'gap-3'} ${FRAMES[type]} ${className}`.trim()}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- 20 px Figma icon */}
      <img
        src={ICONS[type]}
        alt=""
        width={20}
        height={20}
        className="size-5 shrink-0"
      />
      <p
        className={`min-w-0 flex-1 leading-normal ${
          note
            ? 'text-body-sm text-gray-900'
            : `text-body tracking-[0.01em] ${type === 'error' ? 'text-error' : 'text-gray-900'}`
        }`}
      >
        {children}
      </p>
    </div>
  );
}
