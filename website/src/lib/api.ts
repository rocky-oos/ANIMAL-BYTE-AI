import type {
  AIWildlifeContent,
  AppNotification,
  AspectRatio,
  CalendarEntry,
  ContentLanguage,
  CreationMode,
  DashboardSummary,
  MediaAsset,
  Project,
  RenderJob,
  SyncMutation,
  TimelineState,
  UserProfile,
  YouTubeChannelVideo,
  YouTubeUpload,
} from '../../shared/types';

// Keep auth token strictly in JS memory (never in localStorage/sessionStorage)
let memoryToken: string | null = null;

const API_BASE = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '').replace(
  /\/+$/,
  ''
);

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path}`;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(resolveApiUrl(url), { ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    const errObj = data as { error?: string };
    throw new Error(errObj.error || `Request failed (${res.status})`);
  }

  return data as T;
}

export const api = {
  getAuthStatus: () =>
    apiFetch<{ hasUsers: boolean; geminiConfigured: boolean; youtubeConfigured: boolean }>('/api/auth/status'),

  register: (payload: { email: string; name: string; password: string }) =>
    apiFetch<{ user: UserProfile; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: { name: string; preferredLanguage: ContentLanguage; defaultAspectRatio: AspectRatio }) =>
    apiFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getDashboardSummary: () => apiFetch<DashboardSummary>('/api/dashboard/summary'),

  getAiStatus: () =>
    apiFetch<{ geminiConfigured: boolean; model: string; offlineEngineAvailable: boolean }>('/api/ai/status'),

  generateWildlifeContent: (payload: {
    species: string;
    topic: string;
    language: ContentLanguage;
    engine: 'gemini' | 'offline-template';
    sceneCount?: number;
    targetDurationSec?: 15 | 30 | 45 | 60;
  }) =>
    apiFetch<{ content: AIWildlifeContent }>('/api/ai/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getProjects: () => apiFetch<{ projects: Project[] }>('/api/projects'),

  createProject: (payload: {
    title: string;
    species: string;
    topic: string;
    mode: CreationMode;
    language: ContentLanguage;
    aspectRatio: AspectRatio;
    fps?: 24 | 30 | 60;
    aiContent?: AIWildlifeContent | null;
    timeline?: TimelineState;
    thumbnailUrl?: string;
  }) =>
    apiFetch<{ project: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (id: string, payload: Partial<Project>) =>
    apiFetch<{ project: Project }>(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) => apiFetch<{ ok: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),

  downloadProjectPackageBlob: async (projectId: string): Promise<Blob> => {
    const headers = new Headers();
    if (memoryToken) {
      headers.set('Authorization', `Bearer ${memoryToken}`);
    }
    const res = await fetch(resolveApiUrl(`/api/projects/${projectId}/package`), {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Failed to export Windows Desktop bundle (${res.status}).`);
    }
    return res.blob();
  },

  getMedia: () => apiFetch<{ media: MediaAsset[] }>('/api/media'),

  uploadMedia: (file: File | Blob, name: string, source: 'upload' | 'recorded' = 'upload', projectId?: string) => {
    const fd = new FormData();
    fd.append('file', file, name);
    fd.append('name', name);
    fd.append('source', source);
    if (projectId) fd.append('projectId', projectId);
    return apiFetch<{ asset: MediaAsset }>('/api/media/upload', {
      method: 'POST',
      body: fd,
    });
  },

  deleteMedia: (id: string) => apiFetch<{ ok: boolean }>(`/api/media/${id}`, { method: 'DELETE' }),

  getRenders: () => apiFetch<{ jobs: RenderJob[] }>('/api/renders'),

  startRender: (payload: {
    projectId: string;
    presetId: string;
    width: number;
    height: number;
    fps: number;
    bitrateKbps: number;
    quality: string;
  }) =>
    apiFetch<{ job: RenderJob }>('/api/renders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  retryRender: (id: string) => apiFetch<{ job: RenderJob }>(`/api/renders/${id}/retry`, { method: 'POST' }),

  deleteRender: (id: string) => apiFetch<{ ok: boolean }>(`/api/renders/${id}`, { method: 'DELETE' }),

  getCalendar: () => apiFetch<{ entries: CalendarEntry[] }>('/api/calendar'),

  createCalendarEntry: (payload: Partial<CalendarEntry>) =>
    apiFetch<{ entry: CalendarEntry }>('/api/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCalendarEntry: (id: string, payload: Partial<CalendarEntry>) =>
    apiFetch<{ entry: CalendarEntry }>(`/api/calendar/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCalendarEntry: (id: string) => apiFetch<{ ok: boolean }>(`/api/calendar/${id}`, { method: 'DELETE' }),

  getYouTubeStatus: () =>
    apiFetch<{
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
    }>('/api/youtube/status'),

  getYouTubeAuthUrl: () => apiFetch<{ url: string }>('/api/youtube/auth-url'),

  disconnectYouTube: () => apiFetch<{ ok: boolean }>('/api/youtube/disconnect', { method: 'POST' }),

  uploadToYouTube: (payload: {
    projectId: string | null;
    renderJobId: string;
    title: string;
    description: string;
    tags: string[];
    privacyStatus: 'private' | 'unlisted' | 'public';
    scheduledAt: string | null;
    userAuthorizedConfirmation: boolean;
  }) =>
    apiFetch<{ upload: YouTubeUpload }>('/api/youtube/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyYouTubeVideos: () => apiFetch<{ videos: YouTubeChannelVideo[] }>('/api/youtube/videos'),

  updateMyYouTubeVideo: (
    videoId: string,
    payload: {
      title: string;
      description: string;
      tags: string[];
      privacyStatus: 'private' | 'unlisted' | 'public';
      scheduledPublishAt?: string | null;
      categoryId?: string;
      userConfirmedUpdate: boolean;
    }
  ) =>
    apiFetch<{ video: YouTubeChannelVideo }>(`/api/youtube/videos/${videoId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  replaceYouTubeThumbnail: (videoId: string, file: File) => {
    const fd = new FormData();
    fd.append('thumbnail', file, file.name);
    return apiFetch<{ ok: boolean; thumbnailUrl: string }>(`/api/youtube/videos/${videoId}/thumbnail`, {
      method: 'POST',
      body: fd,
    });
  },

  getSyncStatus: () =>
    apiFetch<{
      syncState: string;
      serverTimestamp: string;
      projectCount: number;
      lastProjectUpdate: string | null;
      processedMutations: number;
      lastMutationSync: string | null;
    }>('/api/sync/status'),

  syncPull: (since?: string) =>
    apiFetch<{
      serverTimestamp: string;
      profile: UserProfile;
      projects: Project[];
      mediaAssets: MediaAsset[];
      renderJobs: RenderJob[];
      calendarEntries: CalendarEntry[];
      youtubeConnected: boolean;
      youtubeChannelTitle: string | null;
    }>(since ? `/api/sync/pull?since=${encodeURIComponent(since)}` : '/api/sync/pull'),

  syncPush: (mutations: SyncMutation[]) =>
    apiFetch<{
      ok: boolean;
      serverTimestamp: string;
      applied: string[];
      duplicates: string[];
      conflicts: Array<{ id: string; entity: string; reason: string; serverUpdatedAt: string }>;
      projects: Project[];
    }>('/api/sync/push', {
      method: 'POST',
      body: JSON.stringify({ mutations }),
    }),

  getNotifications: () => apiFetch<{ notifications: AppNotification[] }>('/api/notifications'),

  markNotificationsRead: () => apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  exportBackup: () => apiFetch<Record<string, unknown>>('/api/backup/export'),

  restoreBackup: (payload: Record<string, unknown>) =>
    apiFetch<{ restoredProjects: number }>('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDeliverablesStatus: () =>
    apiFetch<{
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
    }>('/api/deliverables/status'),

  buildZip: () =>
    apiFetch<{ ok: boolean; zipFileName?: string; zipSizeBytes: number; zipEntryCount: number; zipDownloadUrl: string }>(
      '/api/deliverables/build-zip',
      {
        method: 'POST',
      }
    ),

  downloadZipBlob: async (downloadUrl = '/api/deliverables/download-zip'): Promise<Blob> => {
    const headers = new Headers();
    if (memoryToken) {
      headers.set('Authorization', `Bearer ${memoryToken}`);
    }
    headers.set('Accept', 'application/zip');

    const res = await fetch(resolveApiUrl(downloadUrl), { method: 'GET', headers, cache: 'no-store' });
    if (!res.ok) {
      const errText = await res.text();
      let msg = `Download failed (${res.status})`;
      try {
        const parsed = JSON.parse(errText) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // Keep status message
      }
      throw new Error(msg);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      throw new Error('Server returned an HTML response instead of a ZIP archive.');
    }

    const blob = await res.blob();
    if (blob.size < 100 * 1024) {
      throw new Error(`Downloaded ZIP is invalid or too small (${blob.size} bytes).`);
    }

    const magic = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    if (magic[0] !== 0x50 || magic[1] !== 0x4b || magic[2] !== 0x03 || magic[3] !== 0x04) {
      throw new Error('Downloaded file does not have a valid ZIP signature.');
    }

    return blob;
  },
};
