/** Two lines of a diff trading places: one leaves, one arrives. */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 6.5h3.2c5.4 0 6.2 11 11.6 11H21"
        stroke="var(--del)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M3 17.5h3.2c5.4 0 6.2-11 11.6-11H21"
        stroke="var(--bg)"
        strokeWidth="6.5"
      />
      <path
        d="M3 17.5h3.2c5.4 0 6.2-11 11.6-11H21"
        stroke="var(--add)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
