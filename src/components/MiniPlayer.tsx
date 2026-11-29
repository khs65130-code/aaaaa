import React from 'react';
import { Pause, Play } from 'lucide-react';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { formatClock } from '../utils/formatters';
import { BookCover } from './BookCover';

interface MiniPlayerProps {
  onOpenPlayer: (audiobookId: string) => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({ onOpenPlayer }) => {
  const { currentBook, isPlaying, positionSec, secondsUntilNextPoint, pointsPerMinute, togglePlayPause } =
    useAudioPlayer();

  if (!currentBook) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-4 left-0 right-0 lg:left-auto lg:right-6 z-30 px-3 lg:px-0 pointer-events-none">
      <div className="max-w-md mx-auto lg:w-96 bg-[#122338]/95 backdrop-blur-md text-white rounded-2xl border border-white/15 px-3 py-2 shadow-lg flex items-center gap-3 pointer-events-auto">
        <button
          type="button"
          onClick={() => onOpenPlayer(currentBook.audiobookId)}
          className="flex items-center gap-3 flex-1 min-w-0 text-left"
        >
          <BookCover book={currentBook} className="w-10 h-10 rounded-lg shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold truncate">{currentBook.title}</p>
            <p className="text-[11px] text-slate-300 font-mono-num tabular-nums truncate">
              {formatClock(positionSec)} / {formatClock(currentBook.duration)} · {pointsPerMinute}P까지 {secondsUntilNextPoint}초
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => void togglePlayPause()}
          aria-label={isPlaying ? '일시정지' : '재생'}
          className="min-w-[40px] min-h-[40px] rounded-xl bg-[#C59B38] text-[#122338] flex items-center justify-center shrink-0 hover:bg-[#D4AD4C]"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>
      </div>
    </div>
  );
};
