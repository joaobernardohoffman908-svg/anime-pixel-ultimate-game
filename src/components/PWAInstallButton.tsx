import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { sfx } from '../utils/sound';

interface PWAInstallButtonProps {
  variant?: 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass =
    'pixel-btn bg-sky-600 hover:bg-sky-500 text-white px-3.5 py-2 text-xs font-pixel flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          sfx.click();
          void install();
        }}
        className={baseClass}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar App / APK</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setShowGuide(true);
          }}
          className={baseClass}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Instalar no iPhone</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4">
            <div className="pixel-panel-gold w-full max-w-sm p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-pixel text-sm text-amber-300">Instalar na Tela Inicial</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Fechar"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                <br />
                2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong> para instalar o Anime Pixel Ultimate com o ícone oficial.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="pixel-btn w-full py-2 text-xs font-pixel bg-amber-400 text-slate-950 font-bold cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-[75] flex items-center gap-2 bg-amber-600/95 border-2 border-amber-200 px-3 py-1.5 text-[11px] font-pixel text-slate-950 font-bold shadow-[0_3px_0_#000]">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo Offline · Progresso salvo localmente</span>
    </div>
  );
};
