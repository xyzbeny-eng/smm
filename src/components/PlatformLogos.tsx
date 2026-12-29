import React from 'react';
import { Platform } from '../types';

interface PlatformIconProps {
  platform: Platform | string;
  className?: string;
  size?: number;
}

export const PlatformIcon: React.FC<PlatformIconProps> = ({
  platform,
  className = 'w-5 h-5',
  size,
}) => {
  const p = platform.toLowerCase();

  const customStyle = size ? { width: `${size}px`, height: `${size}px` } : {};

  switch (p) {
    case 'instagram':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <radialGradient
            id="igGrad"
            cx="0.3"
            cy="0.9"
            r="1"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="15%" stopColor="#fdf497" />
            <stop offset="45%" stopColor="#fd5949" />
            <stop offset="60%" stopColor="#d6249f" />
            <stop offset="100%" stopColor="#285AEB" />
          </radialGradient>
          <rect width="24" height="24" rx="6" fill="url(#igGrad)" />
          {/* Outer camera border */}
          <rect x="5" y="5" width="14" height="14" rx="4.2" stroke="white" strokeWidth="1.5" />
          {/* Camera lens */}
          <circle cx="12" cy="12" r="3.2" stroke="white" strokeWidth="1.5" />
          {/* Flash dot */}
          <circle cx="15.8" cy="8.2" r="0.9" fill="white" />
        </svg>
      );

    case 'tiktok':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#010101" />
          <path
            d="M16.6 8.2C15.4 7.4 14.6 6.1 14.5 4.5H12.2V15C12.2 16.5 10.9 17.7 9.4 17.7C7.9 17.7 6.6 16.4 6.6 14.9C6.6 13.4 7.9 12.1 9.4 12.1C9.8 12.1 10.2 12.2 10.6 12.4V9.9C10.2 9.8 9.8 9.8 9.4 9.8C6.6 9.8 4.3 12.1 4.3 14.9C4.3 17.7 6.6 20 9.4 20C12.2 20 14.5 17.7 14.5 14.9V9.5C15.7 10.3 17.1 10.8 18.6 10.9V8.5C17.9 8.5 17.2 8.4 16.6 8.2Z"
            fill="#25F4EE"
          />
          <path
            d="M16.1 7.7C14.9 6.9 14.1 5.6 14 4H11.7V14.5C11.7 16 10.4 17.2 8.9 17.2C7.4 17.2 6.1 15.9 6.1 14.4C6.1 12.9 7.4 11.6 8.9 11.6C9.3 11.6 9.7 11.7 10.1 11.9V9.4C9.7 9.3 9.3 9.3 8.9 9.3C6.1 9.3 3.8 11.6 3.8 14.4C3.8 17.2 6.1 19.5 8.9 19.5C11.7 19.5 14 17.2 14 14.4V9C15.2 9.8 16.6 10.3 18.1 10.4V8C17.4 8 16.7 7.9 16.1 7.7Z"
            fill="#FE2C55"
          />
          <path
            d="M16.3 7.9C15.1 7.1 14.3 5.8 14.2 4.2H11.9V14.7C11.9 16.2 10.6 17.4 9.1 17.4C7.6 17.4 6.3 16.1 6.3 14.6C6.3 13.1 7.6 11.8 9.1 11.8C9.5 11.8 9.9 11.9 10.3 12.1V9.6C9.9 9.5 9.5 9.5 9.1 9.5C6.3 9.5 4 11.8 4 14.6C4 17.4 6.3 19.7 9.1 19.7C11.9 19.7 14.2 17.4 14.2 14.6V9.2C15.4 10 16.8 10.5 18.3 10.6V8.2C17.6 8.2 16.9 8.1 16.3 7.9Z"
            fill="white"
          />
        </svg>
      );

    case 'youtube':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#FF0000" />
          <path d="M10 8.5L15.5 12L10 15.5V8.5Z" fill="white" />
        </svg>
      );

    case 'facebook':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#1877F2" />
          <path
            d="M15.5 12H13V20H9.5V12H8V9.2H9.5V7.4C9.5 5.7 10.4 4.5 12.4 4.5C13.4 4.5 14.3 4.6 14.3 4.6V6.6H13.3C12.4 6.6 12.1 7.1 12.1 7.8V9.2H15.2L15.5 12Z"
            fill="white"
          />
        </svg>
      );

    case 'telegram':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#24A1DE" />
          <path
            d="M18.2 6.4L4.8 11.5C3.9 11.9 3.9 12.4 4.6 12.6L8 13.7L15.9 8.7C16.3 8.4 16.7 8.6 16.4 8.9L10 14.7L9.8 17.6C10.2 17.6 10.4 17.4 10.6 17.2L12.5 15.4L16.4 18.3C17.1 18.7 17.6 18.5 17.8 17.6L20.4 7.6C20.7 6.4 19.8 5.8 18.2 6.4Z"
            fill="white"
          />
        </svg>
      );

    case 'twitter':
    case 'x':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#000000" />
          <path
            d="M14.2 10.8L18.8 5.5H17.7L13.7 10.1L10.5 5.5H6.8L11.7 12.5L6.8 18.2H7.9L12.2 13.2L15.6 18.2H19.3L14.2 10.8ZM12.7 12.6L12.2 11.9L8.3 6.3H10L13.2 10.8L13.7 11.5L17.8 17.4H16.1L12.7 12.6Z"
            fill="white"
          />
        </svg>
      );

    case 'spotify':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#1DB954" />
          <path
            d="M12 4C7.6 4 4 7.6 4 12C4 16.4 7.6 20 12 20C16.4 20 20 16.4 20 12C20 7.6 16.4 4 12 4ZM15.6 15.5C15.4 15.8 15 15.9 14.7 15.7C12.5 14.3 9.6 14 6.2 14.8C5.9 14.9 5.5 14.7 5.4 14.3C5.3 14 5.5 13.6 5.9 13.5C9.6 12.6 12.9 13 15.4 14.5C15.7 14.7 15.8 15.2 15.6 15.5ZM16.8 12.8C16.5 13.2 16 13.3 15.6 13.1C13 11.5 9 11 6.1 11.9C5.7 12 5.2 11.8 5.1 11.3C5 10.9 5.2 10.4 5.7 10.3C9.1 9.3 13.5 9.8 16.5 11.7C16.9 11.9 17 12.4 16.8 12.8ZM16.9 10C13.8 8.1 8.5 8 5.4 8.9C4.9 9.1 4.3 8.8 4.2 8.3C4 7.8 4.3 7.2 4.8 7.1C8.4 6 14.3 6.2 17.9 8.3C18.4 8.6 18.5 9.2 18.2 9.7C17.9 10.1 17.3 10.2 16.9 10Z"
            fill="white"
          />
        </svg>
      );

    case 'twitch':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#9146FF" />
          <path
            d="M5.5 4L4.5 6.5V17.5H8.5V20H11L13.5 17.5H16.5L20 14V4H5.5ZM18.5 13L16 15.5H12.5L10 18V15.5H7V5.5H18.5V13ZM15.5 8H14V12H15.5V8ZM12 8H10.5V12H12V8Z"
            fill="white"
          />
        </svg>
      );

    case 'discord':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#5865F2" />
          <path
            d="M17.8 7.2c-.7-.3-1.5-.5-2.3-.6-.1.1-.2.4-.3.6-.9-.1-1.7-.1-2.6 0-.1-.2-.2-.5-.3-.6-.8.1-1.6.3-2.3.6-1.5 2.2-1.9 4.3-1.7 6.4 1 1 2 1.4 3 1.6l.6-.7c-.6-.2-1.2-.5-1.7-1 .1.1.2.2.3.2.6.3 1.2.5 1.9.6.5.1 1.1.1 1.6 0 .7-.1 1.3-.3 1.9-.6.1-.1.2-.2.3-.2-.5.5-1.1.8-1.7 1l.6.7c1-.2 2-.6 3-1.6.2-2.1-.2-4.2-1.7-6.4zm-6.8 5.4c-.6 0-1-.5-1-1.1s.4-1.1 1-1.1c.6 0 1 .5 1 1.1-.1.6-.5 1.1-1 1.1zm3.8 0c-.6 0-1-.5-1-1.1s.4-1.1 1-1.1c.6 0 1 .5 1 1.1 0 .6-.4 1.1-1 1.1z"
            fill="white"
          />
        </svg>
      );

    case 'shopee':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#EE4D2D" />
          <path
            d="M17.5 9h-2.2V7.5C15.3 5.6 13.8 4 12 4s-3.3 1.6-3.3 3.5V9H6.5c-.6 0-1 .4-1 1l1 9c.1 1 1 1.8 2 1.8h11c1 0 1.9-.8 2-1.8l1-9c0-.6-.4-1-1-1zm-7.8-1.5c0-1.1.9-2 2-2s2 .9 2 2V9h-4V7.5zm4.8 6c0 1.8-1.1 2.5-2.5 2.5s-2.5-.7-2.5-2.5c0-.6.4-1 1-1s1 .4 1 1c0 .4.2.5.5.5s.5-.1.5-.5c0-.9-.7-1.5-1.5-1.5-.6 0-1-.4-1-1s.4-1 1-1c1.4 0 2.5.8 2.5 2.5z"
            fill="white"
          />
        </svg>
      );

    case 'lazada':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#10153B" />
          <path
            d="M12 5.5s-4.5 4.1-4.5 6.8c0 2.2 1.8 4 4.5 4s4.5-1.8 4.5-4c0-2.7-4.5-6.8-4.5-6.8zm-2.2 6.8c0-1.2 2.2-3.8 2.2-3.8s2.2 2.6 2.2 3.8c0 1.1-.9 2-2.2 2s-2.2-.9-2.2-2z"
            fill="#FF2C55"
          />
          <path
            d="M12 7.5s-2.5 2.4-2.5 4.3c0 1.2 1.1 2.2 2.5 2.2s2.5-1 2.5-2.2c0-1.9-2.5-4.3-2.5-4.3z"
            fill="#F96326"
          />
        </svg>
      );

    case 'kick':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#111111" />
          <path
            d="M7 6h3v3h1.5V7.5H13v3h1.5v3H13v3h-1.5V15H10v3H7V6zm9.5 4.5h1.5v3h-1.5v-3z"
            fill="#53FC18"
          />
        </svg>
      );

    case 'rumble':
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#85B72C" />
          <path
            d="M12 6.5l4 4.5h-3v6.5h-2v-6.5H8l4-4.5z"
            fill="white"
          />
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 24 24"
          className={className}
          style={customStyle}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="6" fill="#3B82F6" />
          <circle cx="12" cy="12" r="5" stroke="white" strokeWidth="1.5" fill="none" />
          <path d="M12 7V17M7 12H17" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
};
