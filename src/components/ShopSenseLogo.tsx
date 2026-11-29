import { useId } from 'react';

export function ShopSenseLogo({ size = 38 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ss-bg-${uid}`;
  const goldId = `ss-gold-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="52%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id={goldId} x1="14" y1="14" x2="31" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Rounded squircle emblem with subtle luminous rim */}
      <rect x="2" y="2" width="40" height="40" rx="12" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="38.5"
        height="38.5"
        rx="11.25"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1.5"
      />

      {/* Stylized modern retail awning / roof */}
      <path
        d="M11 16.5C11 15.67 11.45 14.91 12.18 14.51L20.88 9.7C21.58 9.31 22.42 9.31 23.12 9.7L31.82 14.51C32.55 14.91 33 15.67 33 16.5V30.5C33 31.88 31.88 33 30.5 33H13.5C12.12 33 11 31.88 11 30.5V16.5Z"
        fill="rgba(255,255,255,0.08)"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Smart stock pulse / upward trend line */}
      <path
        d="M15.5 26L19.5 22L22.5 24.5L28 18.5"
        stroke={`url(#${goldId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="28" cy="18.5" r="2" fill="#fde68a" />

      {/* AI Sparkle star top-right */}
      <path
        d="M34.5 8.5L35.3 10.7L37.5 11.5L35.3 12.3L34.5 14.5L33.7 12.3L31.5 11.5L33.7 10.7L34.5 8.5Z"
        fill="#fbbf24"
      />
    </svg>
  );
}
