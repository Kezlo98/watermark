import { useId } from "react";

interface LogoMarkProps {
  className?: string;
}

/** Wave cut mark: fixed brand colours so it reads on dark and light surfaces. */
export function LogoMark({ className }: LogoMarkProps) {
  // Unique clip id per instance; duplicate ids would share the first clipPath
  const clipId = useId();
  return (
    <svg viewBox="0 0 48 56" fill="none" aria-hidden="true" className={className}>
      <defs>
        <clipPath id={clipId}>
          <path d="M24 3C24 3 6 23 6 35a18 18 0 0 0 36 0C42 23 24 3 24 3Z" />
        </clipPath>
      </defs>
      <path d="M24 3C24 3 6 23 6 35a18 18 0 0 0 36 0C42 23 24 3 24 3Z" fill="#E5608F" />
      <path
        d="M0 36c5-4 10-4 15 0s10 4 15 0 10-4 15 0 6 2 6 2V60H0Z"
        fill="#5AB0E8"
        clipPath={`url(#${clipId})`}
      />
    </svg>
  );
}
