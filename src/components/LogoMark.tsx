interface LogoProps {
  size?: number;
}

export function LogoMark({ size = 34 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-[0_0_18px_rgba(59,130,246,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="otc-blue" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="55%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="otc-gloss" x1="0" y1="0" x2="0" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="white" stopOpacity="0.28" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="11" fill="url(#otc-blue)" />
      <rect x="2" y="2" width="36" height="18" rx="11" fill="url(#otc-gloss)" />
      <rect
        x="2.75"
        y="2.75"
        width="34.5"
        height="34.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <path
        d="M9.5 21H13.5L16.5 15.5L19.5 24.5L23.5 17.5L30.5 13.5"
        stroke="white"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="30.5" cy="13.5" r="2.2" fill="#ffffff" />
    </svg>
  );
}
