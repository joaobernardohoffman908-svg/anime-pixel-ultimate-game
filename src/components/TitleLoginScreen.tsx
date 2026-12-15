import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Music,
  RefreshCw,
  Swords,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatCompactNumber } from '../utils/gameMath';
import { sfx } from '../utils/sound';

interface TitleLoginScreenProps {
  cloudUser: User | null;
  cloudSyncStatus: 'synced' | 'syncing' | 'local' | 'error';
  cloudMessage: string | null;
  isEmbeddedWebView: boolean;
  serverVersion: number;
  playerLevel: number;
  heroesCount: number;
  petsCount: number;
  gemsCount: number;
  bgmEnabled: boolean;
  soundEnabled: boolean;
  onToggleBgm: () => void;
  onToggleSound: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onManualSyncNow: () => void;
  onEnterBattle: () => void;
}

export const TitleLoginScreen: React.FC<TitleLoginScreenProps> = ({
  cloudUser,
  cloudSyncStatus,
  cloudMessage,
  isEmbeddedWebView,
  serverVersion,
  playerLevel,
  heroesCount,
  petsCount,
  gemsCount,
  bgmEnabled,
  soundEnabled,
  onToggleBgm,
  onToggleSound,
  onGoogleSignIn,
  onGoogleSignOut,
  onManualSyncNow,
  onEnterBattle,
}) => {
  const [coverError, setCoverError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const syncLabel =
    cloudSyncStatus === 'synced'
      ? 'Nuvem Sincronizada'
      : cloudSyncStatus === 'syncing'
        ? 'Sincronizando conta...'
        : cloudSyncStatus === 'error'
          ? 'Falha na sincronização'
          : 'Conta Local Salva';

  return (
    <div className="fixed inset-0 z-40 bg-[#0B0E17] text-slate-100 flex flex-col justify-between overflow-y-auto select-none">
      {/* Responsive Official Game Cover Backdrop + Measured Contrast Scrim */}
      <picture className="fixed inset-0 w-full h-full pointer-events-none">
        <source media="(max-width: 640px)" srcSet="/cover-mobile.png" />
        <img
          src="/cover-wide.png"
          alt="Capa Anime Pixel Ultimate"
          decoding="async"
          className="w-full h-full object-cover pixelated opacity-40"
        />
      </picture>
      <div className="fixed inset-0 bg-gradient-to-b from-[#070910]/85 via-[#0B0E17]/72 to-black/95 pointer-events-none" />

      {/* Clean Top Strip: Studio Mark + Audio Controls */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 flex items-center justify-between gap-4">
        <span className="font-pixel text-xs sm:text-sm text-amber-300 tracking-wide whitespace-nowrap shrink-0">
          Studio Pixel
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onToggleBgm();
            }}
            aria-label={bgmEnabled ? 'Desligar Música' : 'Ligar Música'}
            title={bgmEnabled ? 'Desligar Música' : 'Ligar Música'}
            className={`pixel-btn w-10 h-10 flex items-center justify-center cursor-pointer ${
              bgmEnabled ? 'bg-[#1D2842] text-amber-300' : 'bg-[#17121D] text-slate-400'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Silenciar Efeitos' : 'Ativar Efeitos'}
            title={soundEnabled ? 'Silenciar Efeitos' : 'Ativar Efeitos'}
            className={`pixel-btn w-10 h-10 flex items-center justify-center cursor-pointer ${
              soundEnabled ? 'bg-[#1D2842] text-emerald-300' : 'bg-[#17121D] text-slate-400'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Center Focal Anchor: Official Game Cover + Title + Account Login Panel */}
      <main className="relative z-10 w-full max-w-2xl mx-auto px-4 py-4 sm:py-6 flex flex-col items-center gap-4 sm:gap-5 my-auto">
        {/* Official Framed Game Cover Artwork */}
        <div className="w-full max-w-lg border-2 border-amber-400/90 bg-[#120D1A] shadow-[0_8px_0_#000,0_16px_40px_rgba(0,0,0,0.75)] overflow-hidden">
          {!coverError ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              <img
                src="/cover-wide.png"
                alt="Capa Oficial Anime Pixel Ultimate"
                decoding="async"
                onError={() => setCoverError(true)}
                className="w-full h-full object-cover pixelated"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E17] via-transparent to-black/25" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                <h1 className="font-pixel text-lg sm:text-2xl text-amber-300 tracking-wide drop-shadow-[0_3px_0_#000]">
                  Anime Pixel Ultimate
                </h1>
                <span className="font-pixel text-[9px] sm:text-[10px] text-amber-100 bg-black/75 border border-amber-400/60 px-2 py-0.5 shrink-0">
                  JOGO
                </span>
              </div>
            </div>
          ) : (
            <div className="p-5 flex flex-col items-center text-center gap-2">
              <Swords className="w-10 h-10 text-amber-300" />
              <h1 className="font-pixel text-2xl sm:text-3xl text-amber-300 drop-shadow-[0_4px_0_#000]">
                Anime Pixel Ultimate
              </h1>
            </div>
          )}
        </div>

        {/* Account Login & Enter Battle Card */}
        <section
          aria-label="Login da Conta"
          className="pixel-panel-gold w-full p-5 sm:p-6 space-y-5"
        >
          {/* Current Account Summary */}
          {cloudUser ? (
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 border-2 border-sky-400 bg-[#0D111C] shrink-0 overflow-hidden flex items-center justify-center">
                  {cloudUser.photoURL && !avatarError ? (
                    <img
                      src={cloudUser.photoURL}
                      alt={cloudUser.displayName || 'Avatar do jogador'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-6 h-6 text-sky-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-pixel text-xs sm:text-sm text-white truncate">
                    {cloudUser.displayName || 'Conta Conectada'}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {cloudUser.email}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-mono-num shrink-0">
                {cloudSyncStatus === 'error' ? (
                  <CloudOff className="w-4 h-4 text-rose-400" />
                ) : cloudSyncStatus === 'synced' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Cloud className="w-4 h-4 text-amber-300" />
                )}
                <span
                  className={
                    cloudSyncStatus === 'error'
                      ? 'text-rose-300'
                      : cloudSyncStatus === 'synced'
                        ? 'text-emerald-300'
                        : 'text-amber-200'
                  }
                >
                  {syncLabel}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="space-y-0.5">
                <div className="font-pixel text-xs sm:text-sm text-sky-300">
                  Acessar Conta
                </div>
                <p className="text-xs text-slate-300">
                  Conecte seu Google (Firebase) ou jogue com o progresso salvo neste dispositivo.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-sky-200 shrink-0">
                <Cloud className="w-4 h-4 text-sky-400" />
                <span>{syncLabel}</span>
              </div>
            </div>
          )}

          {/* Clean Unboxed Account Progress Readout */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono-num text-slate-300">
            <span>Nível <strong className="text-amber-300">{playerLevel.toLocaleString('pt-BR')}</strong></span>
            <span aria-hidden="true">·</span>
            <span><strong className="text-white">{heroesCount}</strong> Heróis</span>
            <span aria-hidden="true">·</span>
            <span><strong className="text-emerald-300">{petsCount}</strong> Mascotes</span>
            <span aria-hidden="true">·</span>
            <span><strong className="text-sky-300">{formatCompactNumber(gemsCount)}</strong> Gemas</span>
          </div>

          {/* Primary & Auth Actions */}
          <div className="space-y-3">
            {!cloudUser && (
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={cloudSyncStatus === 'syncing'}
                className="pixel-btn w-full py-3 px-5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-pixel text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{cloudSyncStatus === 'syncing' ? 'Conectando...' : 'Entrar com Google'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sfx.victory();
                onEnterBattle();
              }}
              className="pixel-btn w-full py-3.5 px-6 bg-gradient-to-b from-emerald-400 to-emerald-600 hover:brightness-110 text-slate-950 font-pixel text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Swords className="w-5 h-5 shrink-0" />
              <span>Ir para Batalha e Jogar</span>
            </button>

            {cloudUser && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onManualSyncNow}
                  className="pixel-btn py-2.5 px-3 bg-[#1D2842] text-emerald-300 font-pixel text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  <span>Sincronizar</span>
                </button>
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="pixel-btn py-2.5 px-3 bg-rose-900/90 text-rose-100 font-pixel text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Sair da Conta</span>
                </button>
              </div>
            )}
          </div>

          {cloudMessage && (
            <div className="text-xs text-amber-200 bg-black/50 border border-amber-400/35 px-3 py-2">
              {cloudMessage}
            </div>
          )}

          {isEmbeddedWebView && (
            <div className="text-[11px] text-sky-200 bg-sky-950/60 border border-sky-400/35 px-3 py-2 leading-relaxed">
              No APK embutido, o Google pode bloquear login por WebView caso não use TWA. Seu progresso local continua protegido e você pode entrar direto para a batalha.
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full py-3 px-4 text-center text-[11px] font-mono-num text-slate-500">
        Studio Pixel · Anime Pixel Ultimate · Servidor v{serverVersion}
      </footer>
    </div>
  );
};
