'use client';

import { useEffect, useRef, useState } from 'react';

export function AudioPlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0-1

  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    audioRef.current?.pause();
  }, [src]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      audio.play();
    }
    setPlaying(!playing);
  };

  const onTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    setProgress(audio.currentTime / audio.duration);
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        background: 'var(--surface-raised)',
        border: '1px solid var(--line)',
        borderRadius: 10,
        padding: '10px 14px',
      }}
    >
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={onTimeUpdate}
        onEnded={() => setPlaying(false)}
      />
      <button
        onClick={toggle}
        aria-label={playing ? 'Pause clip' : 'Play clip'}
        style={{
          width: 40,
          height: 40,
          minWidth: 40,
          borderRadius: '50%',
          border: 'none',
          background: 'var(--coral)',
          color: 'var(--ink)',
          fontSize: 16,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <div
        style={{
          flex: 1,
          height: 5,
          borderRadius: 3,
          background: 'var(--line)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: '100%',
            background: 'var(--cyan)',
            transition: 'width 0.1s linear',
          }}
        />
      </div>
    </div>
  );
}
