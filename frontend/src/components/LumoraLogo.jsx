export function LumoraLogo({ size = 22, showWordmark = true }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="2"
          y="3"
          width="20"
          height="18"
          rx="4"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M12 6.5V17.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M6.5 8.5H9.5M6.5 12H9.5M6.5 15.5H9.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="16.5" cy="12" r="2.2" fill="var(--accent)" />
      </svg>
      {showWordmark && (
        <span
          className="font-semibold tracking-tight text-base"
          style={{ color: 'var(--text-heading)' }}
        >
          LUMORA
        </span>
      )}
    </span>
  )
}
