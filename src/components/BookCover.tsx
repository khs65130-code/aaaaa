import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Audiobook } from '../types/library';
import { resolveAssetUrl } from '../utils/assets';

interface BookCoverProps {
  book: Audiobook;
  className?: string;
}

export const BookCover: React.FC<BookCoverProps> = ({ book, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [book.coverImage]);

  const resolvedCover = resolveAssetUrl(book.coverImage);

  if (resolvedCover && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#122338] ${className}`}>
        <img
          src={resolvedCover}
          alt={`${book.title} 표지`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const palette = book.coverPalette || {
    bg: book.isFree ? '#16302B' : '#122338',
    accent: '#C59B38',
    motif: 'arch' as const,
  };

  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-between p-4 select-none ${className}`}
      style={{ backgroundColor: palette.bg }}
      aria-label={`${book.title} 에디션 표지`}
    >
      {/* Subtle geometric bookbinding foil pattern */}
      <svg
        viewBox="0 0 240 320"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        preserveAspectRatio="none"
      >
        <rect
          x="14"
          y="14"
          width="212"
          height="292"
          rx="4"
          fill="none"
          stroke={palette.accent}
          strokeWidth="1.5"
        />
        {palette.motif === 'arch' && (
          <path
            d="M48 260 V130 A72 72 0 0 1 192 130 V260 Z"
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.5"
          />
        )}
        {palette.motif === 'waves' && (
          <>
            <path d="M24 190 Q80 155 120 190 T216 190" fill="none" stroke={palette.accent} strokeWidth="1.5" />
            <path d="M24 215 Q80 180 120 215 T216 215" fill="none" stroke={palette.accent} strokeWidth="1.5" />
            <circle cx="120" cy="115" r="34" fill="none" stroke={palette.accent} strokeWidth="1.5" />
          </>
        )}
        {palette.motif === 'botanical' && (
          <>
            <circle cx="120" cy="145" r="56" fill="none" stroke={palette.accent} strokeWidth="1.2" />
            <path d="M120 80 V220 M88 120 Q120 145 152 120 M88 165 Q120 190 152 165" fill="none" stroke={palette.accent} strokeWidth="1.5" />
          </>
        )}
        {palette.motif === 'orbit' && (
          <>
            <circle cx="120" cy="150" r="22" fill="none" stroke={palette.accent} strokeWidth="1.5" />
            <ellipse cx="120" cy="150" rx="74" ry="28" transform="rotate(-24 120 150)" fill="none" stroke={palette.accent} strokeWidth="1.2" />
            <ellipse cx="120" cy="150" rx="74" ry="28" transform="rotate(24 120 150)" fill="none" stroke={palette.accent} strokeWidth="1.2" />
          </>
        )}
      </svg>

      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium" style={{ color: palette.accent }}>
        <span>{book.category}</span>
        <BookOpen className="w-3.5 h-3.5 opacity-80" />
      </div>

      <div className="relative z-10 my-auto py-2">
        <h4 className="font-serif-kr text-white text-sm sm:text-base font-bold leading-snug line-clamp-3">
          {book.title}
        </h4>
      </div>

      <div className="relative z-10 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] text-white/75">
        <span className="truncate">{book.author}</span>
        <span className="shrink-0 ml-2 opacity-80">{book.narrator}</span>
      </div>
    </div>
  );
};
