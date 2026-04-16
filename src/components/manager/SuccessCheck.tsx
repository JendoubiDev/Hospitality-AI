"use client";

/**
 * Animated success checkmark.
 * Circle draws itself, then check draws inside.
 * Used after milestone completions (first booking, onboarding done, etc.)
 */
export function SuccessCheck({
  size = 64,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const strokeWidth = size > 48 ? 3 : 2;

  return (
    <div className={className}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 52 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Circle */}
        <circle
          cx="26"
          cy="26"
          r="23"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="text-primary animate-[draw-circle_0.4s_ease-out_forwards]"
          style={{
            strokeDasharray: 145,
            strokeDashoffset: 145,
          }}
        />
        {/* Check */}
        <path
          d="M15 27l7 7 15-15"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-primary animate-[draw-check_0.3s_ease-out_0.35s_forwards]"
          style={{
            strokeDasharray: 40,
            strokeDashoffset: 40,
          }}
        />
      </svg>
    </div>
  );
}
