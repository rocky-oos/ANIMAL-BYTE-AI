import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  ImagePlus,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  Youtube,
} from 'lucide-react';
import type { CalendarEntry, Project, RenderJob, YouTubeChannelVideo, YouTubeUpload } from '../../shared/types';
import { api } from '../lib/api';

interface YouTubeCalendarViewProps {
  projects: Project[];
  renderJobs: RenderJob[];
  calendarEntries: CalendarEntry[];
  ytStatus: {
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
  } | null;
  onRefreshData: () => void;
}

export const YouTubeCalendarView: React.FC<YouTubeCalendarViewProps> = ({
  projects,
  renderJobs,
  calendarEntries,
  ytStatus,
  onRefreshData,
}) => {
  const [calTitle, setCalTitle] = useState('');
  const [calSpecies, setCalSpecies] = useState('Royal Bengal Tiger');
  const [calDate, setCalDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [calPlatform, setCalPlatform] = useState<'YouTube Shorts' | 'YouTube Video' | 'Instagram Reels'>(
    'YouTube Shorts'
  );
  const [calProjectId, setCalProjectId] = useState<string>('');
  const [calSeoTitle, setCalSeoTitle] = useState('');
  const [calSeoDesc, setCalSeoDesc] = useState('');
  const [calendarViewMode, setCalendarViewMode] = useState<'monthly' | 'weekly'>('monthly');
  const [calendarStatusFilter, setCalendarStatusFilter] = useState<string>('all');

  const completedRenders = renderJobs.filter((j) => j.status === 'completed');
  const [uploadRenderId, setUploadRenderId] = useState(completedRenders[0]?.id ?? '');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadTags, setUploadTags] = useState('wildlife, documentary, animalbyteai');
  const [uploadPrivacy, setUploadPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [uploadScheduleAt, setUploadScheduleAt] = useState('');
  const [explicitConsent, setExplicitConsent] = useState(false);

  // MY YOUTUBE VIDEOS state
  const [channelVideos, setChannelVideos] = useState<YouTubeChannelVideo[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videosError, setVideosError] = useState<string | null>(null);
  const [editingVideo, setEditingVideo] = useState<YouTubeChannelVideo | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editPrivacy, setEditPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [editConfirmChecked, setEditConfirmChecked] = useState(false);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [savingVideoEdit, setSavingVideoEdit] = useState(false);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChannelVideos = async () => {
    if (!ytStatus?.analytics.connected) {
      setChannelVideos([]);
      return;
    }
    setLoadingVideos(true);
    setVideosError(null);
    try {
      const res = await api.getMyYouTubeVideos();
      setChannelVideos(res.videos);
    } catch (err) {
      setVideosError(err instanceof Error ? err.message : 'Unable to load channel videos.');
    } finally {
      setLoadingVideos(false);
    }
  };

  useEffect(() => {
    void loadChannelVideos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ytStatus?.analytics.connected]);

  const filteredCalendar = useMemo(() => {
    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * 86400000);
    return calendarEntries.filter((entry) => {
      if (calendarStatusFilter !== 'all' && entry.status !== calendarStatusFilter) return false;
      if (calendarViewMode === 'weekly') {
        const dt = new Date(entry.scheduledDate);
        return dt >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1) && dt <= weekAhead;
      }
      return true;
    });
  }, [calendarEntries, calendarStatusFilter, calendarViewMode]);

  const handleAddCalendarEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const linked = projects.find((p) => p.id === calProjectId);
      await api.createCalendarEntry({
        projectId: calProjectId || null,
        title: calTitle.trim(),
        species: linked?.species || calSpecies,
        scheduledDate: calDate,
        platform: calPlatform,
        status: 'planned',
        seoTitle: calSeoTitle || linked?.aiContent?.seoTitle || calTitle,
        seoDescription: calSeoDesc || linked?.aiContent?.seoDescription || '',
        seoTags: linked?.aiContent?.tags ?? [],
        hashtags: linked?.aiContent?.hashtags ?? [],
      });
      setCalTitle('');
      setCalSeoTitle('');
      setCalSeoDesc('');
      onRefreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add calendar entry.');
    }
  };

  const handleConnectYouTube = async () => {
    setError(null);
    try {
      const res = await api.getYouTubeAuthUrl();
      window.location.href = res.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start YouTube OAuth flow.');
    }
  };

  const handleDisconnectYouTube = async () => {
    await api.disconnectYouTube();
    setChannelVideos([]);
    onRefreshData();
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!explicitConsent) {
      setError('You must check the explicit authorization box before publishing to your YouTube channel.');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const job = completedRenders.find((r) => r.id === uploadRenderId) ?? completedRenders[0];
      if (!job) throw new Error('Render a completed MP4 export first.');
      const res = await api.uploadToYouTube({
        projectId: job.projectId,
        renderJobId: job.id,
        title: uploadTitle.trim() || job.projectTitle,
        description: uploadDesc,
        tags: uploadTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        privacyStatus: uploadPrivacy,
        scheduledAt: uploadScheduleAt || null,
        userAuthorizedConfirmation: explicitConsent,
      });
      setMessage(`YouTube upload status: ${res.upload.status}`);
      setExplicitConsent(false);
      onRefreshData();
      void loadChannelVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'YouTube upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const openEditVideoModal = (vid: YouTubeChannelVideo) => {
    setEditingVideo(vid);
    setEditTitle(vid.title);
    setEditDesc(vid.description);
    setEditTags(vid.tags.join(', '));
    setEditPrivacy(vid.privacyStatus);
    setEditConfirmChecked(false);
    setThumbFile(null);
  };

  const handleSaveVideoUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    if (!editConfirmChecked) {
      setError('Confirm explicit authorization before modifying your live YouTube video.');
      return;
    }
    setSavingVideoEdit(true);
    setError(null);
    setMessage(null);
    try {
      await api.updateMyYouTubeVideo(editingVideo.videoId, {
        title: editTitle.trim(),
        description: editDesc,
        tags: editTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        privacyStatus: editPrivacy,
        categoryId: editingVideo.categoryId,
        userConfirmedUpdate: true,
      });
      if (thumbFile) {
        await api.replaceYouTubeThumbnail(editingVideo.videoId, thumbFile);
      }
      setMessage(`Updated YouTube video "${editTitle.trim()}".`);
      setEditingVideo(null);
      await loadChannelVideos();
      onRefreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update YouTube video.');
    } finally {
      setSavingVideoEdit(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">YouTube Creator Studio & Calendar</h1>
        <p className="text-sm text-[#95A39B]">
          Plan release schedules (Monthly & Weekly), upload rendered MP4s with explicit consent, and manage your real
          YouTube channel videos safely.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">{error}</div>
      )}
      {message && (
        <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {message}
        </div>
      )}

      {/* YouTube Channel Connection & Analytics */}
      <section className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400">
              <Youtube className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                {ytStatus?.analytics.connected
                  ? ytStatus.analytics.channelTitle || 'Authorized YouTube Channel'
                  : 'YouTube Channel Authorization'}
              </h2>
              <p className="text-xs text-[#95A39B]">
                {ytStatus?.oauthConfigured
                  ? 'Google OAuth 2.0 configured on server.'
                  : 'Configure YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, and YOUTUBE_REDIRECT_URI on the server to connect your real channel.'}
              </p>
            </div>
          </div>

          {ytStatus?.analytics.connected ? (
            <button
              type="button"
              onClick={handleDisconnectYouTube}
              className="px-3.5 py-2 rounded-lg bg-[#1A211E] hover:bg-red-500/20 border border-white/[0.08] text-xs font-medium text-white"
            >
              Disconnect Channel
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectYouTube}
              disabled={!ytStatus?.oauthConfigured}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Authorize YouTube OAuth</span>
            </button>
          )}
        </div>

        {ytStatus?.analytics.connected && (
          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/[0.06]">
            <div>
              <p className="text-xs text-[#95A39B]">Subscribers</p>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">
                {ytStatus.analytics.subscribers?.toLocaleString() ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#95A39B]">Total Channel Views</p>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">
                {ytStatus.analytics.totalViews?.toLocaleString() ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#95A39B]">Published Videos</p>
              <p className="font-mono text-xl font-semibold text-white tabular-nums">
                {ytStatus.analytics.videoCount?.toLocaleString() ?? '—'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* MY YOUTUBE VIDEOS */}
      <section className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">MY YOUTUBE VIDEOS</h2>
            <p className="text-xs text-[#95A39B]">
              Live videos fetched directly from your authorized channel. Edit titles, descriptions, tags, privacy, or
              replace thumbnails with explicit confirmation.
            </p>
          </div>
          {ytStatus?.analytics.connected && (
            <button
              type="button"
              onClick={() => void loadChannelVideos()}
              disabled={loadingVideos}
              className="px-3 py-1.5 rounded-lg bg-[#1A211E] hover:bg-[#232C28] border border-white/[0.08] text-xs font-medium text-white flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${loadingVideos ? 'animate-spin' : ''}`} />
              <span>{loadingVideos ? 'Loading...' : 'Refresh Videos'}</span>
            </button>
          )}
        </div>

        {videosError && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">{videosError}</div>
        )}

        {!ytStatus?.analytics.connected ? (
          <div className="p-6 rounded-lg bg-[#161B18] border border-white/[0.06] text-xs text-[#95A39B]">
            Authorize your YouTube channel above to view and manage your channel&apos;s uploaded videos, privacy status,
            statistics, and custom thumbnails.
          </div>
        ) : loadingVideos && channelVideos.length === 0 ? (
          <div className="p-6 rounded-lg bg-[#161B18] border border-white/[0.06] text-xs text-[#95A39B]">
            Fetching channel videos from YouTube Data API v3...
          </div>
        ) : channelVideos.length === 0 ? (
          <div className="p-6 rounded-lg bg-[#161B18] border border-white/[0.06] text-xs text-[#95A39B]">
            No uploaded videos were returned for this YouTube channel yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {channelVideos.map((vid) => (
              <div
                key={vid.videoId}
                className="bg-[#161B18] border border-white/[0.06] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-video bg-black">
                    {vid.thumbnailUrl && (
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono uppercase text-emerald-300">
                      {vid.privacyStatus}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h3 className="text-sm font-semibold text-white line-clamp-2">{vid.title}</h3>
                    <p className="text-[11px] font-mono text-[#7E8C84]">
                      Published {vid.publishedAt ? new Date(vid.publishedAt).toLocaleDateString() : '—'}
                    </p>
                    <p className="text-xs text-[#95A39B] line-clamp-2">{vid.description || 'No description'}</p>
                    <div className="flex items-center gap-3 pt-1 text-[11px] font-mono text-[#C8D3CD] tabular-nums">
                      <span>{vid.viewsCount?.toLocaleString() ?? '0'} views</span>
                      <span>{vid.likesCount?.toLocaleString() ?? '0'} likes</span>
                      <span>{vid.commentsCount?.toLocaleString() ?? '0'} comments</span>
                    </div>
                  </div>
                </div>
                <div className="px-4 py-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                  <a
                    href={vid.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </a>
                  <button
                    type="button"
                    onClick={() => openEditVideoModal(vid)}
                    className="px-3 py-1 rounded bg-[#222B27] hover:bg-emerald-600 text-white flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3 h-3" /> Edit / Thumbnail
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Content Calendar & SEO Planner */}
        <section className="xl:col-span-7 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <h2 className="font-display text-lg font-semibold text-white">Content Calendar & SEO Planner</h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex p-0.5 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs">
                <button
                  type="button"
                  onClick={() => setCalendarViewMode('monthly')}
                  className={`px-2.5 py-1 rounded-md ${
                    calendarViewMode === 'monthly' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarViewMode('weekly')}
                  className={`px-2.5 py-1 rounded-md ${
                    calendarViewMode === 'weekly' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                  }`}
                >
                  Weekly
                </button>
              </div>
              <select
                aria-label="Filter calendar status"
                value={calendarStatusFilter}
                onChange={(e) => setCalendarStatusFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs text-white"
              >
                <option value="all">All Statuses</option>
                <option value="planned">Planned</option>
                <option value="scripted">Scripted</option>
                <option value="ready">Ready</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <form
            onSubmit={handleAddCalendarEntry}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg bg-[#161B18] border border-white/[0.06]"
          >
            <input
              type="text"
              required
              value={calTitle}
              onChange={(e) => setCalTitle(e.target.value)}
              placeholder="Video release title..."
              className="px-3 py-2 rounded-lg bg-[#0D100F] border border-white/[0.08] text-xs text-white"
            />
            <select
              value={calProjectId}
              onChange={(e) => {
                setCalProjectId(e.target.value);
                const found = projects.find((p) => p.id === e.target.value);
                if (found) {
                  if (!calTitle) setCalTitle(found.title);
                  setCalSpecies(found.species);
                  if (found.aiContent) {
                    setCalSeoTitle(found.aiContent.seoTitle);
                    setCalSeoDesc(found.aiContent.seoDescription);
                  }
                }
              }}
              className="px-3 py-2 rounded-lg bg-[#0D100F] border border-white/[0.08] text-xs text-white"
            >
              <option value="">Link Project (Optional)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={calDate}
              onChange={(e) => setCalDate(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D100F] border border-white/[0.08] text-xs font-mono text-white"
            />
            <select
              value={calPlatform}
              onChange={(e) =>
                setCalPlatform(e.target.value as 'YouTube Shorts' | 'YouTube Video' | 'Instagram Reels')
              }
              className="px-3 py-2 rounded-lg bg-[#0D100F] border border-white/[0.08] text-xs text-white"
            >
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="YouTube Video">YouTube Video</option>
              <option value="Instagram Reels">Instagram Reels</option>
            </select>
            <input
              type="text"
              value={calSeoTitle}
              onChange={(e) => setCalSeoTitle(e.target.value)}
              placeholder="SEO Title..."
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0D100F] border border-white/[0.08] text-xs text-white"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add to Content Calendar
            </button>
          </form>

          <div className="divide-y divide-white/[0.06]">
            {filteredCalendar.length === 0 ? (
              <p className="py-6 text-xs text-[#7E8C84] text-center">No calendar entries match this view/filter.</p>
            ) : (
              filteredCalendar.map((entry) => (
                <div key={entry.id} className="py-3.5 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="date"
                        aria-label={`Reschedule ${entry.title}`}
                        value={entry.scheduledDate}
                        onChange={async (e) => {
                          await api.updateCalendarEntry(entry.id, { scheduledDate: e.target.value });
                          onRefreshData();
                        }}
                        className="px-1.5 py-0.5 rounded bg-[#161B18] border border-white/[0.08] font-mono text-emerald-400 text-[11px]"
                      />
                      <span className="text-[#7E8C84]">·</span>
                      <span className="text-[#C8D3CD]">{entry.platform}</span>
                    </div>
                    <p className="text-sm font-medium text-white truncate">{entry.seoTitle || entry.title}</p>
                    <p className="text-xs text-[#7E8C84] truncate">{entry.species}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={entry.status}
                      onChange={async (e) => {
                        await api.updateCalendarEntry(entry.id, {
                          status: e.target.value as CalendarEntry['status'],
                        });
                        onRefreshData();
                      }}
                      className="px-2 py-1 rounded bg-[#161B18] border border-white/[0.08] text-[11px] text-white"
                    >
                      <option value="planned">Planned</option>
                      <option value="scripted">Scripted</option>
                      <option value="ready">Ready</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="published">Published</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteCalendarEntry(entry.id);
                        onRefreshData();
                      }}
                      className="p-1.5 rounded hover:bg-red-500/15 text-[#7E8C84] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Authorized Upload & History */}
        <section className="xl:col-span-5 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-emerald-400" />
            <h2 className="font-display text-lg font-semibold text-white">Authorized YouTube Upload</h2>
          </div>

          <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="text-[#95A39B]">Completed MP4 Export</label>
              <select
                value={uploadRenderId}
                onChange={(e) => setUploadRenderId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              >
                {completedRenders.length === 0 ? (
                  <option value="">No completed MP4 exports yet</option>
                ) : (
                  completedRenders.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.projectTitle} ({r.width}×{r.height})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[#95A39B]">Video Title</label>
              <input
                type="text"
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Documentary title on YouTube..."
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#95A39B]">Description</label>
              <textarea
                rows={3}
                value={uploadDesc}
                onChange={(e) => setUploadDesc(e.target.value)}
                placeholder="Wildlife facts, chapters, and hashtags..."
                className="w-full p-2.5 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[#95A39B]">Privacy</label>
                <select
                  value={uploadPrivacy}
                  onChange={(e) => setUploadPrivacy(e.target.value as 'private' | 'unlisted' | 'public')}
                  className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[#95A39B]">Schedule Publish (Optional)</label>
                <input
                  type="datetime-local"
                  value={uploadScheduleAt}
                  onChange={(e) => setUploadScheduleAt(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] font-mono text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[#95A39B]">Tags (comma-separated)</label>
              <input
                type="text"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#161B18] border border-white/[0.08] cursor-pointer">
              <input
                type="checkbox"
                checked={explicitConsent}
                onChange={(e) => setExplicitConsent(e.target.checked)}
                className="mt-0.5 accent-emerald-500"
              />
              <span className="text-[11px] text-[#C8D3CD] leading-snug">
                I explicitly authorize ANIMAL BYTE AI to upload and schedule this video to my connected YouTube channel.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !ytStatus?.analytics.connected || completedRenders.length === 0}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-semibold text-white"
            >
              {busy ? 'Uploading to YouTube...' : 'Upload & Schedule Video'}
            </button>
          </form>

          {/* Upload History */}
          <div className="pt-4 border-t border-white/[0.06] space-y-2.5">
            <p className="text-xs font-medium text-[#C8D3CD]">Upload History</p>
            {(ytStatus?.uploads ?? []).length === 0 ? (
              <p className="text-xs text-[#7E8C84]">No YouTube uploads yet.</p>
            ) : (
              <div className="space-y-2">
                {ytStatus?.uploads.map((u) => (
                  <div key={u.id} className="p-3 rounded-lg bg-[#161B18] border border-white/[0.06] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white truncate">{u.title}</span>
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {u.status}
                      </span>
                    </div>
                    {u.errorMessage && <p className="text-red-300 text-[11px]">{u.errorMessage}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Edit Existing Live YouTube Video Modal */}
      {editingVideo && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveVideoUpdate}
            className="bg-[#111513] border border-white/[0.1] rounded-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="font-display text-base font-semibold text-white">Edit YouTube Video</h3>
              <button
                type="button"
                onClick={() => setEditingVideo(null)}
                className="text-[#95A39B] hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[#95A39B]">Video Title</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#95A39B]">Description</label>
              <textarea
                rows={4}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[#95A39B]">Privacy Status</label>
                <select
                  value={editPrivacy}
                  onChange={(e) => setEditPrivacy(e.target.value as 'private' | 'unlisted' | 'public')}
                  className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[#95A39B]">Replace Thumbnail (JPG/PNG &lt; 2MB)</label>
                <label className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-dashed border-white/[0.15] text-[#C8D3CD] flex items-center gap-1.5 cursor-pointer truncate">
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{thumbFile ? thumbFile.name : 'Choose image...'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[#95A39B]">Tags (comma-separated)</label>
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 cursor-pointer">
              <input
                type="checkbox"
                checked={editConfirmChecked}
                onChange={(e) => setEditConfirmChecked(e.target.checked)}
                className="mt-0.5 accent-emerald-500"
              />
              <span className="text-[11px] text-amber-200 leading-snug">
                I confirm I want to modify this existing video on my live YouTube channel.
              </span>
            </label>

            <button
              type="submit"
              disabled={savingVideoEdit}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-semibold text-white"
            >
              {savingVideoEdit ? 'Saving Changes to YouTube...' : 'Save Live YouTube Changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
