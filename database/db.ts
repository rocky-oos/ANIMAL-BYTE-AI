import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { COLOR_GRADE_PRESETS, STARTER_SPECIES } from '../shared/presets';
import type {
  AIWildlifeContent,
  AppNotification,
  CalendarEntry,
  ColorGradeSettings,
  MediaAsset,
  Project,
  RenderJob,
  TimelineState,
  UserProfile,
  YouTubeUpload,
} from '../shared/types';
import { assembleTimelineFromContent, generateOfflineWildlifeContent } from '../shared/wildlifeEngine';

export const ROOT_DIR = process.env.ANIMAL_BYTE_APP_DIR || process.cwd();
const DATA_BASE_DIR = process.env.ANIMAL_BYTE_DATA_DIR || ROOT_DIR;
export const DB_DIR = path.resolve(DATA_BASE_DIR, 'database');
export const DB_PATH = path.resolve(DB_DIR, 'animal_byte.db');
export const STORAGE_DIR = path.resolve(DATA_BASE_DIR, 'storage');
export const UPLOADS_DIR = path.resolve(STORAGE_DIR, 'uploads');
export const EXPORTS_DIR = path.resolve(STORAGE_DIR, 'exports');
export const STARTER_AUDIO_DIR = path.resolve(STORAGE_DIR, 'starter_audio');

fs.mkdirSync(DB_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(EXPORTS_DIR, { recursive: true });
fs.mkdirSync(STARTER_AUDIO_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

export function initDatabase(): void {
  const schemaCandidates = [
    path.resolve(ROOT_DIR, 'database', 'schema.sql'),
    path.resolve(DB_DIR, 'schema.sql'),
  ];
  const schemaPath = schemaCandidates.find((p) => fs.existsSync(p)) ?? schemaCandidates[0];
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
  ensureColumn('projects', 'version', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('projects', 'sync_origin', "TEXT NOT NULL DEFAULT 'cloud'");
  ensureColumn('calendar_entries', 'version', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('calendar_entries', 'updated_at', 'TEXT');
  ensureStarterAudioFiles();
}

function ensureColumn(tableName: string, colName: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === colName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${definition}`);
  }
}

function ensureStarterAudioFiles(): void {
  const forestBed = path.resolve(STARTER_AUDIO_DIR, 'forest_dawn_ambience.mp3');
  if (!fs.existsSync(forestBed)) {
    // Generate a real gentle ambient drone/wind bed using FFmpeg lavfi so audio mixing works out of the box
    spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'anoisesrc=color=pink:amplitude=0.03:duration=35,lowpass=f=420,aecho=0.8:0.88:60:0.4',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '128k',
        forestBed,
      ],
      { stdio: 'ignore' }
    );
  }

  const alpineBed = path.resolve(STARTER_AUDIO_DIR, 'alpine_wind_bed.mp3');
  if (!fs.existsSync(alpineBed)) {
    spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'anoisesrc=color=brown:amplitude=0.04:duration=35,bandpass=f=320:width_type=h:w=220',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '128k',
        alpineBed,
      ],
      { stdio: 'ignore' }
    );
  }
}

export function seedUserWorkspace(userId: string): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM media_assets WHERE user_id = ?').get(userId) as { cnt: number };
  if (existing.cnt > 0) return;

  const now = new Date().toISOString();
  const starterImages = [
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: 'Bengal Tiger Dawn Jungle.jpg',
      filePath: path.resolve(ROOT_DIR, 'src/assets/images/wildlife_bengal_tiger_1795616681076.jpg'),
      url: '/src/assets/images/wildlife_bengal_tiger_1795616681076.jpg',
      w: 1920,
      h: 1080,
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: 'Himalayan Snow Leopard Ridge.jpg',
      filePath: path.resolve(ROOT_DIR, 'src/assets/images/wildlife_snow_leopard_1795616684367.jpg'),
      url: '/src/assets/images/wildlife_snow_leopard_1795616684367.jpg',
      w: 1920,
      h: 1080,
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: 'Emerald Kingfisher Stream.jpg',
      filePath: path.resolve(ROOT_DIR, 'src/assets/images/wildlife_kingfisher_1795616681088.jpg'),
      url: '/src/assets/images/wildlife_kingfisher_1795616681088.jpg',
      w: 1440,
      h: 1080,
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: 'Savanna Elephant Wetland Herd.jpg',
      filePath: path.resolve(ROOT_DIR, 'src/assets/images/wildlife_elephant_herd_1795616681200.jpg'),
      url: '/src/assets/images/wildlife_elephant_herd_1795616681200.jpg',
      w: 1920,
      h: 1080,
    },
  ];

  const insertMedia = db.prepare(`
    INSERT INTO media_assets (id, user_id, project_id, name, type, mime_type, file_path, url, size_bytes, duration_sec, width, height, source, created_at)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'starter', ?)
  `);

  const seededAssets: MediaAsset[] = [];

  for (const img of starterImages) {
    const size = fs.existsSync(img.filePath) ? fs.statSync(img.filePath).size : 180000;
    insertMedia.run(img.id, userId, img.name, 'image', 'image/jpeg', img.filePath, img.url, size, 6, img.w, img.h, now);
    seededAssets.push({
      id: img.id,
      userId,
      projectId: null,
      name: img.name,
      type: 'image',
      mimeType: 'image/jpeg',
      url: img.url,
      sizeBytes: size,
      durationSec: 6,
      width: img.w,
      height: img.h,
      source: 'starter',
      createdAt: now,
    });
  }

  const audioBeds = [
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: 'Forest Dawn Ambience.mp3',
      filePath: path.resolve(STARTER_AUDIO_DIR, 'forest_dawn_ambience.mp3'),
      url: '/storage/starter_audio/forest_dawn_ambience.mp3',
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: 'Alpine Wind Documentary Bed.mp3',
      filePath: path.resolve(STARTER_AUDIO_DIR, 'alpine_wind_bed.mp3'),
      url: '/storage/starter_audio/alpine_wind_bed.mp3',
    },
  ];

  for (const aud of audioBeds) {
    if (fs.existsSync(aud.filePath)) {
      const size = fs.statSync(aud.filePath).size;
      insertMedia.run(aud.id, userId, aud.name, 'audio', 'audio/mpeg', aud.filePath, aud.url, size, 35, 0, 0, now);
      seededAssets.push({
        id: aud.id,
        userId,
        projectId: null,
        name: aud.name,
        type: 'audio',
        mimeType: 'audio/mpeg',
        url: aud.url,
        sizeBytes: size,
        durationSec: 35,
        width: 0,
        height: 0,
        source: 'starter',
        createdAt: now,
      });
    }
  }

  // Create 2 starter documentary projects so dashboard and editor are immediately productive
  const tigerPreset = STARTER_SPECIES[0];
  const tigerContent = generateOfflineWildlifeContent({
    species: tigerPreset.name,
    topic: tigerPreset.defaultTopic,
    language: 'en',
  });
  const tigerTimeline = assembleTimelineFromContent({
    content: tigerContent,
    mediaAssets: seededAssets,
    aspectRatio: '9:16',
  });

  const tigerId = `proj-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'hybrid', 'en', '9:16', 30, ?, ?, 'ready', ?, ?, ?, ?, ?)
  `).run(
    tigerId,
    userId,
    'Bengal Tiger: Invisible Orange Camouflage',
    tigerPreset.name,
    tigerPreset.defaultTopic,
    tigerTimeline.totalDurationSec,
    tigerPreset.starterImageUrl,
    JSON.stringify(tigerTimeline),
    JSON.stringify(tigerContent),
    JSON.stringify(COLOR_GRADE_PRESETS[1].settings),
    now,
    now
  );

  const leopardPreset = STARTER_SPECIES[1];
  const leopardContent = generateOfflineWildlifeContent({
    species: leopardPreset.name,
    topic: leopardPreset.defaultTopic,
    language: 'en',
  });
  const leopardTimeline = assembleTimelineFromContent({
    content: leopardContent,
    mediaAssets: [seededAssets[1], ...seededAssets.filter((a) => a.type === 'audio')],
    aspectRatio: '16:9',
  });

  const leopardId = `proj-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'auto', 'en', '16:9', 30, ?, ?, 'draft', ?, ?, ?, ?, ?)
  `).run(
    leopardId,
    userId,
    'Snow Leopard: Ghost of the Himalayas',
    leopardPreset.name,
    leopardPreset.defaultTopic,
    leopardTimeline.totalDurationSec,
    leopardPreset.starterImageUrl,
    JSON.stringify(leopardTimeline),
    JSON.stringify(leopardContent),
    JSON.stringify(COLOR_GRADE_PRESETS[2].settings),
    now,
    now
  );

  // Seed 2 content calendar entries linked to projects
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);

  db.prepare(`
    INSERT INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'YouTube Shorts', 'ready', ?, ?, ?, ?, ?)
  `).run(
    `cal-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    tigerId,
    'Bengal Tiger Short',
    tigerPreset.name,
    tomorrow,
    tigerContent.seoTitle,
    tigerContent.seoDescription,
    JSON.stringify(tigerContent.tags),
    JSON.stringify(tigerContent.hashtags),
    now
  );

  db.prepare(`
    INSERT INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'YouTube Video', 'scripted', ?, ?, ?, ?, ?)
  `).run(
    `cal-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    leopardId,
    'Himalayan Snow Leopard Documentary',
    leopardPreset.name,
    nextWeek,
    leopardContent.seoTitle,
    leopardContent.seoDescription,
    JSON.stringify(leopardContent.tags),
    JSON.stringify(leopardContent.hashtags),
    now
  );

  addNotification(
    userId,
    'Creator Studio Ready',
    'Starter wildlife footage, ambient audio beds, and two documentary projects have been initialized in your local SQLite workspace.',
    'system'
  );
}

export function addNotification(
  userId: string,
  title: string,
  message: string,
  category: AppNotification['category']
): void {
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(`notif-${crypto.randomUUID().slice(0, 8)}`, userId, title, message, category, new Date().toISOString());
}

export function mapProjectRow(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    species: String(row.species),
    topic: String(row.topic),
    mode: row.mode as Project['mode'],
    language: row.language as Project['language'],
    aspectRatio: row.aspect_ratio as Project['aspectRatio'],
    fps: Number(row.fps) as Project['fps'],
    durationSec: Number(row.duration_sec),
    thumbnailUrl: String(row.thumbnail_url),
    status: row.status as Project['status'],
    timeline: JSON.parse(String(row.timeline_json)) as TimelineState,
    aiContent: row.ai_content_json ? (JSON.parse(String(row.ai_content_json)) as AIWildlifeContent) : null,
    colorGrade: JSON.parse(String(row.color_grade_json)) as ColorGradeSettings,
    version: row.version != null ? Number(row.version) : 1,
    syncOrigin: row.sync_origin ? String(row.sync_origin) : 'cloud',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapMediaRow(row: Record<string, unknown>): MediaAsset {
  const source = row.source as MediaAsset['source'];
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : null,
    name: String(row.name),
    type: row.type as MediaAsset['type'],
    mimeType: String(row.mime_type),
    url: String(row.url),
    sizeBytes: Number(row.size_bytes),
    durationSec: Number(row.duration_sec),
    width: Number(row.width),
    height: Number(row.height),
    source,
    sourceAttribution:
      source === 'starter'
        ? 'ANIMAL BYTE AI Studio Starter Pack'
        : source === 'recorded'
          ? 'Creator Microphone Recording'
          : 'Creator Imported Media',
    licenseInfo:
      source === 'starter'
        ? 'Royalty-free bundled studio asset (commercial use permitted)'
        : 'User-owned / creator-supplied media',
    createdAt: String(row.created_at),
  };
}

export function mapRenderJobRow(row: Record<string, unknown>): RenderJob {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: String(row.project_id),
    projectTitle: String(row.project_title),
    presetId: String(row.preset_id),
    format: 'mp4',
    width: Number(row.width),
    height: Number(row.height),
    fps: Number(row.fps),
    bitrateKbps: Number(row.bitrate_kbps),
    quality: String(row.quality),
    status: row.status as RenderJob['status'],
    progress: Number(row.progress),
    errorMessage: row.error_message ? String(row.error_message) : null,
    outputUrl: row.output_url ? String(row.output_url) : null,
    outputSizeBytes: Number(row.output_size_bytes),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapCalendarRow(row: Record<string, unknown>): CalendarEntry {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : null,
    title: String(row.title),
    species: String(row.species),
    scheduledDate: String(row.scheduled_date),
    platform: row.platform as CalendarEntry['platform'],
    status: row.status as CalendarEntry['status'],
    seoTitle: String(row.seo_title),
    seoDescription: String(row.seo_description),
    seoTags: JSON.parse(String(row.seo_tags_json || '[]')) as string[],
    hashtags: JSON.parse(String(row.hashtags_json || '[]')) as string[],
    version: row.version != null ? Number(row.version) : 1,
    updatedAt: row.updated_at ? String(row.updated_at) : String(row.created_at),
    createdAt: String(row.created_at),
  };
}

export function mapYouTubeUploadRow(row: Record<string, unknown>): YouTubeUpload {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : null,
    renderJobId: row.render_job_id ? String(row.render_job_id) : null,
    title: String(row.title),
    description: String(row.description),
    tags: JSON.parse(String(row.tags_json || '[]')) as string[],
    privacyStatus: row.privacy_status as YouTubeUpload['privacyStatus'],
    scheduledAt: row.scheduled_at ? String(row.scheduled_at) : null,
    youtubeVideoId: row.youtube_video_id ? String(row.youtube_video_id) : null,
    status: row.status as YouTubeUpload['status'],
    viewsCount: Number(row.views_count),
    likesCount: Number(row.likes_count),
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
  };
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as UserProfile['role'],
    avatarUrl: String(row.avatar_url),
    preferredLanguage: row.preferred_language as UserProfile['preferredLanguage'],
    defaultAspectRatio: row.default_aspect_ratio as UserProfile['defaultAspectRatio'],
    createdAt: String(row.created_at),
  };
}
