import React from 'react';

interface ScreenshotFrameIconProps {
  size?: number;
  className?: string;
}

/**
 * Viewfinder-framed solid camera icon matching the user's screenshot icon style.
 */
export const ScreenshotFrameIcon: React.FC<ScreenshotFrameIconProps> = ({
  size = 16,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* 4 rounded corner viewfinder brackets */}
    <path
      d="M3 7.5V4.6C3 3.72 3.72 3 4.6 3H7.5M16.5 3H19.4C20.28 3 21 3.72 21 4.6V7.5M21 16.5V19.4C21 20.28 20.28 21 19.4 21H16.5M7.5 21H4.6C3.72 21 3 20.28 3 19.4V16.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Shutter bump + camera body with circular lens cutout (evenodd, non-overlapping silhouette) */}
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M6.8 8.5V7.75C6.8 7.34 7.14 7 7.55 7H8.05C8.46 7 8.8 7.34 8.8 7.75V8.5H9.25L9.95 7.2C10.17 6.8 10.58 6.55 11.04 6.55H12.96C13.42 6.55 13.83 6.8 14.05 7.2L14.75 8.5H16.6C17.48 8.5 18.2 9.22 18.2 10.1V15.9C18.2 16.78 17.48 17.5 16.6 17.5H7.4C6.52 17.5 5.8 16.78 5.8 15.9V10.1C5.8 9.28 6.18 8.58 6.8 8.5ZM12 9.8C10.23 9.8 8.8 11.23 8.8 13C8.8 14.77 10.23 16.2 12 16.2C13.77 16.2 15.2 14.77 15.2 13C15.2 11.23 13.77 9.8 12 9.8Z"
      fill="currentColor"
    />
    {/* Inner filled lens dot */}
    <circle cx="12" cy="13" r="1.75" fill="currentColor" />
  </svg>
);
