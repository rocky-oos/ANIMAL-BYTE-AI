export type CreationMode = 'auto' | 'manual' | 'hybrid';
export type ContentLanguage = 'en' | 'hi';
export type AspectRatio = '9:16' | '16:9' | '1:1';
export type TrackType = 'video' | 'overlay' | 'audio' | 'music' | 'text';
export type TransitionType = 'cut' | 'crossfade' | 'dip_to_black' | 'slide_left' | 'zoom_in';
export type KeyframeType = 'none' | 'ken_burns_in' | 'ken_burns_out' | 'pan_left' | 'pan_right' | 'pulse';
export type SyncStatus = 'synced' | 'sync_pending' | 'offline' | 'sync_error';

export interface ColorGradeSettings {
  presetId: string;
  brightness: number; // -0.5 to 0.5
  contrast: number;   // 0.5 to 2.0
  saturation: number; // 0.0 to 2.5
  exposure?: number;  // -0.5 to 0.5
  warmth: number;     // -1.0 to 1.0
  vignette: number;   // 0 to 1
}

export interface TimelineClip {
  id: string;
  trackId: string;
  trackType: TrackType;
  mediaAssetId?: string;
  mediaUrl?: string;
  label: string;
  startSec: number;
  durationSec: number;
  trimStartSec: number;
  volume: number;       // 0 to 1.5
  fadeInSec?: number;   // 0 to 5
  fadeOutSec?: number;  // 0 to 5
  muted?: boolean;
  speed: number;        // 0.5 to 2.0
  opacity: number;      // 0 to 1
  transition: TransitionType;
  transitionDurationSec: number;
  keyframe: KeyframeType;
  cropMode: 'cover' | 'contain' | 'zoom_center';
  textContent?: string;
  textPosition?: 'top' | 'center' | 'bottom';
  textSize?: number;
  textColor?: string;
}

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  locked: boolean;
  volume: number;
  clips: TimelineClip[];
}

export interface TimelineState {
  tracks: TimelineTrack[];
  totalDurationSec: number;
}

export interface StoryboardScene {
  sceneNumber: number;
  title: string;
  visualPrompt: string;
  narration: string;
  durationSec: number;
  sfxCue: string;
  cameraMotion: KeyframeType;
  suggestedMediaId?: string;
}

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface AIWildlifeContent {
  engine: 'gemini' | 'offline-template';
  species: string;
  topic: string;
  language: ContentLanguage;
  hook: string;
  facts: string[];
  documentaryScript: string;
  voiceoverScript: string;
  scenes: StoryboardScene[];
  subtitles: SubtitleCue[];
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  hashtags: string[];
  thumbnailConcept: string;
  generatedAt: string;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  species: string;
  topic: string;
  mode: CreationMode;
  language: ContentLanguage;
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  durationSec: number;
  thumbnailUrl: string;
  status: 'draft' | 'ready' | 'rendering' | 'exported';
  timeline: TimelineState;
  aiContent: AIWildlifeContent | null;
  colorGrade: ColorGradeSettings;
  version?: number;
  syncOrigin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  userId: string;
  projectId: string | null;
  name: string;
  type: 'video' | 'image' | 'audio';
  mimeType: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  source: 'starter' | 'upload' | 'recorded' | 'generated';
  sourceAttribution?: string;
  licenseInfo?: string;
  createdAt: string;
}

export interface ExportPreset {
  id: string;
  name: string;
  platform: 'YouTube Shorts' | 'YouTube Landscape' | 'Instagram Reels' | 'Custom MP4';
  width: number;
  height: number;
  aspectRatio: AspectRatio;
  fps: 24 | 30 | 60;
  bitrateKbps: number;
  quality: 'draft' | 'standard' | 'high' | 'master';
}

export interface RenderJob {
  id: string;
  userId: string;
  projectId: string;
  projectTitle: string;
  presetId: string;
  format: 'mp4';
  width: number;
  height: number;
  fps: number;
  bitrateKbps: number;
  quality: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  errorMessage: string | null;
  outputUrl: string | null;
  outputSizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEntry {
  id: string;
  userId: string;
  projectId: string | null;
  title: string;
  species: string;
  scheduledDate: string;
  platform: 'YouTube Shorts' | 'YouTube Video' | 'Instagram Reels';
  status: 'planned' | 'scripted' | 'ready' | 'scheduled' | 'published';
  seoTitle: string;
  seoDescription: string;
  seoTags: string[];
  hashtags: string[];
  version?: number;
  updatedAt?: string;
  createdAt: string;
}

export interface YouTubeChannelVideo {
  videoId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  publishedAt: string;
  url: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
  scheduledPublishAt?: string | null;
  tags: string[];
  categoryId?: string;
  viewsCount: number | null;
  likesCount: number | null;
  commentsCount: number | null;
}

export interface SyncMutation {
  mutationId: string;
  entity: 'project' | 'calendar' | 'profile';
  action: 'upsert' | 'delete';
  id: string;
  payload?: Record<string, unknown>;
  clientUpdatedAt: string;
  baseVersion?: number;
  originDevice?: string;
}

export interface YouTubeUpload {
  id: string;
  userId: string;
  projectId: string | null;
  renderJobId: string | null;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: 'private' | 'unlisted' | 'public';
  scheduledAt: string | null;
  youtubeVideoId: string | null;
  status: 'queued' | 'uploading' | 'scheduled' | 'published' | 'failed';
  viewsCount: number;
  likesCount: number;
  errorMessage: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'render' | 'project' | 'youtube' | 'system';
  isRead: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'creator' | 'admin';
  avatarUrl: string;
  preferredLanguage: ContentLanguage;
  defaultAspectRatio: AspectRatio;
  createdAt: string;
}

export interface DashboardSummary {
  totalProjects: number;
  videosCreated: number;
  completedExports: number;
  pendingRenderJobs: number;
  storageUsedBytes: number;
  storageQuotaBytes: number;
  geminiConfigured: boolean;
  youtubeConfigured: boolean;
  youtubeConnected: boolean;
  youtubeChannelTitle: string | null;
}
