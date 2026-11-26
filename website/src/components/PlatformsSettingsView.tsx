import React, { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  Monitor,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import type { AspectRatio, ContentLanguage, SyncStatus, UserProfile } from '../../shared/types';
import { api } from '../lib/api';

interface PlatformsSettingsViewProps {
  user: UserProfile;
  syncStatus?: SyncStatus;
  pendingSyncCount?: number;
  lastSyncedAt?: string | null;
  syncingNow?: boolean;
  onSyncNow?: () => void;
  onUserUpdated: (user: UserProfile) => void;
}

export const PlatformsSettingsView: React.FC<PlatformsSettingsViewProps> = ({
  user,
  syncStatus = 'synced',
  pendingSyncCount = 0,
  lastSyncedAt = null,
  syncingNow = false,
  onSyncNow,
  onUserUpdated,
}) => {
  const [name, setName] = useState(user.name);
  const [preferredLanguage, setPreferredLanguage] = useState<ContentLanguage>(user.preferredLanguage);
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<AspectRatio>(user.defaultAspectRatio);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [deliverables, setDeliverables] = useState<{
    structurePresent: boolean;
    webProductionBuilt: boolean;
    zipExists: boolean;
    zipFileName?: string;
    zipSizeBytes: number;
    zipEntryCount: number;
    zipDownloadUrl: string;
    bundleSizeBytes: number;
    githubWorkflowPath?: string | null;
    githubWorkflowInZip?: boolean;
    cloudLimits?: {
      architecture: string;
      publicCloudUrl: string | null;
      freeTierNotes: string[];
    };
    platforms: Array<{
      id: string;
      name: string;
      compiled: boolean;
      artifact: string;
      downloadUrl?: string | null;
      note: string;
    }>;
  } | null>(null);
  const [buildingZip, setBuildingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [zipStatus, setZipStatus] = useState<string | null>(null);

  const loadDeliverables = async () => {
    try {
      const res = await api.getDeliverablesStatus();
      setDeliverables(res);
    } catch {
      // Ignore transient
    }
  };

  useEffect(() => {
    void loadDeliverables();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await api.updateProfile({
        name: name.trim() || user.name,
        preferredLanguage,
        defaultAspectRatio,
      });
      onUserUpdated(res.user);
      setSaveMsg('Studio preferences saved & queued for cross-device sync.');
    } finally {
      setSaving(false);
    }
  };

  const handleBuildAndDownloadZip = async () => {
    setBuildingZip(true);
    setZipError(null);
    setZipStatus(null);
    try {
      const buildRes = await api.buildZip();
      await loadDeliverables();
      const blob = await api.downloadZipBlob(buildRes.zipDownloadUrl);
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = blobUrl;
      a.download = buildRes.zipFileName || 'ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      }, 1500);
      setZipStatus(
        `Verified ZIP downloaded (${(blob.size / (1024 * 1024)).toFixed(2)} MB · ${buildRes.zipEntryCount} files).`
      );
    } catch (err) {
      setZipError(err instanceof Error ? err.message : 'Failed to build or download ZIP archive.');
    } finally {
      setBuildingZip(false);
    }
  };

  const publicOrigin =
    deliverables?.cloudLimits?.publicCloudUrl ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Multi-Platform Builds, Cloud Sync & Settings</h1>
        <p className="text-sm text-[#95A39B]">
          Manage your cross-network account, review free-tier cloud limits, inspect platform builds, and download
          ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: User Profile & Cross-Network Cloud Sync */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-white/[0.06]">
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-white/[0.1]"
              />
              <div>
                <h2 className="font-display text-base font-semibold text-white">{user.name}</h2>
                <p className="text-xs text-[#95A39B]">
                  {user.email} · {user.role.toUpperCase()}
                </p>
              </div>
            </div>

            {saveMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                {saveMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C8D3CD] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-400" /> Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C8D3CD]">Default Language</label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as ContentLanguage)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs text-white"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C8D3CD]">Default Format</label>
                <select
                  value={defaultAspectRatio}
                  onChange={(e) => setDefaultAspectRatio(e.target.value as AspectRatio)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs text-white"
                >
                  <option value="9:16">9:16 Shorts</option>
                  <option value="16:9">16:9 Documentary</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Studio Preferences'}</span>
            </button>
          </form>

          {/* Cross-Device Cloud Sync Diagnostics */}
          <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-emerald-400" />
                <h2 className="font-display text-base font-semibold text-white">Cross-Network Cloud Sync</h2>
              </div>
              {onSyncNow && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncingNow}
                  className="px-3 py-1.5 rounded-lg bg-[#1A211E] hover:bg-[#232C28] border border-white/[0.08] text-xs font-medium text-white flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${syncingNow ? 'animate-spin' : ''}`} />
                  <span>{syncingNow ? 'Syncing...' : 'Sync Now'}</span>
                </button>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#95A39B]">Sync State</span>
                <span className="font-mono text-white uppercase">{syncStatus.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#95A39B]">Offline Pending Queue</span>
                <span className="font-mono text-white tabular-nums">{pendingSyncCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#95A39B]">Last Synced</span>
                <span className="font-mono text-[#C8D3CD]">
                  {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : 'Active session'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0D100F] border border-white/[0.06] space-y-1.5 text-xs">
              <p className="text-[#95A39B] font-medium">Public HTTPS Endpoint (for Windows EXE & Android APK):</p>
              <p className="font-mono text-emerald-400 break-all select-all">{publicOrigin}</p>
              <p className="text-[11px] text-[#7E8C84]">
                Enter this HTTPS URL and your account email/password on Windows Desktop at home or Android at the office.
                No shared Wi-Fi or LAN required.
              </p>
            </div>

            <div className="space-y-1.5 pt-1 text-[11px] text-[#95A39B]">
              <p className="font-medium text-[#C8D3CD] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Free-Tier Cloud & Quota Notes
              </p>
              <ul className="space-y-1 list-disc pl-4 text-[#7E8C84]">
                {(deliverables?.cloudLimits?.freeTierNotes ?? [
                  'Supabase Free Tier limits: 500 MB PostgreSQL metadata storage, 1 GB object storage, 5 GB egress/month.',
                  'Heavy MP4 video encoding runs locally on Windows (ffmpeg-static) and Android (FFmpegKit).',
                ]).map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Deliverables & COMPLETE RELEASE ZIP */}
        <div className="lg:col-span-7 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">ANIMAL BYTE AI Complete Release ZIP</h2>
              <p className="text-xs text-[#95A39B]">
                Full source code, Cloud Supabase schema, documentation, GitHub Actions CI, Windows Electron & Android Flutter
                {deliverables?.zipExists
                  ? ` (${(deliverables.zipSizeBytes / (1024 * 1024)).toFixed(2)} MB · ${deliverables.zipEntryCount} files)`
                  : '.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleBuildAndDownloadZip}
              disabled={buildingZip}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Archive className="w-4 h-4" />
              <span>
                {buildingZip
                  ? 'Packaging & Verifying ZIP...'
                  : deliverables?.zipExists
                    ? `Download Complete ZIP (${(deliverables.zipSizeBytes / (1024 * 1024)).toFixed(2)} MB)`
                    : 'Build & Download Complete ZIP'}
              </span>
            </button>
          </div>

          {zipError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">{zipError}</div>
          )}
          {zipStatus && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
              {zipStatus}
            </div>
          )}

          <div className="space-y-3">
            {(deliverables?.platforms ?? []).map((plat) => (
              <div key={plat.id} className="p-4 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {plat.id === 'windows' ? (
                      <Monitor className="w-4 h-4 text-emerald-400" />
                    ) : plat.id === 'android' ? (
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Download className="w-4 h-4 text-emerald-400" />
                    )}
                    <span className="text-sm font-semibold text-white">{plat.name}</span>
                  </div>
                  {plat.compiled ? (
                    <span className="text-xs font-medium text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Compiled & Verified
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-amber-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> CI Workflow Ready
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[#A5B1AA]">{plat.artifact}</p>
                <p className="text-xs text-[#7E8C84]">{plat.note}</p>
                {plat.compiled && plat.downloadUrl && plat.id !== 'web' && (
                  <a
                    href={plat.downloadUrl}
                    download
                    className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Compiled {plat.id === 'windows' ? 'EXE' : 'APK'}
                  </a>
                )}
              </div>
            ))}
          </div>

          {deliverables?.githubWorkflowPath ? (
            <div className="p-3.5 rounded-lg bg-[#0D100F] border border-white/[0.06] text-xs text-[#A5B1AA] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-white">GitHub Actions Multi-Platform CI Pipeline</p>
                <span className="text-emerald-400 font-medium">
                  {deliverables.githubWorkflowInZip ? 'Verified on disk & in ZIP' : 'Verified on disk'}
                </span>
              </div>
              <p className="font-mono text-emerald-400">{deliverables.githubWorkflowPath}</p>
              <p className="text-[#7E8C84]">
                Automatically builds the Website/Backend bundle, Windows NSIS installer (ANIMAL BYTE AI.exe) on
                windows-latest, and signed Android APK (ANIMAL BYTE AI.apk) on ubuntu-latest with Flutter & Android SDK.
              </p>
            </div>
          ) : deliverables ? (
            <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 space-y-1">
              <p className="font-medium">GitHub Actions Workflow Missing</p>
              <p>Expected .github/workflows/build-distributables.yml was not found on disk.</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
