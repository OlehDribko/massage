import { cloneElement } from 'react';

/*
 * Figma « Booking / Success check » (976:4753): 96 × 96, black and white,
 * no fill — circle 64 (2 px secondary-900 line), tick 32, and for the
 * animation a wave and ten confetti (the « Burst » frame). Played once by
 * the `success-*` classes of globals.css; the « Static » frame with
 * reduced motion.
 */

const INK = '#1C1914';

// Theme « On dark » (gift card panel): circle and tick white, confetti
// white / gray-100 / gray-200 and one gold.
const ON_DARK = {
  [INK]: '#FDFDFD',
  '#636363': '#B7B4B0',
  '#B7B4B0': '#B7B4B0',
  '#868686': '#868686',
};
const GOLD_CONFETTI = 2;

// Confetti of the « Burst » frame (Figma coordinates, the group is moved
// so the circle centre is at 48 × 48) and the way back to that centre.
const CONFETTI = [
  {
    from: [39.5, 33.5],
    shape: <circle cx="13.1341" cy="23.5" r="3.5" fill={INK} />,
  },
  {
    from: [-41, 36],
    shape: (
      <path
        d="M93.6341 16L95.0484 19.5858L98.6341 21L95.0484 22.4142L93.6341 26L92.2199 22.4142L88.6341 21L92.2199 19.5858L93.6341 16Z"
        fill="#B7B4B0"
      />
    ),
  },
  {
    from: [48.2, -2.4],
    shape: (
      <rect
        x="-0.365859"
        y="57"
        width="6"
        height="9"
        rx="1"
        transform="rotate(-30 -0.365859 57)"
        fill="#636363"
      />
    ),
  },
  {
    from: [-48.5, -0.5],
    shape: <circle cx="101.134" cy="57.5" r="3.5" fill="#868686" />,
  },
  {
    from: [26, 46],
    shape: (
      <path
        d="M26.6341 6L28.0484 9.58579L31.6341 11L28.0484 12.4142L26.6341 16L25.2199 12.4142L21.6341 11L25.2199 9.58579L26.6341 6Z"
        fill={INK}
      />
    ),
  },
  {
    from: [-23.9, 50.6],
    shape: (
      <rect
        x="71.6341"
        y="4"
        width="6"
        height="9"
        rx="1"
        transform="rotate(-30 71.6341 4)"
        fill="#636363"
      />
    ),
  },
  {
    from: [43.5, -28.5],
    shape: <circle cx="9.13414" cy="85.5" r="3.5" fill="#B7B4B0" />,
  },
  {
    from: [-46, -32],
    shape: (
      <path
        d="M98.6341 84L100.048 87.5858L103.634 89L100.048 90.4142L98.6341 94L97.2199 90.4142L93.6341 89L97.2199 87.5858L98.6341 84Z"
        fill={INK}
      />
    ),
  },
  {
    from: [-0.5, 53.5],
    shape: <circle cx="53.1341" cy="3.5" r="3.5" fill="#868686" />,
  },
  {
    from: [8.2, -45.4],
    shape: (
      <rect
        x="39.6341"
        y="100"
        width="6"
        height="9"
        rx="1"
        transform="rotate(-30 39.6341 100)"
        fill={INK}
      />
    ),
  },
];

export default function SuccessCheck({ className = '', onDark = false }) {
  const ink = onDark ? ON_DARK[INK] : INK;
  const paint = (shape, index) => {
    if (!onDark) return shape;
    const fill =
      index === GOLD_CONFETTI ? '#CD984F' : ON_DARK[shape.props.fill];
    return cloneElement(shape, { fill });
  };
  return (
    <svg
      viewBox="0 0 96 96"
      width="96"
      height="96"
      fill="none"
      aria-hidden
      overflow="visible"
      className={`size-24 shrink-0 overflow-visible ${className}`}
    >
      <circle
        className="success-wave"
        cx="48"
        cy="48"
        r="39"
        stroke={ink}
        strokeWidth="2"
      />
      <g className="success-badge">
        <circle
          className="success-circle"
          cx="48"
          cy="48"
          r="31"
          stroke={ink}
          strokeWidth="2"
        />
        <path
          className="success-tick"
          d="M40.32 48.96L45.44 54.08L56 42.88"
          pathLength="1"
          stroke={ink}
          strokeWidth="2.56"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g className="success-confetti" transform="translate(-4.6341 -9)">
        {CONFETTI.map(({ from, shape }, index) => (
          <g
            key={index}
            style={{ '--from-x': `${from[0]}px`, '--from-y': `${from[1]}px` }}
          >
            {paint(shape, index)}
          </g>
        ))}
      </g>
    </svg>
  );
}
