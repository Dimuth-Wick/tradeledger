import { useId } from "react";

/** Small two-tone pictures for the top menu, one per page. Drawn here (no
 *  image files) so they stay sharp and follow the theme. */
export default function TabIcon({ page }: { page: string }) {
  const id = useId();
  const warm = `${id}-warm`;
  const cool = `${id}-cool`;
  return (
    <svg
      className="tab-icon"
      viewBox="0 0 32 32"
      width="26"
      height="26"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={warm} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffc24a" />
          <stop offset="1" stopColor="#ff6a1a" />
        </linearGradient>
        <linearGradient id={cool} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7cc4ff" />
          <stop offset="1" stopColor="#2f6fe0" />
        </linearGradient>
      </defs>
      {draw(page, `url(#${warm})`, `url(#${cool})`)}
    </svg>
  );
}

function draw(page: string, warm: string, cool: string) {
  switch (page) {
    case "dashboard":
      return (
        <>
          <rect x="4" y="4" width="11" height="14" rx="3" fill={warm} />
          <rect x="17" y="4" width="11" height="8" rx="3" fill={cool} />
          <rect x="4" y="20" width="11" height="8" rx="3" fill={cool} />
          <rect x="17" y="14" width="11" height="14" rx="3" fill={warm} />
        </>
      );
    case "calendar":
      return (
        <>
          <rect x="4" y="7" width="24" height="21" rx="4" fill={cool} />
          <rect x="4" y="7" width="24" height="7" rx="3" fill={warm} />
          <rect x="9" y="3.5" width="3" height="7" rx="1.5" fill="#5b4a3a" />
          <rect x="20" y="3.5" width="3" height="7" rx="1.5" fill="#5b4a3a" />
          <g fill="#ffffff" opacity="0.9">
            <rect x="8" y="17" width="4" height="3.5" rx="1" />
            <rect x="14" y="17" width="4" height="3.5" rx="1" />
            <rect x="20" y="17" width="4" height="3.5" rx="1" />
            <rect x="8" y="22.5" width="4" height="3.5" rx="1" />
            <rect x="14" y="22.5" width="4" height="3.5" rx="1" />
          </g>
        </>
      );
    case "trades":
      return (
        <>
          <line
            x1="9"
            y1="5"
            x2="9"
            y2="27"
            stroke="#3a8a5c"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect x="5.5" y="10" width="7" height="12" rx="2" fill="#2fbf71" />
          <line
            x1="22"
            y1="4"
            x2="22"
            y2="24"
            stroke="#c4473f"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect x="18.5" y="8" width="7" height="11" rx="2" fill={warm} />
        </>
      );
    case "reports":
      return (
        <>
          <rect x="4" y="16" width="6" height="12" rx="2" fill={cool} />
          <rect x="13" y="9" width="6" height="19" rx="2" fill={warm} />
          <rect x="22" y="4" width="6" height="24" rx="2" fill={cool} />
        </>
      );
    case "import":
      return (
        <>
          <path
            d="M4 18h6l2 4h8l2-4h6v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"
            fill={cool}
          />
          <path
            d="M16 3v13m0 0l-5-5m5 5l5-5"
            fill="none"
            stroke={warm}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case "playbooks":
      return (
        <>
          <path d="M16 8c-3-2-7-3-12-3v20c5 0 9 1 12 3z" fill={cool} />
          <path d="M16 8c3-2 7-3 12-3v20c-5 0-9 1-12 3z" fill={warm} />
          <path d="M16 8v20" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
        </>
      );
    case "settings":
      return (
        <>
          <path
            d="M13.6 3h4.8l.7 3.4 2.6 1.1 2.9-1.9 3.4 3.4-1.9 2.9 1.1 2.6 3.4.7v4.8l-3.4.7-1.1 2.6 1.9 2.9-3.4 3.4-2.9-1.9-2.6 1.1-.7 3.4h-4.8l-.7-3.4-2.6-1.1-2.9 1.9-3.4-3.4 1.9-2.9-1.1-2.6L3 18.4v-4.8l3.4-.7 1.1-2.6-1.9-2.9 3.4-3.4 2.9 1.9 2.6-1.1z"
            fill={cool}
          />
          <circle cx="16" cy="16" r="4.6" fill={warm} />
        </>
      );
    default:
      return <circle cx="16" cy="16" r="10" fill={warm} />;
  }
}
