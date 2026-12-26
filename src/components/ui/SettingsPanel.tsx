import { useRef, useState } from 'react';
import { Download, Music, RotateCcw, Save, Upload, Volume2, VolumeX } from 'lucide-react';
import { SOUNDSCAPES } from '../../data/decorations';
import { useGameStore } from '../../store/gameStore';
import { exportSaveJson, validateAndImportSaveJson } from '../../systems/SaveSystem';
import { DrawerShell } from './DrawerShell';
import { PWAInstallButton } from './PWAInstallButton';

export function SettingsPanel() {
  const settings = useGameStore((s) => s.settings);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setSoundscape = useGameStore((s) => s.setSoundscape);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const saveNow = useGameStore((s) => s.saveNow);
  const pushToast = useGameStore((s) => s.pushToast);
  const resetGame = useGameStore((s) => s.resetGame);

  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    saveNow();
    const json = exportSaveJson();
    if (!json) {
      pushToast('Export failed', 'Save once and try again.', 'warning');
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fish-out-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Backup downloaded', 'Keep this file safe to restore anytime.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const restored = validateAndImportSaveJson(text);
      if (!restored) {
        pushToast('Invalid backup file', 'Please select a valid Fish Out JSON backup.', 'warning');
        return;
      }
      pushToast('Backup restored', 'Reloading your aquarium...', 'success');
      window.setTimeout(() => window.location.reload(), 450);
    } catch {
      pushToast('Import failed', 'Could not read that file.', 'warning');
    }
  };

  const savedLabel = new Date(lastSavedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <DrawerShell title="Settings" subtitle={`Auto-saved locally at ${savedLabel}`}>
      <div className="divide-y divide-[#192422]/10">
        {/* Audio */}
        <div className="py-3">
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div>
              <div className="text-sm font-medium text-[#192422]">Sound & Ambience</div>
              <div className="text-xs text-[#6e7d79]">Offline soothing soundscapes</div>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                settings.muted
                  ? 'bg-[#e6e1d6] text-[#4a5956]'
                  : 'bg-[#1d615c] text-[#f7f5f0]'
              }`}
            >
              {settings.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              {settings.muted ? 'Muted' : 'On'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SOUNDSCAPES.map((sc) => {
              const active = !settings.muted && settings.soundscape === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setSoundscape(sc.id)}
                  className={`text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e2eeec] border-[#1d615c] text-[#192422]'
                      : 'bg-[#f0ede6] border-[#192422]/10 hover:bg-[#e6e1d6] text-[#32403d]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Music size={11} className={active ? 'text-[#1d615c]' : 'text-[#6e7d79]'} />
                    {sc.name}
                  </div>
                  <div className="text-[10px] text-[#6e7d79] truncate mt-0.5">{sc.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bubbles */}
        <div className="py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-[#192422]">Air Stone Bubbles</div>
            <div className="text-xs text-[#6e7d79]">Rising stream behind the right boulder</div>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ showBubbles: !settings.showBubbles })}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              settings.showBubbles
                ? 'bg-[#1d615c] text-[#f7f5f0]'
                : 'bg-[#e6e1d6] text-[#4a5956]'
            }`}
          >
            {settings.showBubbles ? 'Shown' : 'Hidden'}
          </button>
        </div>

        {/* Performance Mode */}
        <div className="py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-[#192422]">Graphics Quality</div>
            <div className="text-xs text-[#6e7d79]">Lighter mode helps older phones stay smooth</div>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ lowQuality: !settings.lowQuality })}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              settings.lowQuality
                ? 'bg-[#a36c24] text-[#f7f5f0]'
                : 'bg-[#1d615c] text-[#f7f5f0]'
            }`}
          >
            {settings.lowQuality ? 'Eco' : 'High'}
          </button>
        </div>

        {/* Install App (PWA) */}
        <div className="py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-[#192422]">Install App</div>
            <div className="text-xs text-[#6e7d79]">Play full-screen offline on your phone</div>
          </div>
          <PWAInstallButton />
        </div>

        {/* Manual Save & Backup */}
        <div className="py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[#192422]">Save Aquarium</div>
              <div className="text-xs text-[#6e7d79]">Stored offline on this device</div>
            </div>
            <button
              type="button"
              onClick={() => {
                saveNow();
                pushToast('Aquarium saved', 'Progress stored on this device.', 'success');
              }}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#e6e1d6] hover:bg-[#dad4c6] text-[#192422] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Save size={14} />
              Save now
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[36px] px-2.5 rounded-xl bg-[#f0ede6] hover:bg-[#e6e1d6] border border-[#192422]/10 text-[#192422] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download size={13} />
              Export backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[36px] px-2.5 rounded-xl bg-[#f0ede6] hover:bg-[#e6e1d6] border border-[#192422]/10 text-[#192422] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload size={13} />
              Restore backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
          </div>
        </div>

        {/* Reset with Confirmation */}
        <div className="py-3.5">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#b9533e]/35 text-[#b9533e] hover:bg-[#f4e6e2] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
              Reset aquarium
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-[#f4e6e2] border border-[#b9533e]/30">
              <p className="text-xs font-medium text-[#192422] mb-2.5">
                Start a brand-new aquarium? All saved fish, coins, and decorations will be cleared.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 min-h-[36px] rounded-lg bg-[#f7f5f0] text-[#192422] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetGame();
                    setConfirmReset(false);
                  }}
                  className="flex-1 min-h-[36px] rounded-lg bg-[#b9533e] text-[#f7f5f0] text-xs font-medium cursor-pointer"
                >
                  Confirm reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
