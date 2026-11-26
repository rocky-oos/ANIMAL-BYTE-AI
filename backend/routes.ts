import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ZipArchive } from 'archiver';
import express from 'express';
import multer from 'multer';
import {
  addNotification,
  db,
  EXPORTS_DIR,
  mapCalendarRow,
  mapMediaRow,
  mapProjectRow,
  mapRenderJobRow,
  mapUserRow,
  mapYouTubeUploadRow,
  ROOT_DIR,
  STORAGE_DIR,
  UPLOADS_DIR,
} from '../database/db';
import { COLOR_GRADE_PRESETS, EXPORT_PRESETS, STARTER_SPECIES } from '../shared/presets';
import type {
  AIWildlifeContent,
  AspectRatio,
  ContentLanguage,
  CreationMode,
  DashboardSummary,
  SyncMutation,
  TimelineState,
} from '../shared/types';
import { assembleTimelineFromContent } from '../shared/wildlifeEngine';
import { generateWildlifeStudioContent, isGeminiConfigured } from './aiService';
import {
  type AuthenticatedRequest,
  authenticateUser,
  deleteSession,
  getUserCount,
  registerUser,
  requireAuth,
} from './auth';
import { enqueueRenderJob, processRenderJob } from './ffmpegRenderer';
import {
  buildYouTubeAuthUrl,
  exchangeYouTubeCode,
  fetchAuthorizedChannelAnalytics,
  fetchMyYouTubeVideos,
  getYouTubeConnection,
  isYouTubeOAuthConfigured,
  replaceYouTubeThumbnail,
  updateMyYouTubeVideo,
  uploadVideoToYouTube,
} from './youtubeService';

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const uploadMiddleware = multer({
  storage: uploadStorage,
  limits: { fileSize: 250 * 1024 * 1024 }, // 250 MB per uploaded asset
});

const thumbnailMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // YouTube thumbnail max 2 MB
});

function probeMediaMetadata(filePath: string): { durationSec: number; width: number; height: number } {
  try {
    const res = spawnSync(
      'ffprobe',
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { encoding: 'utf-8' }
    );
    if (res.status !== 0 || !res.stdout) return { durationSec: 6, width: 1920, height: 1080 };
    const info = JSON.parse(res.stdout) as {
      format?: { duration?: string };
      streams?: Array<{ width?: number; height?: number }>;
    };
    const durationSec = info.format?.duration ? Math.max(1, Number(Number(info.format.duration).toFixed(2))) : 6;
    const videoStream = info.streams?.find((s) => s.width && s.height);
    return {
      durationSec,
      width: videoStream?.width ?? 1920,
      height: videoStream?.height ?? 1080,
    };
  } catch {
    return { durationSec: 6, width: 1920, height: 1080 };
  }
}

function getDirectorySizeBytes(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) total += getDirectorySizeBytes(full);
    else total += fs.statSync(full).size;
  }
  return total;
}

export function createApiRouter(): express.Router {
  try {
    syncDeliverablesBundle();
  } catch {
    // Non-fatal in read-only edge runtimes; will surface cleanly via /api/deliverables/status
  }
  const router = express.Router();

  // ---------------- HEALTH & AUTH ----------------
  router.get('/auth/status', (_req, res) => {
    res.json({
      hasUsers: getUserCount() > 0,
      geminiConfigured: isGeminiConfigured(),
      youtubeConfigured: isYouTubeOAuthConfigured(),
    });
  });

  router.post('/auth/register', (req, res) => {
    try {
      const { email, name, password } = req.body as { email?: string; name?: string; password?: string };
      const result = registerUser({
        email: String(email ?? ''),
        name: String(name ?? ''),
        password: String(password ?? ''),
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  router.post('/auth/login', (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const result = authenticateUser(String(email ?? ''), String(password ?? ''));
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  router.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.sessionTokenHash) deleteSession(req.sessionTokenHash);
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  router.patch('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const { name, preferredLanguage, defaultAspectRatio } = req.body as {
      name?: string;
      preferredLanguage?: ContentLanguage;
      defaultAspectRatio?: AspectRatio;
    };
    const userId = req.user!.id;
    const cleanName = name?.trim() || req.user!.name;
    const lang = preferredLanguage === 'hi' ? 'hi' : 'en';
    const ar = defaultAspectRatio === '16:9' ? '16:9' : '9:16';

    db.prepare(
      'UPDATE users SET name = ?, preferred_language = ?, default_aspect_ratio = ? WHERE id = ?'
    ).run(cleanName, lang, ar, userId);

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    res.json({ user: mapUserRow(row) });
  });

  // ---------------- YOUTUBE OAUTH CALLBACK (BROWSER REDIRECT) ----------------
  router.get('/youtube/callback', async (req, res) => {
    const code = String(req.query.code ?? '');
    const stateRaw = String(req.query.state ?? '');
    if (!code || !stateRaw) {
      res.status(400).send('Missing YouTube OAuth code or state.');
      return;
    }
    try {
      const state = JSON.parse(Buffer.from(stateRaw, 'base64url').toString('utf-8')) as { userId: string };
      const origin = `${req.protocol}://${req.get('host')}`;
      await exchangeYouTubeCode(code, state.userId, origin);
      res.redirect('/?youtube=connected');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OAuth exchange failed';
      res.status(500).send(`YouTube authorization error: ${msg}`);
    }
  });

  // ---------------- DASHBOARD ----------------
  router.get('/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const totalProjects = (
      db.prepare('SELECT COUNT(*) as cnt FROM projects WHERE user_id = ?').get(userId) as { cnt: number }
    ).cnt;
    const videosCreated = (
      db.prepare("SELECT COUNT(*) as cnt FROM projects WHERE user_id = ? AND status IN ('ready','exported')").get(userId) as {
        cnt: number;
      }
    ).cnt;
    const completedExports = (
      db.prepare("SELECT COUNT(*) as cnt FROM render_jobs WHERE user_id = ? AND status = 'completed'").get(userId) as {
        cnt: number;
      }
    ).cnt;
    const pendingRenderJobs = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM render_jobs WHERE user_id = ? AND status IN ('queued','processing')")
        .get(userId) as { cnt: number }
    ).cnt;

    const mediaBytes = (
      db.prepare('SELECT COALESCE(SUM(size_bytes), 0) as total FROM media_assets WHERE user_id = ?').get(userId) as {
        total: number;
      }
    ).total;
    const exportBytes = (
      db.prepare('SELECT COALESCE(SUM(output_size_bytes), 0) as total FROM render_jobs WHERE user_id = ?').get(userId) as {
        total: number;
      }
    ).total;

    const ytConn = getYouTubeConnection(userId);

    const summary: DashboardSummary = {
      totalProjects,
      videosCreated,
      completedExports,
      pendingRenderJobs,
      storageUsedBytes: mediaBytes + exportBytes,
      storageQuotaBytes: 5 * 1024 * 1024 * 1024, // 5 GB local workspace quota
      geminiConfigured: isGeminiConfigured(),
      youtubeConfigured: isYouTubeOAuthConfigured(),
      youtubeConnected: ytConn.connected,
      youtubeChannelTitle: ytConn.channelTitle,
    };

    res.json(summary);
  });

  // ---------------- AI WILDLIFE STUDIO ----------------
  router.get('/ai/status', requireAuth, (_req, res) => {
    res.json({
      geminiConfigured: isGeminiConfigured(),
      model: 'gemini-4-hydrogen',
      offlineEngineAvailable: true,
      supportedLanguages: ['en', 'hi'],
    });
  });

  router.post('/ai/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { species, topic, language, engine, sceneCount, targetDurationSec } = req.body as {
        species?: string;
        topic?: string;
        language?: ContentLanguage;
        engine?: 'gemini' | 'offline-template';
        sceneCount?: number;
        targetDurationSec?: 15 | 30 | 45 | 60;
      };

      if (!species || !species.trim()) {
        res.status(400).json({ error: 'Please select or enter an animal species.' });
        return;
      }

      const chosenEngine = engine === 'gemini' ? 'gemini' : 'offline-template';
      if (chosenEngine === 'gemini' && !isGeminiConfigured()) {
        res.status(400).json({
          error:
            'GEMINI_API_KEY is not configured in the server environment. Set it in Settings > Secrets or use the Local Offline Wildlife Engine.',
        });
        return;
      }

      const validDur: 15 | 30 | 45 | 60 =
        targetDurationSec === 15 || targetDurationSec === 45 || targetDurationSec === 60 ? targetDurationSec : 30;

      const content = await generateWildlifeStudioContent({
        species: species.trim(),
        topic: (topic ?? 'Survival & Habitat Documentary').trim(),
        language: language === 'hi' ? 'hi' : 'en',
        engine: chosenEngine,
        sceneCount,
        targetDurationSec: validDur,
      });

      res.json({ content });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI generation failed.';
      res.status(502).json({ error: msg });
    }
  });

  // ---------------- PROJECTS ----------------
  router.get('/projects', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ projects: rows.map(mapProjectRow) });
  });

  router.get('/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: mapProjectRow(row) });
  });

  router.post('/projects', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const {
      title,
      species,
      topic,
      mode,
      language,
      aspectRatio,
      fps,
      aiContent,
      timeline,
      thumbnailUrl,
    } = req.body as {
      title?: string;
      species?: string;
      topic?: string;
      mode?: CreationMode;
      language?: ContentLanguage;
      aspectRatio?: AspectRatio;
      fps?: 24 | 30 | 60;
      aiContent?: AIWildlifeContent | null;
      timeline?: TimelineState;
      thumbnailUrl?: string;
    };

    const mediaRows = db
      .prepare('SELECT * FROM media_assets WHERE user_id = ? ORDER BY created_at ASC')
      .all(userId) as Record<string, unknown>[];
    const mediaAssets = mediaRows.map(mapMediaRow);

    const ar: AspectRatio = aspectRatio === '16:9' ? '16:9' : aspectRatio === '1:1' ? '1:1' : '9:16';
    const cleanSpecies = species?.trim() || STARTER_SPECIES[0].name;
    const cleanTopic = topic?.trim() || 'Wild Documentary';

    let finalTimeline: TimelineState = timeline ?? {
      tracks: [
        { id: 'track-v1', name: 'V1 Main Video', type: 'video', muted: false, locked: false, volume: 1, clips: [] },
        { id: 'track-v2', name: 'V2 B-Roll / Overlay', type: 'overlay', muted: false, locked: false, volume: 1, clips: [] },
        { id: 'track-a1', name: 'A1 Voiceover', type: 'audio', muted: false, locked: false, volume: 1, clips: [] },
        { id: 'track-a2', name: 'A2 Music & SFX', type: 'music', muted: false, locked: false, volume: 0.5, clips: [] },
        { id: 'track-t1', name: 'T1 Subtitles & Titles', type: 'text', muted: false, locked: false, volume: 1, clips: [] },
      ],
      totalDurationSec: 0,
    };

    if (!timeline && aiContent) {
      finalTimeline = assembleTimelineFromContent({
        content: aiContent,
        mediaAssets,
        aspectRatio: ar,
      });
    }

    const matchedStarter = STARTER_SPECIES.find((s) =>
      cleanSpecies.toLowerCase().includes(s.name.split(' ').pop()?.toLowerCase() ?? '')
    );
    const thumb =
      thumbnailUrl ||
      finalTimeline.tracks[0]?.clips[0]?.mediaUrl ||
      matchedStarter?.starterImageUrl ||
      STARTER_SPECIES[0].starterImageUrl;

    const id = `proj-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const cleanTitle = title?.trim() || `${cleanSpecies} — ${cleanTopic}`;
    const validFps = fps === 24 || fps === 60 ? fps : 30;
    const validMode: CreationMode = mode === 'auto' || mode === 'manual' ? mode : 'hybrid';

    db.prepare(`
      INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, version, sync_origin, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'web', ?, ?)
    `).run(
      id,
      userId,
      cleanTitle,
      cleanSpecies,
      cleanTopic,
      validMode,
      language === 'hi' ? 'hi' : 'en',
      ar,
      validFps,
      finalTimeline.totalDurationSec,
      thumb,
      finalTimeline.totalDurationSec > 0 ? 'ready' : 'draft',
      JSON.stringify(finalTimeline),
      aiContent ? JSON.stringify(aiContent) : null,
      JSON.stringify(COLOR_GRADE_PRESETS[0].settings),
      now,
      now
    );

    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ project: mapProjectRow(row) });
  });

  router.get('/projects/:id/package', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const project = mapProjectRow(row);
    const pkg = {
      format: 'ANIMAL_BYTE_AI_PROJECT_BUNDLE',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      project,
    };
    const safeSlug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || project.id;
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}.animalbyte.json"`);
    res.json(pkg);
  });

  router.put('/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const existing = db
      .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?')
      .get(req.params.id, userId) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const current = mapProjectRow(existing);
    const body = req.body as Partial<{
      title: string;
      species: string;
      topic: string;
      mode: CreationMode;
      language: ContentLanguage;
      aspectRatio: AspectRatio;
      fps: 24 | 30 | 60;
      durationSec: number;
      thumbnailUrl: string;
      status: string;
      timeline: TimelineState;
      aiContent: AIWildlifeContent | null;
      colorGrade: typeof current.colorGrade;
      syncOrigin: string;
    }>;

    const now = new Date().toISOString();
    const nextTimeline = body.timeline ?? current.timeline;
    const nextDuration =
      typeof body.durationSec === 'number'
        ? body.durationSec
        : nextTimeline.totalDurationSec || current.durationSec;

    db.prepare(`
      UPDATE projects
      SET title = ?, species = ?, topic = ?, mode = ?, language = ?, aspect_ratio = ?, fps = ?, duration_sec = ?, thumbnail_url = ?, status = ?, timeline_json = ?, ai_content_json = ?, color_grade_json = ?, version = COALESCE(version, 1) + 1, sync_origin = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      body.title?.trim() || current.title,
      body.species?.trim() || current.species,
      body.topic?.trim() || current.topic,
      body.mode ?? current.mode,
      body.language ?? current.language,
      body.aspectRatio ?? current.aspectRatio,
      body.fps ?? current.fps,
      nextDuration,
      body.thumbnailUrl ?? current.thumbnailUrl,
      body.status ?? current.status,
      JSON.stringify(nextTimeline),
      body.aiContent !== undefined ? (body.aiContent ? JSON.stringify(body.aiContent) : null) : current.aiContent ? JSON.stringify(current.aiContent) : null,
      JSON.stringify(body.colorGrade ?? current.colorGrade),
      body.syncOrigin ?? 'web',
      now,
      current.id,
      userId
    );

    const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(current.id) as Record<string, unknown>;
    res.json({ project: mapProjectRow(updated) });
  });

  router.delete('/projects/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const info = db
      .prepare('DELETE FROM projects WHERE id = ? AND user_id = ?')
      .run(req.params.id, req.user!.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ---------------- MEDIA LIBRARY ----------------
  router.get('/media', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM media_assets WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ media: rows.map(mapMediaRow) });
  });

  router.post('/media/upload', requireAuth, uploadMiddleware.single('file'), (req: AuthenticatedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No media file uploaded.' });
      return;
    }

    const userId = req.user!.id;
    const filePath = path.resolve(req.file.path);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    const mime = req.file.mimetype || 'application/octet-stream';
    const type: 'video' | 'image' | 'audio' = mime.startsWith('video/')
      ? 'video'
      : mime.startsWith('audio/')
        ? 'audio'
        : 'image';

    const meta = probeMediaMetadata(filePath);
    const id = `media-${crypto.randomUUID().slice(0, 8)}`;
    const url = `/storage/uploads/${path.basename(filePath)}`;
    const now = new Date().toISOString();
    const source = req.body?.source === 'recorded' ? 'recorded' : 'upload';
    const projectId = req.body?.projectId ? String(req.body.projectId) : null;
    const displayName = (req.body?.name ? String(req.body.name) : req.file.originalname).slice(0, 120);

    db.prepare(`
      INSERT INTO media_assets (id, user_id, project_id, name, type, mime_type, file_path, url, size_bytes, duration_sec, width, height, source, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      projectId,
      displayName,
      type,
      mime,
      filePath,
      url,
      req.file.size,
      type === 'image' ? 6 : meta.durationSec,
      type === 'audio' ? 0 : meta.width,
      type === 'audio' ? 0 : meta.height,
      source,
      now
    );

    const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ asset: mapMediaRow(row) });
  });

  router.delete('/media/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM media_assets WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as { file_path: string; source: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }

    if (row.source !== 'starter') {
      const resolved = path.resolve(row.file_path);
      if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    db.prepare('DELETE FROM media_assets WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    res.json({ ok: true });
  });

  // ---------------- RENDER QUEUE & FFMPEG EXPORTS ----------------
  router.get('/renders', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM render_jobs WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ jobs: rows.map(mapRenderJobRow), presets: EXPORT_PRESETS });
  });

  router.post('/renders', requireAuth, (req: AuthenticatedRequest, res) => {
    const { projectId, presetId, width, height, fps, bitrateKbps, quality } = req.body as {
      projectId?: string;
      presetId?: string;
      width?: number;
      height?: number;
      fps?: number;
      bitrateKbps?: number;
      quality?: string;
    };

    const projRow = db
      .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?')
      .get(String(projectId ?? ''), req.user!.id) as Record<string, unknown> | undefined;

    if (!projRow) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const project = mapProjectRow(projRow);
    const preset = EXPORT_PRESETS.find((p) => p.id === presetId) ?? EXPORT_PRESETS[0];

    const job = enqueueRenderJob({
      userId: req.user!.id,
      project,
      presetId: preset.id,
      width: Number(width) || preset.width,
      height: Number(height) || preset.height,
      fps: Number(fps) || preset.fps,
      bitrateKbps: Number(bitrateKbps) || preset.bitrateKbps,
      quality: quality || preset.quality,
    });

    res.status(201).json({ job });
  });

  router.post('/renders/:id/retry', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM render_jobs WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }

    db.prepare('UPDATE render_jobs SET status = ?, progress = 0, error_message = NULL, updated_at = ? WHERE id = ?').run(
      'queued',
      new Date().toISOString(),
      req.params.id
    );

    setImmediate(() => {
      void processRenderJob(req.params.id);
    });

    const updated = db.prepare('SELECT * FROM render_jobs WHERE id = ?').get(req.params.id) as Record<string, unknown>;
    res.json({ job: mapRenderJobRow(updated) });
  });

  router.delete('/renders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db
      .prepare('SELECT output_path FROM render_jobs WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as { output_path: string | null } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }

    if (row.output_path) {
      const resolved = path.resolve(row.output_path);
      if (resolved.startsWith(EXPORTS_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    db.prepare('DELETE FROM render_jobs WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    res.json({ ok: true });
  });

  // ---------------- CONTENT CALENDAR ----------------
  router.get('/calendar', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM calendar_entries WHERE user_id = ? ORDER BY scheduled_date ASC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ entries: rows.map(mapCalendarRow) });
  });

  router.post('/calendar', requireAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body as {
      projectId?: string | null;
      title?: string;
      species?: string;
      scheduledDate?: string;
      platform?: string;
      status?: string;
      seoTitle?: string;
      seoDescription?: string;
      seoTags?: string[];
      hashtags?: string[];
    };

    if (!body.title?.trim() || !body.scheduledDate?.trim()) {
      res.status(400).json({ error: 'Title and scheduled date are required.' });
      return;
    }

    const id = `cal-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      body.projectId ?? null,
      body.title.trim(),
      body.species?.trim() || 'Wildlife',
      body.scheduledDate.trim(),
      body.platform || 'YouTube Shorts',
      body.status || 'planned',
      body.seoTitle ?? '',
      body.seoDescription ?? '',
      JSON.stringify(body.seoTags ?? []),
      JSON.stringify(body.hashtags ?? []),
      now
    );

    const row = db.prepare('SELECT * FROM calendar_entries WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ entry: mapCalendarRow(row) });
  });

  router.patch('/calendar/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const existing = db
      .prepare('SELECT * FROM calendar_entries WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Calendar entry not found.' });
      return;
    }

    const cur = mapCalendarRow(existing);
    const body = req.body as Partial<typeof cur>;

    db.prepare(`
      UPDATE calendar_entries
      SET title = ?, scheduled_date = ?, platform = ?, status = ?, seo_title = ?, seo_description = ?, seo_tags_json = ?, hashtags_json = ?
      WHERE id = ? AND user_id = ?
    `).run(
      body.title ?? cur.title,
      body.scheduledDate ?? cur.scheduledDate,
      body.platform ?? cur.platform,
      body.status ?? cur.status,
      body.seoTitle ?? cur.seoTitle,
      body.seoDescription ?? cur.seoDescription,
      JSON.stringify(body.seoTags ?? cur.seoTags),
      JSON.stringify(body.hashtags ?? cur.hashtags),
      cur.id,
      req.user!.id
    );

    const row = db.prepare('SELECT * FROM calendar_entries WHERE id = ?').get(cur.id) as Record<string, unknown>;
    res.json({ entry: mapCalendarRow(row) });
  });

  router.delete('/calendar/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    db.prepare('DELETE FROM calendar_entries WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    res.json({ ok: true });
  });

  // ---------------- YOUTUBE OAUTH & UPLOADS ----------------
  router.get('/youtube/status', requireAuth, async (req: AuthenticatedRequest, res) => {
    const analytics = await fetchAuthorizedChannelAnalytics(req.user!.id);
    const uploads = (
      db
        .prepare('SELECT * FROM youtube_uploads WHERE user_id = ? ORDER BY created_at DESC')
        .all(req.user!.id) as Record<string, unknown>[]
    ).map(mapYouTubeUploadRow);

    res.json({
      oauthConfigured: isYouTubeOAuthConfigured(),
      analytics,
      uploads,
    });
  });

  router.get('/youtube/auth-url', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const origin = `${req.protocol}://${req.get('host')}`;
      const url = buildYouTubeAuthUrl(req.user!.id, origin);
      res.json({ url });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'YouTube OAuth not configured.' });
    }
  });

  router.post('/youtube/disconnect', requireAuth, (req: AuthenticatedRequest, res) => {
    db.prepare('DELETE FROM youtube_connections WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  router.post('/youtube/upload', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const {
        projectId,
        renderJobId,
        title,
        description,
        tags,
        privacyStatus,
        scheduledAt,
        userAuthorizedConfirmation,
      } = req.body as {
        projectId?: string | null;
        renderJobId?: string;
        title?: string;
        description?: string;
        tags?: string[];
        privacyStatus?: 'private' | 'unlisted' | 'public';
        scheduledAt?: string | null;
        userAuthorizedConfirmation?: boolean;
      };

      if (!renderJobId || !title?.trim()) {
        res.status(400).json({ error: 'A completed render export and video title are required.' });
        return;
      }

      const upload = await uploadVideoToYouTube({
        userId: req.user!.id,
        projectId: projectId ?? null,
        renderJobId,
        title: title.trim(),
        description: description ?? '',
        tags: tags ?? [],
        privacyStatus: privacyStatus ?? 'private',
        scheduledAt: scheduledAt ?? null,
        userAuthorizedConfirmation: Boolean(userAuthorizedConfirmation),
      });

      res.status(201).json({ upload });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'YouTube upload failed.' });
    }
  });

  router.get('/youtube/videos', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const videos = await fetchMyYouTubeVideos(req.user!.id);
      res.json({ videos });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to fetch YouTube videos.' });
    }
  });

  router.patch('/youtube/videos/:videoId', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { title, description, tags, privacyStatus, scheduledPublishAt, categoryId, userConfirmedUpdate } = req.body as {
        title?: string;
        description?: string;
        tags?: string[];
        privacyStatus?: 'private' | 'unlisted' | 'public';
        scheduledPublishAt?: string | null;
        categoryId?: string;
        userConfirmedUpdate?: boolean;
      };
      if (!title?.trim()) {
        res.status(400).json({ error: 'Video title is required.' });
        return;
      }
      const video = await updateMyYouTubeVideo({
        userId: req.user!.id,
        videoId: req.params.videoId,
        title: title.trim(),
        description: description ?? '',
        tags: Array.isArray(tags) ? tags : [],
        privacyStatus: privacyStatus ?? 'private',
        scheduledPublishAt: scheduledPublishAt ?? null,
        categoryId,
        userConfirmedUpdate: Boolean(userConfirmedUpdate),
      });
      res.json({ video });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update YouTube video.' });
    }
  });

  router.post(
    '/youtube/videos/:videoId/thumbnail',
    requireAuth,
    thumbnailMemoryUpload.single('thumbnail'),
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Thumbnail image file (JPEG/PNG under 2 MB) is required.' });
          return;
        }
        const result = await replaceYouTubeThumbnail({
          userId: req.user!.id,
          videoId: req.params.videoId,
          imageBuffer: req.file.buffer,
          mimeType: req.file.mimetype,
        });
        res.json(result);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to replace thumbnail.' });
      }
    }
  );

  // ---------------- CROSS-DEVICE CLOUD SYNC ----------------
  router.get('/sync/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const projRow = db
      .prepare('SELECT COUNT(*) as cnt, MAX(updated_at) as last_updated FROM projects WHERE user_id = ?')
      .get(userId) as { cnt: number; last_updated: string | null };
    const mutRow = db
      .prepare('SELECT COUNT(*) as cnt, MAX(processed_at) as last_sync FROM processed_sync_mutations WHERE user_id = ?')
      .get(userId) as { cnt: number; last_sync: string | null };

    res.json({
      syncState: 'synced',
      serverTimestamp: new Date().toISOString(),
      projectCount: projRow.cnt,
      lastProjectUpdate: projRow.last_updated,
      processedMutations: mutRow.cnt,
      lastMutationSync: mutRow.last_sync,
    });
  });

  router.get('/sync/pull', requireAuth, async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const since = typeof req.query.since === 'string' && req.query.since.trim() ? req.query.since.trim() : null;

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    const projects = (
      since
        ? db.prepare('SELECT * FROM projects WHERE user_id = ? AND updated_at > ? ORDER BY updated_at DESC').all(userId, since)
        : db.prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC').all(userId)
    ) as Record<string, unknown>[];

    const media = db
      .prepare('SELECT * FROM media_assets WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Record<string, unknown>[];
    const renders = db
      .prepare('SELECT * FROM render_jobs WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Record<string, unknown>[];
    const calendar = db
      .prepare('SELECT * FROM calendar_entries WHERE user_id = ? ORDER BY scheduled_date ASC')
      .all(userId) as Record<string, unknown>[];
    const ytConn = getYouTubeConnection(userId);

    res.json({
      serverTimestamp: new Date().toISOString(),
      profile: mapUserRow(userRow),
      projects: projects.map(mapProjectRow),
      mediaAssets: media.map(mapMediaRow),
      renderJobs: renders.map(mapRenderJobRow),
      calendarEntries: calendar.map(mapCalendarRow),
      youtubeConnected: ytConn.connected,
      youtubeChannelTitle: ytConn.channelTitle,
    });
  });

  router.post('/sync/push', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const { mutations } = req.body as { mutations?: SyncMutation[] };
    if (!Array.isArray(mutations)) {
      res.status(400).json({ error: 'mutations array is required.' });
      return;
    }

    const applied: string[] = [];
    const duplicates: string[] = [];
    const conflicts: Array<{ id: string; entity: string; reason: string; serverUpdatedAt: string }> = [];
    const now = new Date().toISOString();

    for (const mut of mutations) {
      if (!mut?.mutationId || !mut?.entity || !mut?.id) continue;

      const already = db
        .prepare('SELECT mutation_id FROM processed_sync_mutations WHERE mutation_id = ? AND user_id = ?')
        .get(mut.mutationId, userId);
      if (already) {
        duplicates.push(mut.mutationId);
        continue;
      }

      if (mut.entity === 'project') {
        if (mut.action === 'delete') {
          db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(mut.id, userId);
          applied.push(mut.mutationId);
        } else if (mut.action === 'upsert' && mut.payload) {
          const existing = db
            .prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?')
            .get(mut.id, userId) as Record<string, unknown> | undefined;

          if (existing) {
            const serverUpdated = String(existing.updated_at);
            if (mut.clientUpdatedAt && new Date(mut.clientUpdatedAt).getTime() < new Date(serverUpdated).getTime()) {
              conflicts.push({
                id: mut.id,
                entity: 'project',
                reason: 'Server holds a newer timestamp.',
                serverUpdatedAt: serverUpdated,
              });
            } else {
              const cur = mapProjectRow(existing);
              const p = mut.payload;
              db.prepare(`
                UPDATE projects
                SET title = ?, species = ?, topic = ?, mode = ?, language = ?, aspect_ratio = ?, fps = ?, duration_sec = ?, thumbnail_url = ?, status = ?, timeline_json = ?, ai_content_json = ?, color_grade_json = ?, version = COALESCE(version, 1) + 1, sync_origin = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
              `).run(
                String(p.title ?? cur.title),
                String(p.species ?? cur.species),
                String(p.topic ?? cur.topic),
                String(p.mode ?? cur.mode),
                String(p.language ?? cur.language),
                String(p.aspectRatio ?? cur.aspectRatio),
                Number(p.fps ?? cur.fps),
                Number(p.durationSec ?? cur.durationSec),
                String(p.thumbnailUrl ?? cur.thumbnailUrl),
                String(p.status ?? cur.status),
                JSON.stringify(p.timeline ?? cur.timeline),
                p.aiContent !== undefined ? (p.aiContent ? JSON.stringify(p.aiContent) : null) : cur.aiContent ? JSON.stringify(cur.aiContent) : null,
                JSON.stringify(p.colorGrade ?? cur.colorGrade),
                mut.originDevice ?? 'sync',
                mut.clientUpdatedAt || now,
                mut.id,
                userId
              );
              applied.push(mut.mutationId);
            }
          } else {
            const p = mut.payload;
            const defaultTimeline: TimelineState = {
              tracks: [
                { id: 'track-v1', name: 'V1 Main Video', type: 'video', muted: false, locked: false, volume: 1, clips: [] },
                { id: 'track-v2', name: 'V2 B-Roll / Overlay', type: 'overlay', muted: false, locked: false, volume: 1, clips: [] },
                { id: 'track-a1', name: 'A1 Voiceover', type: 'audio', muted: false, locked: false, volume: 1, clips: [] },
                { id: 'track-a2', name: 'A2 Music & SFX', type: 'music', muted: false, locked: false, volume: 0.5, clips: [] },
                { id: 'track-t1', name: 'T1 Subtitles & Titles', type: 'text', muted: false, locked: false, volume: 1, clips: [] },
              ],
              totalDurationSec: Number(p.durationSec ?? 0),
            };
            db.prepare(`
              INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, version, sync_origin, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
            `).run(
              mut.id,
              userId,
              String(p.title ?? 'Synced Wildlife Project'),
              String(p.species ?? STARTER_SPECIES[0].name),
              String(p.topic ?? 'Wildlife Documentary'),
              String(p.mode ?? 'hybrid'),
              String(p.language ?? 'en'),
              String(p.aspectRatio ?? '9:16'),
              Number(p.fps ?? 30),
              Number(p.durationSec ?? 0),
              String(p.thumbnailUrl ?? STARTER_SPECIES[0].starterImageUrl),
              String(p.status ?? 'draft'),
              JSON.stringify(p.timeline ?? defaultTimeline),
              p.aiContent ? JSON.stringify(p.aiContent) : null,
              JSON.stringify(p.colorGrade ?? COLOR_GRADE_PRESETS[0].settings),
              mut.originDevice ?? 'sync',
              String(p.createdAt ?? mut.clientUpdatedAt ?? now),
              mut.clientUpdatedAt || now
            );
            applied.push(mut.mutationId);
          }
        }
      } else if (mut.entity === 'calendar') {
        if (mut.action === 'delete') {
          db.prepare('DELETE FROM calendar_entries WHERE id = ? AND user_id = ?').run(mut.id, userId);
          applied.push(mut.mutationId);
        } else if (mut.action === 'upsert' && mut.payload) {
          const p = mut.payload;
          db.prepare(`
            INSERT INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, version, updated_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title = excluded.title,
              scheduled_date = excluded.scheduled_date,
              platform = excluded.platform,
              status = excluded.status,
              seo_title = excluded.seo_title,
              seo_description = excluded.seo_description,
              seo_tags_json = excluded.seo_tags_json,
              hashtags_json = excluded.hashtags_json,
              version = COALESCE(calendar_entries.version, 1) + 1,
              updated_at = excluded.updated_at
            WHERE calendar_entries.user_id = excluded.user_id
          `).run(
            mut.id,
            userId,
            p.projectId ? String(p.projectId) : null,
            String(p.title ?? 'Scheduled Release'),
            String(p.species ?? 'Wildlife'),
            String(p.scheduledDate ?? now.slice(0, 10)),
            String(p.platform ?? 'YouTube Shorts'),
            String(p.status ?? 'planned'),
            String(p.seoTitle ?? ''),
            String(p.seoDescription ?? ''),
            JSON.stringify(Array.isArray(p.seoTags) ? p.seoTags : []),
            JSON.stringify(Array.isArray(p.hashtags) ? p.hashtags : []),
            mut.clientUpdatedAt || now,
            String(p.createdAt ?? now)
          );
          applied.push(mut.mutationId);
        }
      } else if (mut.entity === 'profile' && mut.action === 'upsert' && mut.payload) {
        const p = mut.payload;
        db.prepare(`
          UPDATE users SET name = COALESCE(?, name), preferred_language = COALESCE(?, preferred_language), default_aspect_ratio = COALESCE(?, default_aspect_ratio)
          WHERE id = ?
        `).run(
          p.name ? String(p.name) : null,
          p.preferredLanguage ? String(p.preferredLanguage) : null,
          p.defaultAspectRatio ? String(p.defaultAspectRatio) : null,
          userId
        );
        applied.push(mut.mutationId);
      }

      db.prepare(`
        INSERT OR IGNORE INTO processed_sync_mutations (mutation_id, user_id, entity, entity_id, processed_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(mut.mutationId, userId, mut.entity, mut.id, now);
    }

    const latestProjects = (
      db.prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC').all(userId) as Record<string, unknown>[]
    ).map(mapProjectRow);

    res.json({
      ok: true,
      serverTimestamp: new Date().toISOString(),
      applied,
      duplicates,
      conflicts,
      projects: latestProjects,
    });
  });

  // ---------------- NOTIFICATIONS ----------------
  router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({
      notifications: rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        title: String(r.title),
        message: String(r.message),
        category: String(r.category),
        isRead: Number(r.is_read) === 1,
        createdAt: String(r.created_at),
      })),
    });
  });

  router.post('/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  // ---------------- BACKUP & RESTORE ----------------
  router.get('/backup/export', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const projects = (
      db.prepare('SELECT * FROM projects WHERE user_id = ?').all(userId) as Record<string, unknown>[]
    ).map(mapProjectRow);
    const calendar = (
      db.prepare('SELECT * FROM calendar_entries WHERE user_id = ?').all(userId) as Record<string, unknown>[]
    ).map(mapCalendarRow);

    const payload = {
      app: 'ANIMAL BYTE AI — Creator Studio',
      exportedAt: new Date().toISOString(),
      projects,
      calendar,
    };

    res.setHeader('Content-Disposition', `attachment; filename="animal-byte-ai-backup-${Date.now()}.json"`);
    res.json(payload);
  });

  router.post('/backup/restore', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const { projects, calendar } = req.body as {
      projects?: Array<ReturnType<typeof mapProjectRow>>;
      calendar?: Array<ReturnType<typeof mapCalendarRow>>;
    };

    if (!Array.isArray(projects)) {
      res.status(400).json({ error: 'Invalid backup payload: projects array missing.' });
      return;
    }

    let restoredProjects = 0;
    const insertProj = db.prepare(`
      INSERT OR REPLACE INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of projects) {
      if (!p.id || !p.title) continue;
      insertProj.run(
        p.id,
        userId,
        p.title,
        p.species || 'Wildlife',
        p.topic || 'Documentary',
        p.mode || 'hybrid',
        p.language || 'en',
        p.aspectRatio || '9:16',
        p.fps || 30,
        p.durationSec || 24,
        p.thumbnailUrl || STARTER_SPECIES[0].starterImageUrl,
        p.status || 'draft',
        JSON.stringify(p.timeline),
        p.aiContent ? JSON.stringify(p.aiContent) : null,
        JSON.stringify(p.colorGrade ?? COLOR_GRADE_PRESETS[0].settings),
        p.createdAt || new Date().toISOString(),
        new Date().toISOString()
      );
      restoredProjects++;
    }

    if (Array.isArray(calendar)) {
      const insertCal = db.prepare(`
        INSERT OR REPLACE INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const c of calendar) {
        if (!c.id || !c.title) continue;
        insertCal.run(
          c.id,
          userId,
          c.projectId ?? null,
          c.title,
          c.species || 'Wildlife',
          c.scheduledDate,
          c.platform || 'YouTube Shorts',
          c.status || 'planned',
          c.seoTitle || '',
          c.seoDescription || '',
          JSON.stringify(c.seoTags ?? []),
          JSON.stringify(c.hashtags ?? []),
          c.createdAt || new Date().toISOString()
        );
      }
    }

    addNotification(userId, 'Workspace Restored', `Restored ${restoredProjects} project(s) from backup.`, 'system');
    res.json({ restoredProjects });
  });

  // ---------------- DELIVERABLES & ZIP ARCHIVE ----------------
  const COMPLETE_ZIP_FILENAME = 'ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip';

  router.get('/deliverables/status', requireAuth, (_req, res) => {
    const bundleRoot = path.resolve(ROOT_DIR, 'ANIMAL_BYTE_AI');
    const rootWorkflowPath = path.resolve(ROOT_DIR, '.github', 'workflows', 'build-distributables.yml');
    const bundleWorkflowPath = path.resolve(bundleRoot, '.github', 'workflows', 'build-distributables.yml');
    if (fs.existsSync(rootWorkflowPath) && !fs.existsSync(bundleWorkflowPath)) {
      try {
        syncDeliverablesBundle();
      } catch {
        // Handled cleanly below
      }
    }

    const zipPath = path.resolve(STORAGE_DIR, COMPLETE_ZIP_FILENAME);
    const webDist = path.resolve(ROOT_DIR, 'dist', 'index.html');
    const validation = validateZipFile(zipPath);

    const winReleaseDir = path.resolve(bundleRoot, 'windows', 'release');
    const winExe = fs.existsSync(winReleaseDir)
      ? fs.readdirSync(winReleaseDir).find((f) => f.toLowerCase().endsWith('.exe')) ?? null
      : null;

    const apkCandidates = [
      path.resolve(bundleRoot, 'android', 'build', 'app', 'outputs', 'flutter-apk', 'ANIMAL BYTE AI.apk'),
      path.resolve(bundleRoot, 'android', 'build', 'app', 'outputs', 'flutter-apk', 'app-release.apk'),
    ];
    const foundApkPath = apkCandidates.find((p) => fs.existsSync(p)) ?? null;
    const apkExists = Boolean(foundApkPath);

    const workflowReady = fs.existsSync(rootWorkflowPath) && fs.existsSync(bundleWorkflowPath);

    res.json({
      structurePresent: fs.existsSync(bundleRoot),
      webProductionBuilt: fs.existsSync(webDist),
      zipExists: validation.valid,
      zipFileName: COMPLETE_ZIP_FILENAME,
      zipSizeBytes: validation.valid ? validation.sizeBytes : 0,
      zipEntryCount: validation.entryCount,
      zipDownloadUrl: '/api/deliverables/download-zip',
      bundleSizeBytes: getDirectorySizeBytes(bundleRoot),
      githubWorkflowPath: workflowReady ? '.github/workflows/build-distributables.yml' : null,
      githubWorkflowInZip: validation.valid && validation.hasWorkflow,
      cloudLimits: {
        architecture: 'Free-first Cross-Network HTTPS (Web + Windows EXE + Android APK)',
        publicCloudUrl: process.env.APP_URL || null,
        freeTierNotes: [
          'Cloud Sync API operates over public HTTPS with zero LAN/localhost dependency across mobile & desktop networks.',
          'Supabase Free Tier limits: 500 MB PostgreSQL metadata storage, 1 GB cloud object storage, 5 GB egress/month.',
          'Heavy MP4 video encoding runs locally on Windows (bundled ffmpeg-static) or Android (FFmpegKit) and optionally on this server.',
        ],
      },
      platforms: [
        {
          id: 'web',
          name: 'Responsive Website & Cloud Sync Backend',
          compiled: fs.existsSync(webDist),
          artifact: 'dist/ (Vite + Express + SQLite/Postgres Schema + FFmpeg)',
          downloadUrl: fs.existsSync(webDist) ? '/api/deliverables/download-zip' : null,
          note: fs.existsSync(webDist)
            ? 'Production web & backend build verified and active.'
            : 'Development server active; run npm run build to generate dist/.',
        },
        {
          id: 'windows',
          name: 'Windows Desktop App (ANIMAL BYTE AI.exe)',
          compiled: Boolean(winExe),
          artifact: winExe ? `ANIMAL_BYTE_AI/windows/release/${winExe}` : 'ANIMAL_BYTE_AI/windows/ (electron/main.ts, electron-builder.yml)',
          downloadUrl: winExe ? '/api/deliverables/artifact/windows' : null,
          note: winExe
            ? 'Compiled Windows NSIS installer EXE verified on disk.'
            : workflowReady
              ? 'Not compiled in this Linux container (no Windows/NSIS/Wine tooling). GitHub Actions workflow (.github/workflows/build-distributables.yml) builds ANIMAL BYTE AI.exe on windows-latest.'
              : 'Not compiled in this Linux container and GitHub Actions workflow file is missing.',
        },
        {
          id: 'android',
          name: 'Android Application (ANIMAL BYTE AI.apk)',
          compiled: apkExists,
          artifact: foundApkPath
            ? path.relative(ROOT_DIR, foundApkPath)
            : 'ANIMAL_BYTE_AI/android/ (lib/main.dart, AndroidManifest.xml, build.gradle.kts)',
          downloadUrl: apkExists ? '/api/deliverables/artifact/android' : null,
          note: apkExists
            ? 'Compiled Android release APK verified on disk.'
            : workflowReady
              ? 'Not compiled in this Linux container (Flutter SDK and Android SDK are not installed). GitHub Actions workflow (.github/workflows/build-distributables.yml) builds ANIMAL BYTE AI.apk on ubuntu-latest.'
              : 'Not compiled in this Linux container and GitHub Actions workflow file is missing.',
        },
      ],
    });
  });

  router.get('/deliverables/artifact/:platform', (req, res) => {
    const bundleRoot = path.resolve(ROOT_DIR, 'ANIMAL_BYTE_AI');
    const platform = req.params.platform;

    if (platform === 'windows') {
      const winReleaseDir = path.resolve(bundleRoot, 'windows', 'release');
      const winExe = fs.existsSync(winReleaseDir)
        ? fs.readdirSync(winReleaseDir).find((f) => f.toLowerCase().endsWith('.exe'))
        : undefined;
      if (!winExe) {
        res.status(404).json({ error: 'Compiled Windows EXE is not present in this environment. Run GitHub Actions windows-latest job.' });
        return;
      }
      res.download(path.resolve(winReleaseDir, winExe), 'ANIMAL BYTE AI.exe');
      return;
    }

    if (platform === 'android') {
      const apkCandidates = [
        path.resolve(bundleRoot, 'android', 'build', 'app', 'outputs', 'flutter-apk', 'ANIMAL BYTE AI.apk'),
        path.resolve(bundleRoot, 'android', 'build', 'app', 'outputs', 'flutter-apk', 'app-release.apk'),
      ];
      const apkPath = apkCandidates.find((p) => fs.existsSync(p));
      if (!apkPath) {
        res.status(404).json({ error: 'Compiled Android APK is not present in this environment. Run GitHub Actions ubuntu-latest job.' });
        return;
      }
      res.download(apkPath, 'ANIMAL BYTE AI.apk');
      return;
    }

    res.status(404).json({ error: 'Unknown artifact platform.' });
  });

  router.post('/deliverables/build-zip', requireAuth, async (_req, res) => {
    try {
      const zipPath = await createDeliverablesZip();
      const validation = validateZipFile(zipPath);
      if (!validation.valid) {
        res.status(500).json({ error: `Generated ZIP failed validation: ${validation.reason}` });
        return;
      }
      res.json({
        ok: true,
        zipFileName: COMPLETE_ZIP_FILENAME,
        zipSizeBytes: validation.sizeBytes,
        zipEntryCount: validation.entryCount,
        zipDownloadUrl: '/api/deliverables/download-zip',
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to package ZIP.' });
    }
  });

  const handleDownloadCompleteZip = async (req: express.Request, res: express.Response) => {
    try {
      const zipPath = path.resolve(STORAGE_DIR, COMPLETE_ZIP_FILENAME);
      let validation = validateZipFile(zipPath);
      if (!validation.valid) {
        await createDeliverablesZip();
        validation = validateZipFile(zipPath);
      }
      if (!validation.valid) {
        res.status(500).json({ error: `ZIP archive validation failed: ${validation.reason}` });
        return;
      }

      const stat = fs.statSync(zipPath);
      res.status(200);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${COMPLETE_ZIP_FILENAME}"`);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(zipPath);
      stream.on('error', (streamErr) => {
        if (!res.headersSent) {
          res.status(500).json({ error: streamErr.message || 'Failed to read ZIP archive.' });
        } else {
          res.destroy(streamErr);
        }
      });
      res.on('close', () => {
        if (!stream.destroyed) {
          stream.destroy();
        }
      });
      stream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to download ZIP.' });
      }
    }
  };

  router.get('/deliverables/download-zip', handleDownloadCompleteZip);
  router.get('/deliverables/download-complete-zip', handleDownloadCompleteZip);

  return router;
}

const MIN_VALID_ZIP_BYTES = 100 * 1024; // Reject empty or unexpectedly small (<100 KB) archives
let activeZipBuildPromise: Promise<string> | null = null;

const REQUIRED_ZIP_ENTRIES = [
  'ANIMAL_BYTE_AI/.github/workflows/build-distributables.yml',
  'ANIMAL_BYTE_AI/README.md',
  'ANIMAL_BYTE_AI/.gitignore',
  'ANIMAL_BYTE_AI/.env.example',
  'ANIMAL_BYTE_AI/cloud/supabase_schema.sql',
  'ANIMAL_BYTE_AI/documentation/INSTALLATION.md',
  'ANIMAL_BYTE_AI/documentation/DEPLOYMENT.md',
  'ANIMAL_BYTE_AI/documentation/TROUBLESHOOTING.md',
  'ANIMAL_BYTE_AI/documentation/ARCHITECTURE_AND_API.md',
  'ANIMAL_BYTE_AI/windows/electron-builder.yml',
  'ANIMAL_BYTE_AI/windows/package.json',
  'ANIMAL_BYTE_AI/android/pubspec.yaml',
  'ANIMAL_BYTE_AI/android/android/app/build.gradle.kts',
  'ANIMAL_BYTE_AI/build-scripts/build-windows.ps1',
  'ANIMAL_BYTE_AI/build-scripts/build-android.sh',
];

const FORBIDDEN_ZIP_PATTERNS = [
  /(^|\/)\.env$/i,
  /(^|\/)\.env\.(?!example$)[^/]+$/i,
  /\.db(-wal|-shm)?$/i,
  /\.jks$/i,
  /\.keystore$/i,
  /(^|\/)key\.properties$/i,
  /(^|\/)node_modules(\/|$)/i,
  /(^|\/)\.git(\/|$)/i,
];

export function validateZipFile(zipPath: string): {
  valid: boolean;
  sizeBytes: number;
  entryCount: number;
  hasWorkflow: boolean;
  reason?: string;
} {
  if (!fs.existsSync(zipPath)) {
    return { valid: false, sizeBytes: 0, entryCount: 0, hasWorkflow: false, reason: 'ZIP file does not exist.' };
  }
  const stat = fs.statSync(zipPath);
  if (!stat.isFile() || stat.size < MIN_VALID_ZIP_BYTES) {
    return {
      valid: false,
      sizeBytes: stat.size,
      entryCount: 0,
      hasWorkflow: false,
      reason: `ZIP file is empty or unexpectedly small (${stat.size} bytes).`,
    };
  }

  const rootWorkflowPath = path.resolve(ROOT_DIR, '.github', 'workflows', 'build-distributables.yml');
  if (fs.existsSync(rootWorkflowPath)) {
    const workflowStat = fs.statSync(rootWorkflowPath);
    if (workflowStat.mtimeMs > stat.mtimeMs + 1000) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount: 0,
        hasWorkflow: false,
        reason: 'Cached ZIP is older than updated .github/workflows/build-distributables.yml.',
      };
    }
  }

  const fd = fs.openSync(zipPath, 'r');
  try {
    const header = Buffer.alloc(4);
    fs.readSync(fd, header, 0, 4, 0);
    // Local file header magic: PK\x03\x04
    if (header[0] !== 0x50 || header[1] !== 0x4b || header[2] !== 0x03 || header[3] !== 0x04) {
      return { valid: false, sizeBytes: stat.size, entryCount: 0, hasWorkflow: false, reason: 'Invalid ZIP header signature.' };
    }

    const tailLen = Math.min(stat.size, 65558);
    const tail = Buffer.alloc(tailLen);
    fs.readSync(fd, tail, 0, tailLen, stat.size - tailLen);

    let eocdOffset = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      return { valid: false, sizeBytes: stat.size, entryCount: 0, hasWorkflow: false, reason: 'Missing ZIP End of Central Directory.' };
    }

    const entryCount = tail.readUInt16LE(eocdOffset + 10);
    if (entryCount < 15) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount,
        hasWorkflow: false,
        reason: `ZIP contains too few entries (${entryCount}).`,
      };
    }

    const cdSize = tail.readUInt32LE(eocdOffset + 12);
    const cdOffset = tail.readUInt32LE(eocdOffset + 16);
    const entryNames = new Set<string>();
    if (cdSize > 0 && cdOffset + cdSize <= stat.size) {
      const cdBuf = Buffer.alloc(cdSize);
      fs.readSync(fd, cdBuf, 0, cdSize, cdOffset);
      let cursor = 0;
      while (cursor + 46 <= cdBuf.length) {
        if (cdBuf[cursor] !== 0x50 || cdBuf[cursor + 1] !== 0x4b || cdBuf[cursor + 2] !== 0x01 || cdBuf[cursor + 3] !== 0x02) {
          break;
        }
        const nameLen = cdBuf.readUInt16LE(cursor + 28);
        const extraLen = cdBuf.readUInt16LE(cursor + 30);
        const commentLen = cdBuf.readUInt16LE(cursor + 32);
        const nameStart = cursor + 46;
        const nameEnd = nameStart + nameLen;
        if (nameEnd > cdBuf.length) break;
        entryNames.add(cdBuf.subarray(nameStart, nameEnd).toString('utf-8'));
        cursor = nameEnd + extraLen + commentLen;
      }
    }

    const sensitiveLeak = Array.from(entryNames).find((entry) =>
      FORBIDDEN_ZIP_PATTERNS.some((pattern) => pattern.test(entry))
    );
    if (sensitiveLeak) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount,
        hasWorkflow: false,
        reason: `ZIP security validation blocked excluded file: ${sensitiveLeak}`,
      };
    }

    const hasWorkflow = entryNames.has('ANIMAL_BYTE_AI/.github/workflows/build-distributables.yml');
    const missingRequired = REQUIRED_ZIP_ENTRIES.filter((reqEntry) => !entryNames.has(reqEntry));
    if (missingRequired.length > 0) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount,
        hasWorkflow,
        reason: `ZIP missing required entries: ${missingRequired.join(', ')}`,
      };
    }

    return { valid: true, sizeBytes: stat.size, entryCount, hasWorkflow };
  } finally {
    fs.closeSync(fd);
  }
}

function syncDeliverablesBundle(): void {
  const bundleRoot = path.resolve(ROOT_DIR, 'ANIMAL_BYTE_AI');
  if (!fs.existsSync(bundleRoot)) {
    fs.mkdirSync(bundleRoot, { recursive: true });
  }

  // Sync website source & production dist (if present)
  const websiteDir = path.resolve(bundleRoot, 'website');
  fs.mkdirSync(websiteDir, { recursive: true });

  const srcDir = path.resolve(ROOT_DIR, 'src');
  if (fs.existsSync(srcDir)) {
    fs.cpSync(srcDir, path.resolve(websiteDir, 'src'), { recursive: true, force: true });
  }
  const distDir = path.resolve(ROOT_DIR, 'dist');
  if (fs.existsSync(distDir)) {
    fs.cpSync(distDir, path.resolve(websiteDir, 'dist'), { recursive: true, force: true });
  }
  for (const file of ['index.html', 'package.json', 'tsconfig.json', 'vite.config.ts', 'metadata.json']) {
    const srcFile = path.resolve(ROOT_DIR, file);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.resolve(websiteDir, file));
    }
  }

  // Sync backend, compiled backend server.js (if built), shared, database, assets, .github/workflows, .gitignore, .env.example
  const backendSrc = path.resolve(ROOT_DIR, 'backend');
  const backendDst = path.resolve(bundleRoot, 'backend');
  if (fs.existsSync(backendSrc)) {
    fs.cpSync(backendSrc, backendDst, { recursive: true, force: true });
  }
  const serverEntry = path.resolve(ROOT_DIR, 'server.ts');
  if (fs.existsSync(serverEntry)) {
    fs.copyFileSync(serverEntry, path.resolve(backendDst, 'server.ts'));
  }
  const compiledServer = path.resolve(ROOT_DIR, 'dist', 'server.js');
  if (fs.existsSync(compiledServer)) {
    fs.copyFileSync(compiledServer, path.resolve(backendDst, 'server.js'));
    fs.copyFileSync(compiledServer, path.resolve(backendDst, 'server.mjs'));
  }

  const sharedSrc = path.resolve(ROOT_DIR, 'shared');
  if (fs.existsSync(sharedSrc)) {
    fs.cpSync(sharedSrc, path.resolve(bundleRoot, 'shared'), { recursive: true, force: true });
  }

  const dbDst = path.resolve(bundleRoot, 'database');
  fs.mkdirSync(dbDst, { recursive: true });
  for (const dbFile of ['schema.sql', 'db.ts']) {
    const srcDbFile = path.resolve(ROOT_DIR, 'database', dbFile);
    if (fs.existsSync(srcDbFile)) {
      fs.copyFileSync(srcDbFile, path.resolve(dbDst, dbFile));
    }
  }

  const assetsSrc = path.resolve(ROOT_DIR, 'src', 'assets');
  if (fs.existsSync(assetsSrc)) {
    fs.cpSync(assetsSrc, path.resolve(bundleRoot, 'assets'), { recursive: true, force: true });
  }

  const workflowsSrc = path.resolve(ROOT_DIR, '.github', 'workflows');
  if (fs.existsSync(workflowsSrc)) {
    fs.cpSync(workflowsSrc, path.resolve(bundleRoot, '.github', 'workflows'), { recursive: true, force: true });
  }

  for (const rootCopyFile of ['.env.example', '.gitignore']) {
    const srcCopy = path.resolve(ROOT_DIR, rootCopyFile);
    if (fs.existsSync(srcCopy)) {
      fs.copyFileSync(srcCopy, path.resolve(bundleRoot, rootCopyFile));
    }
  }
}

function collectBundleFiles(dirPath: string, bundleRoot: string, files: Array<{ fullPath: string; arcName: string }>): void {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const lower = entry.name.toLowerCase();
    if (
      entry.name === 'node_modules' ||
      entry.name === '.git' ||
      entry.name === '.dart_tool' ||
      entry.name === 'release' ||
      entry.name === 'dist-electron' ||
      entry.name === 'dist-artifacts' ||
      (lower.startsWith('.env') && lower !== '.env.example') ||
      lower === 'key.properties' ||
      lower.endsWith('.db') ||
      lower.endsWith('.db-wal') ||
      lower.endsWith('.db-shm') ||
      lower.endsWith('.jks') ||
      lower.endsWith('.keystore')
    ) {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectBundleFiles(fullPath, bundleRoot, files);
    } else if (entry.isFile()) {
      const rel = path.relative(bundleRoot, fullPath).split(path.sep).join('/');
      files.push({ fullPath, arcName: `ANIMAL_BYTE_AI/${rel}` });
    }
  }
}

export async function createDeliverablesZip(): Promise<string> {
  if (activeZipBuildPromise) {
    return activeZipBuildPromise;
  }

  activeZipBuildPromise = (async () => {
    syncDeliverablesBundle();

    const bundleRoot = path.resolve(ROOT_DIR, 'ANIMAL_BYTE_AI');
    const zipPath = path.resolve(STORAGE_DIR, 'ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip');
    const legacyZipPath = path.resolve(STORAGE_DIR, 'ANIMAL_BYTE_AI_Release.zip');
    const tempZipPath = path.resolve(STORAGE_DIR, `ANIMAL_BYTE_AI_COMPLETE_RELEASE.tmp-${crypto.randomUUID().slice(0, 8)}.zip`);

    if (!fs.existsSync(bundleRoot)) {
      throw new Error('ANIMAL_BYTE_AI deliverable directory has not been generated yet.');
    }

    const bundleFiles: Array<{ fullPath: string; arcName: string }> = [];
    collectBundleFiles(bundleRoot, bundleRoot, bundleFiles);
    if (bundleFiles.length < 15) {
      throw new Error(`Deliverable folder has insufficient files (${bundleFiles.length}).`);
    }

    try {
      await new Promise<void>((resolve, reject) => {
        const output = fs.createWriteStream(tempZipPath);
        const archive = new ZipArchive({ zlib: { level: 6 } });

        let settled = false;
        const fail = (err: Error) => {
          if (settled) return;
          settled = true;
          reject(err);
        };

        output.on('close', () => {
          if (settled) return;
          settled = true;
          resolve();
        });
        output.on('error', fail);
        archive.on('error', fail);

        archive.pipe(output);
        for (const item of bundleFiles) {
          archive.file(item.fullPath, { name: item.arcName });
        }
        archive.finalize().catch(fail);
      });

      const check = validateZipFile(tempZipPath);
      if (!check.valid) {
        throw new Error(`ZIP validation failed: ${check.reason}`);
      }

      fs.renameSync(tempZipPath, zipPath);
      if (fs.existsSync(legacyZipPath)) {
        try {
          fs.unlinkSync(legacyZipPath);
        } catch {
          // Ignore non-critical cleanup error
        }
      }
      return zipPath;
    } catch (err) {
      if (fs.existsSync(tempZipPath)) {
        fs.unlinkSync(tempZipPath);
      }
      throw err;
    }
  })();

  try {
    return await activeZipBuildPromise;
  } finally {
    activeZipBuildPromise = null;
  }
}
