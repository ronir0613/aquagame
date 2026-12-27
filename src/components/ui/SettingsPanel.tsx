import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  CloudDownload,
  CloudUpload,
  Download,
  LogOut,
  MousePointerClick,
  Music,
  RotateCcw,
  Save,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SOUNDSCAPES } from '../../data/decorations';
import {
  loadAquariumFromCloud,
  saveAquariumToCloud,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeToAuth,
} from '../../lib/firebase';
import { useGameStore } from '../../store/gameStore';
import { audioEngine } from '../../systems/AudioSystem';
import { exportSaveJson, loadGameState, validateAndImportSaveJson } from '../../systems/SaveSystem';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendBrowserNotification,
} from '../../utils/notifications';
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
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudBusy, setCloudBusy] = useState<'save' | 'load' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeToAuth((nextUser) => setUser(nextUser));
  }, []);

  const handleGoogleSignIn = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      const signedIn = await signInWithGoogleAccount();
      audioEngine.playToggle(true);
      pushToast(
        'Signed in',
        signedIn.displayName ? `Welcome, ${signedIn.displayName}` : 'Google account connected.',
        'success'
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        pushToast('Sign-in failed', 'Please allow pop-ups and try again.', 'warning');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signOutAccount();
      audioEngine.playToggle(false);
      pushToast('Signed out', 'Your local aquarium save is safe on this device.', 'info');
    } catch {
      pushToast('Sign-out failed', 'Please try again.', 'warning');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCloudSave = async () => {
    if (!user || cloudBusy) return;
    setCloudBusy('save');
    try {
      saveNow();
      const snapshot = loadGameState();
      if (!snapshot) {
        pushToast('Nothing to save', 'Try saving locally first.', 'warning');
        return;
      }
      await saveAquariumToCloud(user, snapshot);
      pushToast('Saved to cloud', 'Your aquarium is safely backed up.', 'success');
    } catch {
      pushToast('Cloud save failed', 'Check your connection and try again.', 'warning');
    } finally {
      setCloudBusy(null);
    }
  };

  const handleCloudLoad = async () => {
    if (!user || cloudBusy) return;
    setCloudBusy('load');
    try {
      const restored = await loadAquariumFromCloud(user);
      if (!restored) {
        pushToast('No cloud save yet', 'Save your tank to the cloud first.', 'info');
        return;
      }
      pushToast('Cloud save restored', 'Reloading your aquarium...', 'success');
      window.setTimeout(() => window.location.reload(), 450);
    } catch {
      pushToast('Cloud load failed', 'Check your connection and try again.', 'warning');
    } finally {
      setCloudBusy(null);
    }
  };

  const sfxEnabled = settings.sfxEnabled ?? true;
  const notif = settings.notifications ?? {
    enabled: true,
    waterAlerts: true,
    feedingReminders: true,
    healthAlerts: true,
    dailyRewardReminders: true,
    desktopNotifications: false,
  };

  const updateNotif = (partial: Partial<typeof notif>) => {
    const next = { ...notif, ...partial };
    updateSettings({ notifications: next });
  };

  const handleToggleDesktopNotif = async () => {
    if (notif.desktopNotifications) {
      audioEngine.playToggle(false);
      updateNotif({ desktopNotifications: false });
      return;
    }
    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      audioEngine.playToggle(true);
      updateNotif({ desktopNotifications: true, enabled: true });
      sendBrowserNotification('Fish Out · Alerts Active', 'You will receive gentle care alerts.');
      pushToast('Browser alerts enabled', 'You will be notified if your tank needs care.', 'success');
    } else if (perm === 'unsupported') {
      pushToast('Browser alerts unavailable', 'In-app toast alerts are still active.', 'info');
    } else {
      pushToast('Permission blocked', 'Allow notifications in browser settings anytime.', 'warning');
    }
  };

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
        {/* Account & Optional Google Sign-In */}
        <div className="py-3">
          <div className="text-sm font-medium text-[#192422]">Account & Cloud Save</div>
          <div className="text-xs text-[#6e7d79] mb-2.5">
            Optional Google sign-in to back up your aquarium
          </div>

          {user ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#f0ede6] border border-[#192422]/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName ?? 'Profile'}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#192422]/10"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#192422] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {(user.displayName ?? user.email ?? 'U').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#192422] truncate">
                      {user.displayName || 'Aquarium Keeper'}
                    </div>
                    {user.email && (
                      <div className="text-[10px] text-[#6e7d79] truncate">{user.email}</div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={authBusy}
                  className="min-h-[30px] px-2.5 rounded-lg bg-[#e6e1d6] hover:bg-[#dad4c6] text-[#32403d] text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <LogOut size={12} />
                  Sign out
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCloudSave()}
                  disabled={cloudBusy !== null}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CloudUpload size={13} />
                  {cloudBusy === 'save' ? 'Saving...' : 'Save to Cloud'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCloudLoad()}
                  disabled={cloudBusy !== null}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[#f0ede6] hover:bg-[#e6e1d6] border border-[#192422]/10 text-[#192422] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CloudDownload size={13} />
                  {cloudBusy === 'load' ? 'Loading...' : 'Load Cloud'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={authBusy}
              className="w-full min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-[#f4f4f2] border border-[#192422]/15 text-[#192422] text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {authBusy ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>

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
          <div className="mt-2.5 flex items-center justify-between gap-3 pt-2.5 border-t border-[#192422]/8">
            <div className="flex items-center gap-1.5 text-xs text-[#32403d]">
              <MousePointerClick size={14} className="text-[#1d615c]" />
              <span>Button Click Sounds</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !sfxEnabled;
                audioEngine.setSfxEnabled(next);
                if (next) audioEngine.playToggle(true);
                updateSettings({ sfxEnabled: next });
              }}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                sfxEnabled
                  ? 'bg-[#1d615c] text-[#f7f5f0]'
                  : 'bg-[#e6e1d6] text-[#4a5956]'
              }`}
            >
              {sfxEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Notifications */}
        <div className="py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[#192422] flex items-center gap-1.5">
                <Bell size={14} className="text-[#1d615c]" />
                Notifications
              </div>
              <div className="text-xs text-[#6e7d79]">Gentle reminders & water alerts</div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !notif.enabled;
                audioEngine.playToggle(next);
                updateNotif({ enabled: next });
              }}
              className={`min-h-[34px] px-3.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                notif.enabled
                  ? 'bg-[#1d615c] text-[#f7f5f0]'
                  : 'bg-[#e6e1d6] text-[#4a5956]'
              }`}
            >
              {notif.enabled ? 'On' : 'Off'}
            </button>
          </div>

          {notif.enabled && (
            <div className="space-y-1.5 pl-1">
              <NotifToggleRow
                label="Water chemistry alerts"
                description="NH₃, NO₂ & low oxygen spikes"
                checked={notif.waterAlerts}
                onToggle={() => {
                  audioEngine.playToggle(!notif.waterAlerts);
                  updateNotif({ waterAlerts: !notif.waterAlerts });
                }}
              />
              <NotifToggleRow
                label="Fish health warnings"
                description="Illness & temperature warnings"
                checked={notif.healthAlerts}
                onToggle={() => {
                  audioEngine.playToggle(!notif.healthAlerts);
                  updateNotif({ healthAlerts: !notif.healthAlerts });
                }}
              />
              <NotifToggleRow
                label="Feeding reminders"
                description="When fish get hungry"
                checked={notif.feedingReminders}
                onToggle={() => {
                  audioEngine.playToggle(!notif.feedingReminders);
                  updateNotif({ feedingReminders: !notif.feedingReminders });
                }}
              />
              <NotifToggleRow
                label="Daily reward reminders"
                description="Streak gift ready indicator"
                checked={notif.dailyRewardReminders}
                onToggle={() => {
                  audioEngine.playToggle(!notif.dailyRewardReminders);
                  updateNotif({ dailyRewardReminders: !notif.dailyRewardReminders });
                }}
              />
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#192422]/8">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#192422]">Browser Pop-ups</div>
                  <div className="text-[10px] text-[#6e7d79]">
                    {notifPerm === 'unsupported'
                      ? 'Unavailable in this view (in-app active)'
                      : notifPerm === 'denied'
                      ? 'Blocked by browser settings'
                      : notif.desktopNotifications
                      ? 'Active while tab is open'
                      : 'Optional desktop notifications'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {notif.desktopNotifications && notifPerm === 'granted' && (
                    <button
                      type="button"
                      onClick={() => {
                        sendBrowserNotification(
                          'Fish Out · Test Alert',
                          'Your aquarium notifications are working!'
                        );
                        pushToast('Test sent', 'Check your notification tray.', 'info');
                      }}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422] text-[11px] font-medium cursor-pointer"
                    >
                      Test
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleDesktopNotif()}
                    disabled={notifPerm === 'unsupported'}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      notif.desktopNotifications
                        ? 'bg-[#1d615c] text-[#f7f5f0]'
                        : 'bg-[#e6e1d6] text-[#4a5956]'
                    }`}
                  >
                    {notif.desktopNotifications ? 'On' : 'Enable'}
                  </button>
                </div>
              </div>
            </div>
          )}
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

function NotifToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="min-w-0">
        <div className="text-xs font-medium text-[#192422]">{label}</div>
        <div className="text-[10px] text-[#6e7d79]">{description}</div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium transition-colors shrink-0 cursor-pointer ${
          checked
            ? 'bg-[#e2eeec] text-[#1d615c] border border-[#1d615c]/30'
            : 'bg-[#ebe7de] text-[#6e7d79] border border-transparent'
        }`}
      >
        {checked ? 'On' : 'Off'}
      </button>
    </div>
  );
}
