import React from 'react';
import { ArtworkVariant } from '../data/destinations';

interface DestinationArtworkProps {
  variant: ArtworkVariant;
  title?: string;
  className?: string;
}

const PALETTES: Record<
  ArtworkVariant,
  { skyTop: string; skyBottom: string; sun: string; back: string; mid: string; front: string; accent: string }
> = {
  'kodagu-ridges': {
    skyTop: '#F3DFC1',
    skyBottom: '#FFF9EF',
    sun: '#E98B32',
    back: '#5B8073',
    mid: '#2C6352',
    front: '#174C3C',
    accent: '#C96F48',
  },
  'coffee-hills': {
    skyTop: '#EBD7B7',
    skyBottom: '#FFF6E8',
    sun: '#E98B32',
    back: '#4C7466',
    mid: '#285B4A',
    front: '#174C3C',
    accent: '#C96F48',
  },
  'hampi-chariot': {
    skyTop: '#F7D2A7',
    skyBottom: '#FFF5E6',
    sun: '#E98B32',
    back: '#C98F6C',
    mid: '#A96747',
    front: '#6A4433',
    accent: '#174C3C',
  },
  'gokarna-bay': {
    skyTop: '#F9D6AE',
    skyBottom: '#FFF3E1',
    sun: '#E98B32',
    back: '#3B7268',
    mid: '#1E5A50',
    front: '#174C3C',
    accent: '#C96F48',
  },
  'palace-domes': {
    skyTop: '#F6DFC4',
    skyBottom: '#FFF7EC',
    sun: '#E98B32',
    back: '#D49A7A',
    mid: '#C96F48',
    front: '#8F462A',
    accent: '#174C3C',
  },
  'waterfall-gorge': {
    skyTop: '#DDE9E3',
    skyBottom: '#F6FBF8',
    sun: '#E98B32',
    back: '#3D6E5E',
    mid: '#235948',
    front: '#174C3C',
    accent: '#C7E2DC',
  },
  'tea-terraces': {
    skyTop: '#E4EFE8',
    skyBottom: '#FFF9EF',
    sun: '#E98B32',
    back: '#4D806C',
    mid: '#2B6852',
    front: '#174C3C',
    accent: '#91B69F',
  },
  'backwater-boat': {
    skyTop: '#F8DFC0',
    skyBottom: '#FFF8ED',
    sun: '#E98B32',
    back: '#397362',
    mid: '#215747',
    front: '#174C3C',
    accent: '#C96F48',
  },
  'goa-coast': {
    skyTop: '#FCE0BE',
    skyBottom: '#FFF6E8',
    sun: '#E98B32',
    back: '#C96F48',
    mid: '#2F6C5D',
    front: '#174C3C',
    accent: '#F2B880',
  },
  'jaipur-arch': {
    skyTop: '#F8D4B0',
    skyBottom: '#FFF5E8',
    sun: '#E98B32',
    back: '#DA8A62',
    mid: '#C96F48',
    front: '#94482B',
    accent: '#174C3C',
  },
  'himalayan-river': {
    skyTop: '#DCE7EA',
    skyBottom: '#F7FAF9',
    sun: '#E98B32',
    back: '#648087',
    mid: '#2D5950',
    front: '#174C3C',
    accent: '#FFF9EF',
  },
  'nilgiri-peaks': {
    skyTop: '#DFE8EE',
    skyBottom: '#F7F9F7',
    sun: '#E98B32',
    back: '#4C7378',
    mid: '#295D53',
    front: '#174C3C',
    accent: '#C96F48',
  },
};

export const DestinationArtwork: React.FC<DestinationArtworkProps> = ({
  variant,
  title,
  className = 'w-full h-full',
}) => {
  const p = PALETTES[variant];
  const gradId = `sky-${variant}`;

  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.skyTop} />
          <stop offset="100%" stopColor={p.skyBottom} />
        </linearGradient>
      </defs>

      <rect width="400" height="300" fill={`url(#${gradId})`} />

      {/* Warm Sun */}
      <circle cx="305" cy="78" r="32" fill={p.sun} opacity="0.88" />
      <circle cx="305" cy="78" r="48" fill={p.sun} opacity="0.16" />

      {/* Variant-specific architectural / terrain silhouettes */}
      {variant === 'palace-domes' && (
        <g>
          <path d="M0 215 Q120 185 250 205 T400 195 V300 H0 Z" fill={p.back} opacity="0.55" />
          {/* Palace facade & central dome */}
          <rect x="65" y="155" width="270" height="90" rx="2" fill={p.mid} />
          <path d="M165 155 C165 112 235 112 235 155 Z" fill={p.front} />
          <path d="M95 155 C95 130 135 130 135 155 Z" fill={p.front} />
          <path d="M265 155 C265 130 305 130 305 155 Z" fill={p.front} />
          <rect x="197" y="102" width="6" height="16" fill={p.sun} />
          {/* Arches */}
          <path d="M105 245 V200 C105 186 125 186 125 200 V245 Z" fill={p.skyBottom} opacity="0.75" />
          <path d="M185 245 V192 C185 174 215 174 215 192 V245 Z" fill={p.skyBottom} opacity="0.85" />
          <path d="M275 245 V200 C275 186 295 186 295 200 V245 Z" fill={p.skyBottom} opacity="0.75" />
          <rect x="0" y="245" width="400" height="55" fill={p.front} />
        </g>
      )}

      {variant === 'waterfall-gorge' && (
        <g>
          <path d="M0 120 L145 140 L155 245 L0 265 Z" fill={p.back} />
          <path d="M400 110 L250 135 L235 255 L400 270 Z" fill={p.mid} />
          {/* Cascading twin falls */}
          <rect x="155" y="128" width="20" height="145" rx="4" fill={p.accent} opacity="0.92" />
          <rect x="188" y="132" width="14" height="140" rx="4" fill={p.accent} opacity="0.85" />
          <rect x="214" y="130" width="18" height="142" rx="4" fill={p.accent} opacity="0.9" />
          {/* Mist clouds at plunge */}
          <ellipse cx="195" cy="264" rx="85" ry="18" fill="#FFF9EF" opacity="0.75" />
          <path d="M0 245 Q90 215 170 260 T400 245 V300 H0 Z" fill={p.front} />
        </g>
      )}

      {variant === 'tea-terraces' && (
        <g>
          <path d="M0 150 Q95 100 190 140 T400 125 V300 H0 Z" fill={p.back} />
          <path d="M0 175 Q120 135 230 175 T400 165 V300 H0 Z" fill={p.mid} />
          {/* Sculpted tea terrace curves */}
          <path d="M0 205 Q110 178 215 208 T400 195" stroke={p.accent} strokeWidth="3" fill="none" opacity="0.65" />
          <path d="M0 228 Q130 202 240 232 T400 218" stroke={p.accent} strokeWidth="3" fill="none" opacity="0.75" />
          <path d="M0 245 Q135 215 260 245 T400 235 V300 H0 Z" fill={p.front} />
        </g>
      )}

      {variant === 'goa-coast' && (
        <g>
          {/* Horizon sea */}
          <rect x="0" y="185" width="400" height="55" fill={p.mid} opacity="0.85" />
          <path d="M0 210 Q100 202 200 210 T400 208" stroke="#FFF9EF" strokeWidth="2" fill="none" opacity="0.5" />
          {/* Laterite headland & lighthouse */}
          <path d="M240 195 Q300 145 400 160 V240 H230 Z" fill={p.back} />
          <rect x="315" y="112" width="14" height="48" fill="#FFF9EF" />
          <rect x="313" y="106" width="18" height="8" fill={p.accent} />
          {/* Foreground sandy shore & palms */}
          <path d="M0 225 Q180 205 400 245 V300 H0 Z" fill={p.front} />
          <path d="M58 255 Q72 195 92 145" stroke="#10372B" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M92 145 Q62 135 45 152 M92 145 Q75 122 98 118 M92 145 Q118 128 132 148 M92 145 Q116 155 124 172" stroke="#174C3C" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}

      {variant === 'nilgiri-peaks' && (
        <g>
          <path d="M0 165 L90 105 L185 155 L285 95 L400 150 V300 H0 Z" fill={p.back} />
          <path d="M0 200 Q110 155 215 190 T400 175 V300 H0 Z" fill={p.mid} />
          {/* Heritage mountain railway viaduct arches */}
          <rect x="55" y="212" width="290" height="10" fill={p.accent} />
          <path d="M80 250 V222 C80 214 110 214 110 222 V250 M145 250 V222 C145 214 175 214 175 222 V250 M210 250 V222 C210 214 240 214 240 222 V250 M275 250 V222 C275 214 305 214 305 222 V250" stroke={p.accent} strokeWidth="5" fill="none" />
          <path d="M0 245 Q130 225 250 248 T400 238 V300 H0 Z" fill={p.front} />
        </g>
      )}

      {(variant === 'coffee-hills' ||
        variant === 'kodagu-ridges' ||
        variant === 'hampi-chariot' ||
        variant === 'gokarna-bay' ||
        variant === 'backwater-boat' ||
        variant === 'jaipur-arch' ||
        variant === 'himalayan-river') && (
        <g>
          <path d="M0 170 L85 115 L175 162 L270 102 L355 148 L400 128 V300 H0 Z" fill={p.back} />
          <path d="M0 205 Q105 160 210 198 T400 180 V300 H0 Z" fill={p.mid} />
          <path d="M0 242 Q125 210 250 242 T400 228 V300 H0 Z" fill={p.front} />
          {/* Winding misty trail */}
          <path
            d="M145 300 Q175 255 215 245 T275 210"
            stroke={p.accent}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            opacity="0.8"
          />
        </g>
      )}
    </svg>
  );
};
