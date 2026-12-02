/**
 * Rounded field of the site (UI kit « INPUTS extra », as the newsletter
 * e-mail): white pill, soft border, the unit (€ / %) inside on the right;
 * a small caps label above, the error below.
 */
export default function PillField({
  id,
  label,
  unit,
  error,
  hint,
  center = false,
  className = '',
  ...inputProps
}) {
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
      <label
        htmlFor={id}
        className="font-montserrat text-label-sm font-medium tracking-[0.08em] text-gray-800 uppercase"
      >
        {label}
      </label>
      <div
        className={`focus-within:outline-third-200 flex h-12 items-center gap-2 rounded-full border bg-white px-5 focus-within:outline-2 focus-within:outline-offset-1 ${
          error ? 'border-error' : 'border-black/15'
        } ${inputProps.disabled ? 'bg-black/[0.03]' : ''}`}
      >
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`font-montserrat min-w-0 flex-1 bg-transparent text-base font-medium tracking-[0.01em] placeholder:text-gray-100 focus:outline-none disabled:opacity-60 ${
            center ? 'text-center' : ''
          } ${error ? 'text-error' : 'text-gray-900'}`}
          {...inputProps}
        />
        {unit ? (
          <span aria-hidden className="font-montserrat text-base text-gray-800">
            {unit}
          </span>
        ) : null}
      </div>
      {message ? (
        <p
          id={messageId}
          className={`font-montserrat text-body-sm ${error ? 'text-error' : 'text-gray-800'}`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
