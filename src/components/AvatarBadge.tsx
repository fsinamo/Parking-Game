import React from 'react';
import {AVATAR_FRAMES} from '../data/avatars';
import {AvatarConfig} from '../types/game';

interface AvatarBadgeProps {
  avatar: AvatarConfig;
  size?: number;
  className?: string;
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatar,
  size = 48,
  className = '',
}) => {
  const frame = AVATAR_FRAMES.find((f) => f.id === avatar.frameId) ?? AVATAR_FRAMES[0];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 rounded-full ${className}`}
      aria-label="Avatar Pengemudi"
    >
      <defs>
        <clipPath id={`clip-${avatar.frameId}-${size}`}>
          <circle cx="50" cy="50" r="44" />
        </clipPath>
      </defs>

      {/* Outer Frame */}
      <circle cx="50" cy="50" r="48" fill={avatar.bgColor} stroke={frame.stroke} strokeWidth="4" />

      <g clipPath={`url(#clip-${avatar.frameId}-${size})`}>
        {/* Subtle radial glow */}
        <circle cx="50" cy="36" r="38" fill="rgba(255,255,255,0.08)" />

        {/* Shoulders / Racing Suit */}
        <path
          d="M16 102 C18 74 34 68 50 68 C66 68 82 74 84 102 Z"
          fill="#0F172A"
        />
        <path d="M40 69 L50 86 L60 69" fill="none" stroke={avatar.accentColor} strokeWidth="3.5" />

        {/* Hijab back drape if selected */}
        {avatar.hairStyle === 'hijab' && (
          <path
            d="M22 46 C22 20 78 20 78 46 L82 86 L18 86 Z"
            fill={avatar.hairColor}
          />
        )}

        {/* Neck */}
        <rect x="43" y="58" width="14" height="14" rx="5" fill={avatar.skinTone} />

        {/* Ears */}
        <circle cx="29" cy="46" r="5" fill={avatar.skinTone} />
        <circle cx="71" cy="46" r="5" fill={avatar.skinTone} />

        {/* Head */}
        <rect x="30" y="24" width="40" height="42" rx="19" fill={avatar.skinTone} />

        {/* Hair / Headwear */}
        {avatar.hairStyle === 'neat' && (
          <path
            d="M29 40 C29 21 71 21 71 40 C66 32 58 29 50 30 C41 29 33 33 29 40 Z"
            fill={avatar.hairColor}
          />
        )}
        {avatar.hairStyle === 'pompadour' && (
          <path
            d="M28 42 C26 16 58 10 72 28 C75 34 73 41 70 42 C65 32 50 28 33 35 Z"
            fill={avatar.hairColor}
          />
        )}
        {avatar.hairStyle === 'ponytail' && (
          <>
            <circle cx="72" cy="30" r="10" fill={avatar.hairColor} />
            <path
              d="M29 40 C29 21 71 21 71 40 C65 31 55 28 38 33 Z"
              fill={avatar.hairColor}
            />
          </>
        )}
        {avatar.hairStyle === 'hijab' && (
          <path
            d="M27 42 C27 18 73 18 73 42 C68 30 32 30 27 42 Z"
            fill={avatar.hairColor}
          />
        )}
        {avatar.hairStyle === 'cap' && (
          <g>
            <path d="M28 35 C28 18 72 18 72 35 Z" fill="#F59E0B" />
            <path d="M26 35 L82 37 C76 32 56 30 26 35 Z" fill="#D97706" />
          </g>
        )}
        {avatar.hairStyle === 'helmet' && (
          <g>
            <path
              d="M24 48 C22 16 78 16 76 48 L74 58 L67 56 L67 42 L33 42 L33 56 L26 58 Z"
              fill="#E2E8F0"
              stroke="#334155"
              strokeWidth="2"
            />
            <rect x="47" y="20" width="6" height="16" rx="2" fill="#DC2626" />
          </g>
        )}

        {/* Facial Expression */}
        {avatar.expression === 'shades' || avatar.expression === 'aviator' ? (
          <g>
            <rect
              x="33"
              y="39"
              width="14"
              height="9"
              rx={avatar.expression === 'aviator' ? '4' : '2'}
              fill="#0F172A"
              stroke={avatar.expression === 'aviator' ? '#F59E0B' : '#334155'}
              strokeWidth="1.5"
            />
            <rect
              x="53"
              y="39"
              width="14"
              height="9"
              rx={avatar.expression === 'aviator' ? '4' : '2'}
              fill="#0F172A"
              stroke={avatar.expression === 'aviator' ? '#F59E0B' : '#334155'}
              strokeWidth="1.5"
            />
            <line x1="47" y1="42" x2="53" y2="42" stroke="#334155" strokeWidth="2" />
          </g>
        ) : (
          <g>
            {/* Eyebrows */}
            <path
              d={
                avatar.expression === 'focused'
                  ? 'M36 37 L45 39 M55 39 L64 37'
                  : 'M36 37 Q40 35 44 37 M56 37 Q60 35 64 37'
              }
              stroke="#1E293B"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
            {/* Eyes */}
            <circle cx="40" cy="43" r="2.6" fill="#0F172A" />
            <circle cx="60" cy="43" r="2.6" fill="#0F172A" />
          </g>
        )}

        {/* Mouth */}
        {avatar.expression === 'smile' ? (
          <path
            d="M42 54 Q50 61 58 54"
            stroke="#7C2D12"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
        ) : avatar.expression === 'focused' ? (
          <line
            x1="44"
            y1="56"
            x2="56"
            y2="56"
            stroke="#7C2D12"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M43 55 Q50 59 57 54"
            stroke="#7C2D12"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </g>

      {/* Crown emblem for top frame */}
      {avatar.frameId === 'crown' && (
        <path
          d="M38 12 L43 4 L50 10 L57 4 L62 12 Z"
          fill="#FBBF24"
          stroke="#0F172A"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
};
