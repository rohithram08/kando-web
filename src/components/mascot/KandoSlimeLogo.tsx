// src/components/mascot/KandoSlimeLogo.tsx
import React from 'react'

interface KandoSlimeLogoProps {
  size?: number | string
  className?: string
  animated?: boolean
  showBlossom?: boolean
}

export default function KandoSlimeLogo({
  size = 36,
  className = '',
  animated = false,
  showBlossom = false,
}: KandoSlimeLogoProps) {
  const pixelSize = typeof size === 'number' ? `${size}px` : size

  return (
    <div
      className={`inline-flex items-center justify-center select-none ${animated ? 'hover:scale-110 active:scale-95 transition-transform duration-200 cursor-pointer' : ''} ${className}`}
      style={{ width: pixelSize, height: pixelSize }}
      aria-label="Kando Slime Logo"
      role="img"
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-sm"
      >
        <defs>
          <linearGradient id="kandoLogoBodyGrad" x1="18" y1="16" x2="82" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="55%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
          <linearGradient id="kandoLogoEarInner" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fda4af" />
            <stop offset="100%" stopColor="#fb7185" />
          </linearGradient>
        </defs>

        {/* Soft Drop Shadow */}
        <ellipse cx="50" cy="92" rx="32" ry="4.5" fill="#0f172a" fillOpacity="0.2" />

        {/* Pointed Kitsune Ears */}
        <path d="M 23 44 L 15 11 L 42 27 Z" fill="url(#kandoLogoBodyGrad)" />
        <path d="M 24 38 L 19 18 L 36 28 Z" fill="url(#kandoLogoEarInner)" />
        <path d="M 77 44 L 85 11 L 58 27 Z" fill="url(#kandoLogoBodyGrad)" />
        <path d="M 76 38 L 81 18 L 64 28 Z" fill="url(#kandoLogoEarInner)" />

        {/* Original Kando Kitsune-Daruma Body */}
        <path
          d="M 50 23
             C 72 23, 86 38, 86 58
             C 86 78, 72 88, 50 88
             C 28 88, 14 78, 14 58
             C 14 38, 28 23, 50 23 Z"
          fill="url(#kandoLogoBodyGrad)"
        />

        {/* Warm Cream Face Mask */}
        <path
          d="M 50 37
             C 66 37, 76 47, 76 61
             C 76 74, 65 82, 50 82
             C 35 82, 24 74, 24 61
             C 24 47, 34 37, 50 37 Z"
          fill="#fffbeb"
        />

        {/* Forehead Gold Crest */}
        <path d="M 50 27 L 54 32 L 50 37 L 46 32 Z" fill="#fbbf24" />

        {/* Rosy Cheeks */}
        <ellipse cx="30" cy="64" rx="5" ry="2.8" fill="#fb7185" fillOpacity="0.55" />
        <ellipse cx="70" cy="64" rx="5" ry="2.8" fill="#fb7185" fillOpacity="0.55" />

        {/* Expressive Eyes */}
        <ellipse cx="38" cy="56" rx="4.4" ry="6" fill="#0f172a" />
        <circle cx="36.6" cy="53.6" r="1.9" fill="#ffffff" />
        <circle cx="39.6" cy="58.5" r="1" fill="#ffffff" />

        <ellipse cx="62" cy="56" rx="4.4" ry="6" fill="#0f172a" />
        <circle cx="60.6" cy="53.6" r="1.9" fill="#ffffff" />
        <circle cx="63.6" cy="58.5" r="1" fill="#ffffff" />

        {/* Cute Nose & Fox Smile */}
        <ellipse cx="50" cy="60.5" rx="2.4" ry="1.6" fill="#0f172a" />
        <path
          d="M 44 64 Q 47 67 50 63.5 Q 53 67 56 64"
          stroke="#0f172a"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Crimson Collar & Golden Suzu Bell */}
        <path d="M 32 79 Q 50 86 68 79" stroke="#e11d48" strokeWidth="4" strokeLinecap="round" fill="none" />
        <circle cx="50" cy="83" r="4.2" fill="#fbbf24" stroke="#b45309" strokeWidth="1" />
        <line x1="47.5" y1="83.5" x2="52.5" y2="83.5" stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" />

        {/* Optional Sakura Blossom Accent */}
        {showBlossom && (
          <g transform="translate(68, 22) scale(0.6)">
            <circle cx="0" cy="-6" r="5" fill="#fbcfe8" />
            <circle cx="6" cy="-2" r="5" fill="#fbcfe8" />
            <circle cx="4" cy="5" r="5" fill="#fbcfe8" />
            <circle cx="-4" cy="5" r="5" fill="#fbcfe8" />
            <circle cx="-6" cy="-2" r="5" fill="#fbcfe8" />
            <circle cx="0" cy="0" r="3.5" fill="#f43f5e" />
          </g>
        )}
      </svg>
    </div>
  )
}
