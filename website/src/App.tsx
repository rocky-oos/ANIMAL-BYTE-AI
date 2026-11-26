import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Cloud,
  CloudOff,
  Film,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import { COLOR_GRADE_PRESETS, STARTER_SPECIES } from '../shared/presets';
import type {
  AppNotification,
  CalendarEntry,
  DashboardSummary,
  MediaAsset,
  Project,
  RenderJob,
  SyncStatus,
  UserProfile,
  YouTubeUpload,
} from '../shared/types';
import { AuthGate } from './components/AuthGate';
import { AutoStudioView } from './components/AutoStudioView';
import { DashboardView } from './components/DashboardView';
import { PlatformsSettingsView } from './components/PlatformsSettingsView';
import { ProjectsMediaView } from './components/ProjectsMediaView';
import { VideoEditorView } from './components/VideoEditorView';
import { YouTubeCalendarView } from './components/YouTubeCalendarView';
import { api, setAuthToken } from './lib/api';
import { loadPendingMutations, runCloudSync } from './lib/syncEngine';

type NavTab = 'dashboard' | 'auto' | 'editor' | 'projects' | 'youtube' | 'platforms';

export default function App() {
  const [bootLoading, setBootLoading] = useState(true);
  const [hasUsers, setHasUsers] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced'
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJob[]>([]);
  const [calendarEntries, setCalendarEntries] = useState<CalendarEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [ytStatus, setYtStatus] = useState<{
    oauthConfigured: boolean;
    analytics: {
      connected: boolean;
      channelTitle: string | null;
      subscribers: number | null;
      totalViews: number | null;
      videoCount: number | null;
      error?: string;
    };
    uploads: YouTubeUpload[];
  } | null>(null);

  useEffect(() => {
    api
      .getAuthStatus()
      .then((res) => {
        setHasUsers(res.hasUsers);
        setGeminiConfigured(res.geminiConfigured);
      })
      .finally(() => setBootLoading(false));
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    try {
      const [sumRes, projRes, medRes, renRes, calRes, notifRes, ytRes] = await Promise.all([
        api.getDashboardSummary(),
        api.getProjects(),
        api.getMedia(),
        api.getRenders(),
        api.getCalendar(),
        api.getNotifications(),
        api.getYouTubeStatus(),
      ]);
      setSummary(sumRes);
      setProjects(projRes.projects);
      setMediaAssets(medRes.media);
      setRenderJobs(renRes.jobs);
      setCalendarEntries(calRes.entries);
      setNotifications(notifRes.notifications);
      setYtStatus(ytRes);
      setActiveProject((prev) => {
        if (prev) {
          return projRes.projects.find((p) => p.id === prev.id) ?? projRes.projects[0] ?? null;
        }
        return projRes.projects[0] ?? null;
      });
    } catch {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
      }
    }
  }, [user]);

  const handleSyncNow = useCallback(async () => {
    if (!user) return;
    setSyncingNow(true);
    try {
      const res = await runCloudSync(user.id);
      setSyncStatus(res.status);
      setPendingSyncCount(res.pendingCount);
      if (res.lastSyncedAt) setLastSyncedAt(res.lastSyncedAt);
      setSyncErrorMsg(res.errorMessage ?? null);
      if (res.status === 'synced') {
        await refreshWorkspace();
      }
    } finally {
      setSyncingNow(false);
    }
  }, [user, refreshWorkspace]);

  useEffect(() => {
    if (!user) return;
    const initialQueue = loadPendingMutations(user.id);
    setPendingSyncCount(initialQueue.length);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
    } else if (initialQueue.length > 0) {
      setSyncStatus('sync_pending');
      void handleSyncNow();
    } else {
      void refreshWorkspace().then(() => {
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
      });
    }

    const onOnline = () => {
      void handleSyncNow();
    };
    const onOffline = () => {
      setSyncStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const periodic = setInterval(() => {
      if (navigator.onLine) {
        void handleSyncNow();
      }
    }, 30000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(periodic);
    };
  }, [user, handleSyncNow, refreshWorkspace]);

  // Poll active FFmpeg render jobs every 2 seconds while any job is queued/processing
  useEffect(() => {
    if (!user) return;
    const hasPending = renderJobs.some((j) => j.status === 'queued' || j.status === 'processing');
    if (!hasPending) return;
    const timer = setInterval(() => {
      void api.getRenders().then((r) => setRenderJobs(r.jobs));
      void api.getDashboardSummary().then(setSummary);
      void api.getNotifications().then((n) => setNotifications(n.notifications));
    }, 2000);
    return () => clearInterval(timer);
  }, [user, renderJobs]);

  const handleOpenProject = (proj: Project) => {
    setActiveProject(proj);
    setActiveTab('editor');
    setMobileMenuOpen(false);
  };

  const handleCreateBlankProject = async () => {
    const res = await api.createProject({
      title: `Wildlife Cut ${new Date().toLocaleDateString()}`,
      species: STARTER_SPECIES[0].name,
      topic: 'Manual Documentary Edit',
      mode: 'manual',
      language: user?.preferredLanguage ?? 'en',
      aspectRatio: user?.defaultAspectRatio ?? '9:16',
      fps: 30,
      timeline: {
        tracks: [
          {
            id: 'track-v1',
            name: 'V1 Main Video',
            type: 'video',
            muted: false,
            locked: false,
            volume: 1,
            clips: mediaAssets[0]
              ? [
                  {
                    id: `v1-${Date.now()}`,
                    trackId: 'track-v1',
                    trackType: 'video',
                    mediaAssetId: mediaAssets[0].id,
                    mediaUrl: mediaAssets[0].url,
                    label: mediaAssets[0].name,
                    startSec: 0,
                    durationSec: 6,
                    trimStartSec: 0,
                    volume: 1,
                    speed: 1,
                    opacity: 1,
                    transition: 'cut',
                    transitionDurationSec: 0,
                    keyframe: 'ken_burns_in',
                    cropMode: 'cover',
                  },
                ]
              : [],
          },
          { id: 'track-v2', name: 'V2 B-Roll / Overlay', type: 'overlay', muted: false, locked: false, volume: 1, clips: [] },
          { id: 'track-a1', name: 'A1 Voiceover', type: 'audio', muted: false, locked: false, volume: 1, clips: [] },
          { id: 'track-a2', name: 'A2 Music & SFX', type: 'music', muted: false, locked: false, volume: 0.5, clips: [] },
          { id: 'track-t1', name: 'T1 Subtitles & Titles', type: 'text', muted: false, locked: false, volume: 1, clips: [] },
        ],
        totalDurationSec: mediaAssets[0] ? 6 : 0,
      },
      thumbnailUrl: COLOR_GRADE_PRESETS ? STARTER_SPECIES[0].starterImageUrl : undefined,
    });
    setProjects((prev) => [res.project, ...prev]);
    setActiveProject(res.project);
    setActiveTab('editor');
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore
    }
    setAuthToken(null);
    setUser(null);
  };

  if (bootLoading) {
    return (
      <div className="min-h-screen bg-[#090B0A] text-[#F1F5F2] flex items-center justify-center text-sm">
        Initializing ANIMAL BYTE AI Creator Studio...
      </div>
    );
  }

  if (!user) {
    return <AuthGate hasUsers={hasUsers} onAuthenticated={(u) => setUser(u)} />;
  }

  const navItems: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'auto', label: 'Auto Studio', icon: Sparkles },
    { id: 'editor', label: 'Video Editor', icon: Scissors },
    { id: 'projects', label: 'Projects & Media', icon: FolderOpen },
    { id: 'youtube', label: 'YouTube & Calendar', icon: Calendar },
    { id: 'platforms', label: 'Builds & Settings', icon: Package },
  ];

  const activeTitle = navItems.find((n) => n.id === activeTab)?.label ?? 'Studio';

  return (
    <div className="min-h-screen bg-[#090B0A] text-[#F1F5F2] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col justify-between bg-[#0D100F] border-r border-white/[0.08] p-4">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 py-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Film className="w-4 h-4" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              ANIMAL BYTE AI
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-600/15 text-emerald-400 border border-emerald-500/30'
                      : 'text-[#95A39B] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="flex items-center gap-2.5 px-2">
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-white/[0.1]"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">{user.name}</p>
              <p className="text-[11px] text-[#7E8C84] truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-3 py-2 rounded-lg text-xs text-[#95A39B] hover:text-white hover:bg-white/[0.04] flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 bg-[#0D100F] border-r border-white/[0.08] p-4 flex flex-col justify-between z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold text-white">ANIMAL BYTE AI</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1 text-[#95A39B]">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2.5 ${
                        activeTab === item.id ? 'bg-emerald-600/15 text-emerald-400' : 'text-[#95A39B]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full px-3 py-2 rounded-lg text-xs text-[#95A39B] hover:text-white flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Header */}
        <header className="h-14 border-b border-white/[0.08] bg-[#0D100F]/95 px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-[#C8D3CD] hover:bg-white/[0.06]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-white whitespace-nowrap truncate">
              Studio / {activeTitle}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#95A39B]">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'dashboard' ? 'text-white underline underline-offset-4' : ''
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('auto')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'auto' ? 'text-white underline underline-offset-4' : ''
              }`}
            >
              Auto Mode
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'editor' ? 'text-white underline underline-offset-4' : ''
              }`}
            >
              Manual Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('platforms')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'platforms' ? 'text-white underline underline-offset-4' : ''
              }`}
            >
              Builds & ZIP
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleSyncNow()}
              disabled={syncingNow}
              title={syncErrorMsg || 'Sync workspace across Web, Windows & Android'}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                syncStatus === 'synced'
                  ? 'bg-[#161B18] border-emerald-500/30 text-emerald-400 hover:bg-[#1E2622]'
                  : syncStatus === 'sync_pending'
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                    : syncStatus === 'offline'
                      ? 'bg-slate-800 border-white/[0.12] text-slate-300'
                      : 'bg-red-500/10 border-red-500/40 text-red-300'
              }`}
            >
              {syncingNow ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : syncStatus === 'offline' ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : syncStatus === 'sync_error' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {syncingNow
                  ? 'Syncing...'
                  : syncStatus === 'synced'
                    ? 'Synced'
                    : syncStatus === 'sync_pending'
                      ? `Sync Pending (${pendingSyncCount})`
                      : syncStatus === 'offline'
                        ? 'Offline'
                        : 'Sync Error'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('auto')}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Video</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              summary={summary}
              projects={projects}
              renderJobs={renderJobs}
              calendarEntries={calendarEntries}
              notifications={notifications}
              ytAnalytics={ytStatus?.analytics ?? null}
              onOpenProject={handleOpenProject}
              onNavigate={(tab) => setActiveTab(tab)}
              onRetryRender={async (jobId) => {
                await api.retryRender(jobId);
                void refreshWorkspace();
              }}
              onMarkNotificationsRead={async () => {
                await api.markNotificationsRead();
                void refreshWorkspace();
              }}
            />
          )}

          {activeTab === 'auto' && (
            <AutoStudioView
              geminiConfigured={geminiConfigured}
              mediaAssets={mediaAssets}
              onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
              onProjectCreated={(proj, openEditor) => {
                setProjects((prev) => [proj, ...prev]);
                setActiveProject(proj);
                if (openEditor) setActiveTab('editor');
                else setActiveTab('dashboard');
                void refreshWorkspace();
              }}
              onRenderQueued={() => void refreshWorkspace()}
            />
          )}

          {activeTab === 'editor' && (
            <VideoEditorView
              userId={user.id}
              project={activeProject}
              mediaAssets={mediaAssets}
              renderJobs={renderJobs}
              onProjectSaved={(updated) => {
                setActiveProject(updated);
                setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                setSyncStatus('synced');
                setLastSyncedAt(new Date().toISOString());
              }}
              onQueuedOffline={(count) => {
                setPendingSyncCount(count);
                setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'sync_pending');
              }}
              onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
              onRenderStarted={(job) => {
                setRenderJobs((prev) => [job, ...prev]);
                void refreshWorkspace();
              }}
              onCreateBlankProject={handleCreateBlankProject}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsMediaView
              projects={projects}
              mediaAssets={mediaAssets}
              onOpenProject={handleOpenProject}
              onCreateBlankProject={handleCreateBlankProject}
              onProjectDeleted={(id) => {
                setProjects((prev) => prev.filter((p) => p.id !== id));
                if (activeProject?.id === id) setActiveProject(null);
                void refreshWorkspace();
              }}
              onProjectUpdated={(updated) => {
                setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                if (activeProject?.id === updated.id) setActiveProject(updated);
              }}
              onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
              onMediaDeleted={(id) => setMediaAssets((prev) => prev.filter((m) => m.id !== id))}
              onWorkspaceRestored={() => void refreshWorkspace()}
            />
          )}

          {activeTab === 'youtube' && (
            <YouTubeCalendarView
              projects={projects}
              renderJobs={renderJobs}
              calendarEntries={calendarEntries}
              ytStatus={ytStatus}
              onRefreshData={() => void refreshWorkspace()}
            />
          )}

          {activeTab === 'platforms' && (
            <PlatformsSettingsView
              user={user}
              syncStatus={syncStatus}
              pendingSyncCount={pendingSyncCount}
              lastSyncedAt={lastSyncedAt}
              syncingNow={syncingNow}
              onSyncNow={() => void handleSyncNow()}
              onUserUpdated={(u) => setUser(u)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
