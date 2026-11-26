import React from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Film,
  HardDrive,
  Play,
  RefreshCw,
  Scissors,
  Sparkles,
  Youtube,
} from 'lucide-react';
import type {
  AppNotification,
  CalendarEntry,
  DashboardSummary,
  Project,
  RenderJob,
} from '../../shared/types';
import { formatTimecode } from '../../shared/wildlifeEngine';

interface DashboardViewProps {
  summary: DashboardSummary | null;
  projects: Project[];
  renderJobs: RenderJob[];
  calendarEntries: CalendarEntry[];
  notifications: AppNotification[];
  ytAnalytics: {
    connected: boolean;
    channelTitle: string | null;
    subscribers: number | null;
    totalViews: number | null;
    videoCount: number | null;
  } | null;
  onOpenProject: (project: Project) => void;
  onNavigate: (tab: 'auto' | 'editor' | 'projects' | 'youtube' | 'platforms') => void;
  onRetryRender: (jobId: string) => void;
  onMarkNotificationsRead: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  projects,
  renderJobs,
  calendarEntries,
  notifications,
  ytAnalytics,
  onOpenProject,
  onNavigate,
  onRetryRender,
  onMarkNotificationsRead,
}) => {
  const storagePct = summary
    ? Math.min(100, Math.round((summary.storageUsedBytes / Math.max(1, summary.storageQuotaBytes)) * 100))
    : 0;

  return (
    <div className="space-y-8">
      {/* Hero Launch Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#111513] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-emerald-400">Production Command</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white [text-wrap:balance]">
              Wildlife Documentary & Shorts Pipeline
            </h1>
            <p className="text-sm text-[#95A39B] max-w-2xl">
              Generate species scripts and storyboards in Auto Mode, refine cuts, color grade, and voiceover in the
              multi-track Manual Editor, or export MP4s directly via FFmpeg.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('auto')}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Start Auto Mode</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="px-4 py-2.5 rounded-lg bg-[#1A211E] hover:bg-[#222B27] border border-white/[0.08] text-sm font-medium text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Scissors className="w-4 h-4 text-emerald-400" />
              <span>Open Video Editor</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('platforms')}
              className="px-4 py-2.5 rounded-lg bg-transparent hover:bg-white/[0.04] border border-white/[0.08] text-sm font-medium text-[#C8D3CD] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Platform Builds & ZIP</span>
            </button>
          </div>
        </div>

        {/* Storage & Channel Summary */}
        <div className="lg:col-span-4 bg-[#111513] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#95A39B]">Workspace Storage</span>
            <HardDrive className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-xl font-semibold text-white tabular-nums">
                {formatBytes(summary?.storageUsedBytes ?? 0)}
              </span>
              <span className="font-mono text-xs text-[#7E8C84] tabular-nums">
                of {formatBytes(summary?.storageQuotaBytes ?? 5368709120)}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#1C231F] overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.max(2, storagePct)}%` }} />
            </div>
          </div>
          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-[#95A39B]">YouTube Channel</span>
            {ytAnalytics?.connected ? (
              <span className="text-emerald-400 font-medium truncate max-w-[180px]">
                {ytAnalytics.channelTitle || 'Connected'}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('youtube')}
                className="text-[#C8D3CD] hover:text-emerald-400 underline underline-offset-4 whitespace-nowrap"
              >
                Connect OAuth
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-5">
          <p className="text-xs text-[#95A39B]">Total Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {summary?.totalProjects ?? projects.length}
          </p>
        </div>
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-5">
          <p className="text-xs text-[#95A39B]">Videos Created</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
            {summary?.videosCreated ?? 0}
          </p>
        </div>
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-5">
          <p className="text-xs text-[#95A39B]">Completed Exports</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
            {summary?.completedExports ?? 0}
          </p>
        </div>
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-5">
          <p className="text-xs text-[#95A39B]">Pending Render Jobs</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
            {summary?.pendingRenderJobs ?? 0}
          </p>
        </div>
      </section>

      {/* Recent Projects & Render Queue */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Projects */}
        <div className="xl:col-span-7 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Recent Projects</h2>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
            >
              View All Projects
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Film className="w-8 h-8 text-[#5C6961] mx-auto" />
              <p className="text-sm text-[#95A39B]">No documentary projects yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('auto')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white"
              >
                Create First Wildlife Video
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {projects.slice(0, 5).map((project) => (
                <div
                  key={project.id}
                  className="py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-16 h-10 rounded-md overflow-hidden bg-[#19201C] shrink-0">
                      <img
                        src={project.thumbnailUrl}
                        alt={project.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{project.title}</p>
                      <p className="text-xs text-[#95A39B] truncate">
                        {project.species} · {project.mode.toUpperCase()} · {project.aspectRatio} ·{' '}
                        <span className="font-mono tabular-nums">{formatTimecode(project.durationSec, project.fps)}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="px-3 py-1.5 rounded-lg bg-[#1A211E] hover:bg-emerald-600 text-xs font-medium text-white transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Render & Production Queue */}
        <div className="xl:col-span-5 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">FFmpeg Render Queue</h2>
            <span className="font-mono text-xs text-[#7E8C84] tabular-nums">{renderJobs.length} jobs</span>
          </div>

          {renderJobs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Clock className="w-7 h-7 text-[#5C6961] mx-auto" />
              <p className="text-sm text-[#95A39B]">No exports queued yet.</p>
              <p className="text-xs text-[#6E7C74]">Open a project in the Video Editor and click Export MP4.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {renderJobs.slice(0, 6).map((job) => (
                <div key={job.id} className="p-3.5 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{job.projectTitle}</p>
                      <p className="text-[11px] font-mono text-[#95A39B] tabular-nums">
                        {job.width}×{job.height} · {job.fps}fps · {job.bitrateKbps}kbps
                      </p>
                    </div>
                    {job.status === 'completed' && (
                      <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                      </span>
                    )}
                    {job.status === 'failed' && (
                      <span className="text-[11px] font-medium text-red-400 flex items-center gap-1 whitespace-nowrap">
                        <AlertCircle className="w-3.5 h-3.5" /> Failed
                      </span>
                    )}
                    {(job.status === 'queued' || job.status === 'processing') && (
                      <span className="text-[11px] font-mono text-amber-400 tabular-nums whitespace-nowrap">
                        {job.progress}%
                      </span>
                    )}
                  </div>

                  {(job.status === 'queued' || job.status === 'processing') && (
                    <div className="w-full h-1.5 rounded-full bg-[#090B0A] overflow-hidden">
                      <div className="h-full bg-emerald-500 transition-all" style={{ width: `${job.progress}%` }} />
                    </div>
                  )}

                  {job.errorMessage && <p className="text-[11px] text-red-300">{job.errorMessage}</p>}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {job.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onRetryRender(job.id)}
                        className="px-2.5 py-1 rounded bg-[#222B27] hover:bg-emerald-600 text-[11px] font-medium text-white flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Retry
                      </button>
                    )}
                    {job.status === 'completed' && job.outputUrl && (
                      <a
                        href={job.outputUrl}
                        download
                        className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600 text-[11px] font-medium text-emerald-300 hover:text-white transition-colors flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> Download MP4 ({formatBytes(job.outputSizeBytes)})
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Row: Content Calendar, YouTube Analytics, Notifications */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Content Calendar */}
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-base font-semibold text-white">Content Calendar</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('youtube')}
              className="text-xs text-emerald-400 hover:text-emerald-300"
            >
              Manage
            </button>
          </div>
          {calendarEntries.length === 0 ? (
            <p className="text-xs text-[#95A39B]">No scheduled releases yet.</p>
          ) : (
            <div className="space-y-3">
              {calendarEntries.slice(0, 4).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="text-white font-medium truncate">{entry.title}</p>
                    <p className="text-[#7E8C84] truncate">
                      {entry.platform} · {entry.status}
                    </p>
                  </div>
                  <span className="font-mono text-[#A5B1AA] tabular-nums shrink-0">{entry.scheduledDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* YouTube Channel Analytics */}
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Youtube className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-base font-semibold text-white">Channel Analytics</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('youtube')}
              className="text-xs text-emerald-400 hover:text-emerald-300"
            >
              Studio
            </button>
          </div>

          {ytAnalytics?.connected ? (
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div>
                <p className="text-[11px] text-[#7E8C84]">Subscribers</p>
                <p className="font-mono text-lg font-semibold text-white tabular-nums">
                  {ytAnalytics.subscribers?.toLocaleString() ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#7E8C84]">Views</p>
                <p className="font-mono text-lg font-semibold text-white tabular-nums">
                  {ytAnalytics.totalViews?.toLocaleString() ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#7E8C84]">Videos</p>
                <p className="font-mono text-lg font-semibold text-white tabular-nums">
                  {ytAnalytics.videoCount?.toLocaleString() ?? '—'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-[#95A39B] leading-relaxed">
                YouTube Analytics displays live channel metrics only after explicit OAuth authorization.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('youtube')}
                className="px-3 py-1.5 rounded-lg bg-[#1A211E] hover:bg-[#232C28] text-xs font-medium text-white"
              >
                Configure YouTube Authorization
              </button>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-base font-semibold text-white">Notifications</h3>
            </div>
            <button
              type="button"
              onClick={onMarkNotificationsRead}
              className="text-xs text-[#95A39B] hover:text-white"
            >
              Mark read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#95A39B]">No notifications.</p>
          ) : (
            <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
              {notifications.slice(0, 5).map((n) => (
                <div key={n.id} className={`text-xs space-y-0.5 ${n.isRead ? 'opacity-65' : ''}`}>
                  <p className="font-medium text-white">{n.title}</p>
                  <p className="text-[#95A39B] leading-snug">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
