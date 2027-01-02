/**
 * FoodGenie brand marks, drawn from the real logo
 * (public/images/assets/logo.png): the four-point sparkle inside the
 * wordmark's o's and on the i, and the smile-with-tongue under "Genie".
 * Decorative only — always aria-hidden.
 */

export function SparkleMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 0c.9 6.8 4.3 10.2 12 12-7.7 1.8-11.1 5.2-12 12-.9-6.8-4.3-10.2-12-12C7.7 10.2 11.1 6.8 12 0Z" />
    </svg>
  );
}

export function SmileMark({ className = "h-8 w-24" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      {/* smile arc */}
      <path d="M14 10 Q80 62 146 10" />
      {/* cheek ticks */}
      <path d="M8 22 L20 6" />
      <path d="M152 22 L140 6" />
      {/* tongue */}
      <path d="M88 44 Q92 62 108 60 Q122 58 118 40" />
      <path d="M103 46 L105 56" />
    </svg>
  );
}
