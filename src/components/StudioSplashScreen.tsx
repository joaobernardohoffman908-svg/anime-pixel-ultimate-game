import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { sfx } from '../utils/sound';

interface StudioSplashScreenProps {
  onComplete: () => void;
}

export const StudioSplashScreen: React.FC<StudioSplashScreenProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [needsTapForAudio, setNeedsTapForAudio] = useState(false);
  const chimePlayedRef = useRef(false);
  const finishedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  const finishIntro = (delayMs: number) => {
    if (finishedRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);

    fadeTimerRef.current = window.setTimeout(() => {
      setFadingOut(true);
    }, Math.max(0, delayMs - 320));

    timerRef.current = window.setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onComplete();
    }, delayMs);
  };

  useEffect(() => {
    const enterTimer = window.setTimeout(() => setVisible(true), 60);

    sfx.studioChime().then((played) => {
      if (played) {
        chimePlayedRef.current = true;
        finishIntro(2450);
      } else {
        setNeedsTapForAudio(true);
        // Auto-advance smoothly after 3.2s even if the user doesn't tap
        finishIntro(3200);
      }
    });

    return () => {
      clearTimeout(enterTimer);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTapSplash = async () => {
    if (finishedRef.current) return;
    if (!chimePlayedRef.current) {
      chimePlayedRef.current = true;
      setNeedsTapForAudio(false);
      await sfx.studioChime();
      finishIntro(1350);
      return;
    }
    finishIntro(340);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Introdução Studio Pixel — toque para continuar"
      onClick={handleTapSplash}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTapSplash();
        }
      }}
      className={`fixed inset-0 z-50 bg-black text-white flex flex-col items-center justify-center px-6 cursor-pointer select-none transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div
        className={`flex flex-col items-center gap-5 transition-all duration-700 ease-out ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        }`}
      >
        {/* Crisp 16-bit Studio Pixel Emblem */}
        <svg
          width="68"
          height="68"
          viewBox="0 0 16 16"
          className="pixelated drop-shadow-[0_0_18px_rgba(250,204,21,0.35)]"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <rect x="6" y="1" width="4" height="2" fill="#FDE047" />
          <rect x="4" y="3" width="8" height="2" fill="#FACC15" />
          <rect x="2" y="5" width="12" height="6" fill="#F59E0B" />
          <rect x="4" y="5" width="8" height="6" fill="#38BDF8" />
          <rect x="6" y="6" width="4" height="4" fill="#FFFFFF" />
          <rect x="4" y="11" width="8" height="2" fill="#D97706" />
          <rect x="6" y="13" width="4" height="2" fill="#92400E" />
        </svg>

        <h1 className="font-pixel text-3xl sm:text-5xl tracking-wider text-center text-white drop-shadow-[0_3px_0_#1E293B]">
          Studio <span className="text-amber-300">Pixel</span>
        </h1>
      </div>

      <div
        className={`absolute bottom-10 flex items-center gap-2 text-xs font-mono-num text-slate-400 transition-opacity duration-500 ${
          visible ? 'opacity-90' : 'opacity-0'
        }`}
      >
        {needsTapForAudio && <Volume2 className="w-3.5 h-3.5 text-amber-300" />}
        <span>{needsTapForAudio ? 'Toque na tela para som e continuar' : 'Toque para avançar'}</span>
      </div>
    </div>
  );
};
