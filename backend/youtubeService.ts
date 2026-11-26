import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { addNotification, db, EXPORTS_DIR, mapYouTubeUploadRow } from '../database/db';
import type { YouTubeChannelVideo, YouTubeUpload } from '../shared/types';

export function isYouTubeOAuthConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_CLIENT_ID?.trim() && process.env.YOUTUBE_CLIENT_SECRET?.trim());
}

function getRedirectUri(reqOrigin?: string): string {
  if (process.env.YOUTUBE_REDIRECT_URI?.trim()) {
    return process.env.YOUTUBE_REDIRECT_URI.trim();
  }
  const base = process.env.APP_URL?.trim() || reqOrigin || 'http://localhost:3000';
  return `${base.replace(/\/+$/, '')}/api/youtube/callback`;
}

export function buildYouTubeAuthUrl(userId: string, reqOrigin?: string): string {
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error('YOUTUBE_CLIENT_ID is not configured on the server.');
  }
  const state = Buffer.from(JSON.stringify({ userId, nonce: crypto.randomBytes(8).toString('hex') })).toString('base64url');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri(reqOrigin),
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/youtube',
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/yt-analytics.readonly',
    ].join(' '),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeYouTubeCode(code: string, userId: string, reqOrigin?: string): Promise<string | null> {
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('YouTube OAuth client credentials are not configured.');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: getRedirectUri(reqOrigin),
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`YouTube OAuth token exchange failed: ${errText}`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  let channelTitle: string | null = null;
  try {
    const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (chRes.ok) {
      const chJson = (await chRes.json()) as { items?: Array<{ snippet?: { title?: string } }> };
      channelTitle = chJson.items?.[0]?.snippet?.title ?? null;
    }
  } catch {
    // Non-fatal
  }

  const now = new Date().toISOString();
  const expiryDate = Date.now() + (tokenData.expires_in || 3600) * 1000;

  db.prepare(`
    INSERT INTO youtube_connections (id, user_id, channel_title, access_token, refresh_token, expiry_date, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      channel_title = excluded.channel_title,
      access_token = excluded.access_token,
      refresh_token = COALESCE(excluded.refresh_token, youtube_connections.refresh_token),
      expiry_date = excluded.expiry_date,
      updated_at = excluded.updated_at
  `).run(
    `yt-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    channelTitle,
    tokenData.access_token,
    tokenData.refresh_token ?? null,
    expiryDate,
    now
  );

  return channelTitle;
}

export function getYouTubeConnection(userId: string): {
  connected: boolean;
  channelTitle: string | null;
  accessToken: string | null;
} {
  const row = db
    .prepare('SELECT channel_title, access_token FROM youtube_connections WHERE user_id = ?')
    .get(userId) as { channel_title: string | null; access_token: string | null } | undefined;

  if (!row || !row.access_token) {
    return { connected: false, channelTitle: null, accessToken: null };
  }
  return { connected: true, channelTitle: row.channel_title, accessToken: row.access_token };
}

export async function getValidAccessToken(userId: string): Promise<string | null> {
  const row = db
    .prepare('SELECT access_token, refresh_token, expiry_date FROM youtube_connections WHERE user_id = ?')
    .get(userId) as
    | { access_token: string | null; refresh_token: string | null; expiry_date: number | null }
    | undefined;

  if (!row || !row.access_token) return null;

  const isExpiredOrSoon = row.expiry_date != null && Date.now() >= row.expiry_date - 120_000;
  if (!isExpiredOrSoon) return row.access_token;

  if (!row.refresh_token || !isYouTubeOAuthConfigured()) {
    return row.access_token;
  }

  try {
    const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.YOUTUBE_CLIENT_ID!.trim(),
        client_secret: process.env.YOUTUBE_CLIENT_SECRET!.trim(),
        refresh_token: row.refresh_token,
        grant_type: 'refresh_token',
      }),
    });
    if (!refreshRes.ok) return row.access_token;
    const data = (await refreshRes.json()) as { access_token: string; expires_in?: number };
    const newExpiry = Date.now() + (data.expires_in || 3600) * 1000;
    db.prepare('UPDATE youtube_connections SET access_token = ?, expiry_date = ?, updated_at = ? WHERE user_id = ?').run(
      data.access_token,
      newExpiry,
      new Date().toISOString(),
      userId
    );
    return data.access_token;
  } catch {
    return row.access_token;
  }
}

export async function fetchAuthorizedChannelAnalytics(userId: string): Promise<{
  connected: boolean;
  channelTitle: string | null;
  subscribers: number | null;
  totalViews: number | null;
  videoCount: number | null;
  error?: string;
}> {
  const conn = getYouTubeConnection(userId);
  if (!conn.connected) {
    return { connected: false, channelTitle: null, subscribers: null, totalViews: null, videoCount: null };
  }
  const accessToken = (await getValidAccessToken(userId)) ?? conn.accessToken;
  if (!accessToken) {
    return { connected: false, channelTitle: null, subscribers: null, totalViews: null, videoCount: null };
  }

  try {
    const res = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      return {
        connected: true,
        channelTitle: conn.channelTitle,
        subscribers: null,
        totalViews: null,
        videoCount: null,
        error: 'Unable to fetch live YouTube statistics. Token may need re-authorization.',
      };
    }
    const data = (await res.json()) as {
      items?: Array<{
        snippet?: { title?: string };
        statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string };
      }>;
    };
    const ch = data.items?.[0];
    return {
      connected: true,
      channelTitle: ch?.snippet?.title ?? conn.channelTitle,
      subscribers: ch?.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : null,
      totalViews: ch?.statistics?.viewCount ? Number(ch.statistics.viewCount) : null,
      videoCount: ch?.statistics?.videoCount ? Number(ch.statistics.videoCount) : null,
    };
  } catch (err) {
    return {
      connected: true,
      channelTitle: conn.channelTitle,
      subscribers: null,
      totalViews: null,
      videoCount: null,
      error: err instanceof Error ? err.message : 'Failed to connect to YouTube API.',
    };
  }
}

export async function fetchMyYouTubeVideos(userId: string): Promise<YouTubeChannelVideo[]> {
  const accessToken = await getValidAccessToken(userId);
  if (!accessToken) {
    throw new Error('YouTube channel is not connected.');
  }

  const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!chRes.ok) {
    const errText = await chRes.text();
    throw new Error(`Failed to fetch YouTube channel uploads playlist (${chRes.status}): ${errText}`);
  }
  const chData = (await chRes.json()) as {
    items?: Array<{ contentDetails?: { relatedPlaylists?: { uploads?: string } } }>;
  };
  const uploadsPlaylistId = chData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) {
    return [];
  }

  const plRes = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=25&playlistId=${encodeURIComponent(uploadsPlaylistId)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!plRes.ok) {
    const errText = await plRes.text();
    throw new Error(`Failed to list YouTube uploads (${plRes.status}): ${errText}`);
  }
  const plData = (await plRes.json()) as {
    items?: Array<{ contentDetails?: { videoId?: string } }>;
  };
  const videoIds = (plData.items ?? []).map((i) => i.contentDetails?.videoId).filter((v): v is string => Boolean(v));
  if (videoIds.length === 0) {
    return [];
  }

  const vidRes = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,status,statistics&id=${encodeURIComponent(videoIds.join(','))}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!vidRes.ok) {
    const errText = await vidRes.text();
    throw new Error(`Failed to fetch YouTube video details (${vidRes.status}): ${errText}`);
  }
  const vidData = (await vidRes.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        publishedAt?: string;
        tags?: string[];
        categoryId?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
      };
      status?: {
        privacyStatus?: 'private' | 'unlisted' | 'public';
        publishAt?: string;
      };
      statistics?: {
        viewCount?: string;
        likeCount?: string;
        commentCount?: string;
      };
    }>;
  };

  return (vidData.items ?? []).map((item) => ({
    videoId: item.id,
    title: item.snippet?.title ?? 'Untitled Video',
    description: item.snippet?.description ?? '',
    thumbnailUrl:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      item.snippet?.thumbnails?.default?.url ||
      '',
    publishedAt: item.snippet?.publishedAt ?? '',
    url: `https://www.youtube.com/watch?v=${item.id}`,
    privacyStatus: item.status?.privacyStatus ?? 'private',
    scheduledPublishAt: item.status?.publishAt ?? null,
    tags: item.snippet?.tags ?? [],
    categoryId: item.snippet?.categoryId ?? '15',
    viewsCount: item.statistics?.viewCount != null ? Number(item.statistics.viewCount) : null,
    likesCount: item.statistics?.likeCount != null ? Number(item.statistics.likeCount) : null,
    commentsCount: item.statistics?.commentCount != null ? Number(item.statistics.commentCount) : null,
  }));
}

export async function updateMyYouTubeVideo(params: {
  userId: string;
  videoId: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: 'private' | 'unlisted' | 'public';
  scheduledPublishAt?: string | null;
  categoryId?: string;
  userConfirmedUpdate: boolean;
}): Promise<YouTubeChannelVideo> {
  if (!params.userConfirmedUpdate) {
    throw new Error('Explicit user confirmation is required before updating a YouTube video.');
  }
  const accessToken = await getValidAccessToken(params.userId);
  if (!accessToken) {
    throw new Error('YouTube channel is not authorized.');
  }

  const body = {
    id: params.videoId,
    snippet: {
      title: params.title,
      description: params.description,
      tags: params.tags,
      categoryId: params.categoryId || '15',
    },
    status: {
      privacyStatus: params.scheduledPublishAt ? 'private' : params.privacyStatus,
      ...(params.scheduledPublishAt ? { publishAt: new Date(params.scheduledPublishAt).toISOString() } : {}),
    },
  };

  const res = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet,status', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`YouTube video update failed (${res.status}): ${errText}`);
  }
  const updated = (await res.json()) as {
    id: string;
    snippet?: {
      title?: string;
      description?: string;
      publishedAt?: string;
      tags?: string[];
      categoryId?: string;
      thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
    };
    status?: { privacyStatus?: 'private' | 'unlisted' | 'public'; publishAt?: string };
  };

  addNotification(params.userId, 'YouTube Video Updated', `Updated metadata for "${updated.snippet?.title ?? params.title}".`, 'youtube');

  return {
    videoId: updated.id,
    title: updated.snippet?.title ?? params.title,
    description: updated.snippet?.description ?? params.description,
    thumbnailUrl: updated.snippet?.thumbnails?.high?.url || updated.snippet?.thumbnails?.medium?.url || '',
    publishedAt: updated.snippet?.publishedAt ?? '',
    url: `https://www.youtube.com/watch?v=${updated.id}`,
    privacyStatus: updated.status?.privacyStatus ?? params.privacyStatus,
    scheduledPublishAt: updated.status?.publishAt ?? null,
    tags: updated.snippet?.tags ?? params.tags,
    categoryId: updated.snippet?.categoryId ?? '15',
    viewsCount: null,
    likesCount: null,
    commentsCount: null,
  };
}

export async function replaceYouTubeThumbnail(params: {
  userId: string;
  videoId: string;
  imageBuffer: Buffer;
  mimeType: string;
}): Promise<{ ok: boolean; thumbnailUrl: string | null }> {
  const accessToken = await getValidAccessToken(params.userId);
  if (!accessToken) {
    throw new Error('YouTube channel is not authorized.');
  }

  const res = await fetch(
    `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(params.videoId)}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': params.mimeType || 'image/jpeg',
      },
      body: new Uint8Array(params.imageBuffer),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`YouTube thumbnail upload failed (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as {
    items?: Array<{ high?: { url?: string }; default?: { url?: string } }>;
  };
  const thumbnailUrl = data.items?.[0]?.high?.url || data.items?.[0]?.default?.url || null;
  return { ok: true, thumbnailUrl };
}

export async function uploadVideoToYouTube(params: {
  userId: string;
  projectId: string | null;
  renderJobId: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: 'private' | 'unlisted' | 'public';
  scheduledAt: string | null;
  userAuthorizedConfirmation: boolean;
}): Promise<YouTubeUpload> {
  if (!params.userAuthorizedConfirmation) {
    throw new Error('Explicit user confirmation is required before uploading to YouTube.');
  }

  const conn = getYouTubeConnection(params.userId);
  if (!conn.connected || !conn.accessToken) {
    throw new Error('YouTube channel is not authorized. Please connect your YouTube account via OAuth first.');
  }

  const renderRow = db
    .prepare('SELECT output_path, status FROM render_jobs WHERE id = ? AND user_id = ?')
    .get(params.renderJobId, params.userId) as { output_path: string | null; status: string } | undefined;

  if (!renderRow || renderRow.status !== 'completed' || !renderRow.output_path) {
    throw new Error('A completed rendered MP4 export is required before uploading to YouTube.');
  }

  const resolvedVideo = path.resolve(renderRow.output_path);
  if (!resolvedVideo.startsWith(EXPORTS_DIR + path.sep) || !fs.existsSync(resolvedVideo)) {
    throw new Error('Rendered video file not found in exports storage.');
  }

  const uploadId = `ytup-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO youtube_uploads (id, user_id, project_id, render_job_id, title, description, tags_json, privacy_status, scheduled_at, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploading', ?)
  `).run(
    uploadId,
    params.userId,
    params.projectId,
    params.renderJobId,
    params.title,
    params.description,
    JSON.stringify(params.tags),
    params.privacyStatus,
    params.scheduledAt,
    now
  );

  try {
    const metadata = {
      snippet: {
        title: params.title,
        description: params.description,
        tags: params.tags,
        categoryId: '15', // Pets & Animals
      },
      status: {
        privacyStatus: params.scheduledAt ? 'private' : params.privacyStatus,
        ...(params.scheduledAt ? { publishAt: new Date(params.scheduledAt).toISOString() } : {}),
      },
    };

    // Initiate resumable upload session with YouTube Data API v3
    const initRes = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${conn.accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify(metadata),
      }
    );

    if (!initRes.ok) {
      const errBody = await initRes.text();
      throw new Error(`YouTube upload initialization failed (${initRes.status}): ${errBody}`);
    }

    const uploadUrl = initRes.headers.get('location');
    if (!uploadUrl) {
      throw new Error('YouTube API did not return a resumable upload location.');
    }

    const videoBuffer = fs.readFileSync(resolvedVideo);
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(videoBuffer.length),
      },
      body: videoBuffer,
    });

    if (!putRes.ok) {
      const errBody = await putRes.text();
      throw new Error(`YouTube video upload failed (${putRes.status}): ${errBody}`);
    }

    const uploadedJson = (await putRes.json()) as { id?: string };
    const finalStatus = params.scheduledAt ? 'scheduled' : 'published';

    db.prepare('UPDATE youtube_uploads SET youtube_video_id = ?, status = ? WHERE id = ?').run(
      uploadedJson.id ?? null,
      finalStatus,
      uploadId
    );

    addNotification(
      params.userId,
      'YouTube Upload Complete',
      `"${params.title}" uploaded to your YouTube channel.`,
      'youtube'
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'YouTube upload failed.';
    db.prepare('UPDATE youtube_uploads SET status = ?, error_message = ? WHERE id = ?').run('failed', msg, uploadId);
  }

  const row = db.prepare('SELECT * FROM youtube_uploads WHERE id = ?').get(uploadId) as Record<string, unknown>;
  return mapYouTubeUploadRow(row);
}
