import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { addNotification, db, EXPORTS_DIR, mapProjectRow, mapRenderJobRow, ROOT_DIR } from '../database/db';
import type { Project, RenderJob, TimelineClip } from '../shared/types';
import { timelineToSrt } from '../shared/wildlifeEngine';

function resolveSafeMediaPath(mediaUrl: string | undefined): string | null {
  if (!mediaUrl) return null;
  const cleanRel = mediaUrl.replace(/^\/+/, '');
  const resolved = path.resolve(ROOT_DIR, cleanRel);
  const allowedRoots = [
    path.resolve(ROOT_DIR, 'src', 'assets') + path.sep,
    path.resolve(ROOT_DIR, 'storage') + path.sep,
  ];
  if (!allowedRoots.some((prefix) => resolved.startsWith(prefix))) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
}

function isVideoFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return ['.mp4', '.mov', '.webm', '.mkv', '.avi'].includes(ext);
}

export function enqueueRenderJob(params: {
  userId: string;
  project: Project;
  presetId: string;
  width: number;
  height: number;
  fps: number;
  bitrateKbps: number;
  quality: string;
}): RenderJob {
  const jobId = `ren-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO render_jobs (id, user_id, project_id, project_title, preset_id, format, width, height, fps, bitrate_kbps, quality, status, progress, error_message, output_path, output_url, output_size_bytes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'mp4', ?, ?, ?, ?, ?, 'queued', 0, NULL, NULL, NULL, 0, ?, ?)
  `).run(
    jobId,
    params.userId,
    params.project.id,
    params.project.title,
    params.presetId,
    params.width,
    params.height,
    params.fps,
    params.bitrateKbps,
    params.quality,
    now,
    now
  );

  db.prepare('UPDATE projects SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    'rendering',
    now,
    params.project.id,
    params.userId
  );

  setImmediate(() => {
    void processRenderJob(jobId);
  });

  const row = db.prepare('SELECT * FROM render_jobs WHERE id = ?').get(jobId) as Record<string, unknown>;
  return mapRenderJobRow(row);
}

export async function processRenderJob(jobId: string): Promise<void> {
  const jobRow = db.prepare('SELECT * FROM render_jobs WHERE id = ?').get(jobId) as Record<string, unknown> | undefined;
  if (!jobRow) return;

  const job = mapRenderJobRow(jobRow);
  const projRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(job.projectId) as
    | Record<string, unknown>
    | undefined;

  if (!projRow) {
    markJobFailed(jobId, 'Source project no longer exists.');
    return;
  }

  const project = mapProjectRow(projRow);
  const now = new Date().toISOString();
  db.prepare('UPDATE render_jobs SET status = ?, progress = ?, error_message = NULL, updated_at = ? WHERE id = ?').run(
    'processing',
    5,
    now,
    jobId
  );

  const outputFileName = `${job.projectId}_${job.id}.mp4`;
  const outputPath = path.resolve(EXPORTS_DIR, outputFileName);
  const outputUrl = `/storage/exports/${outputFileName}`;
  const tempSrtPath = path.resolve(EXPORTS_DIR, `${job.id}.srt`);

  try {
    const v1Track = project.timeline.tracks.find((t) => t.type === 'video');
    const audioTracks = project.timeline.tracks.filter((t) => (t.type === 'audio' || t.type === 'music') && !t.muted);
    const textTrack = project.timeline.tracks.find((t) => t.type === 'text' && !t.muted);

    const videoClips = [...(v1Track?.clips ?? [])]
      .sort((a, b) => a.startSec - b.startSec)
      .filter((c) => resolveSafeMediaPath(c.mediaUrl) !== null);

    const audioClips: TimelineClip[] = [];
    for (const tr of audioTracks) {
      for (const c of tr.clips) {
        if (!c.muted && resolveSafeMediaPath(c.mediaUrl)) {
          audioClips.push(c);
        }
      }
    }

    const totalDuration = Math.max(
      3,
      videoClips.reduce((acc, c) => acc + Math.max(1, c.durationSec / Math.max(0.5, c.speed)), 0) ||
        project.durationSec ||
        10
    );

    const args: string[] = ['-y'];
    const filterParts: string[] = [];
    let inputIdx = 0;
    const videoStreamLabels: string[] = [];

    if (videoClips.length === 0) {
      // Fallback dark slate wildlife title canvas if user exported an empty timeline
      args.push('-f', 'lavfi', '-i', `color=c=#0D1210:s=${job.width}x${job.height}:d=${totalDuration}:r=${job.fps}`);
      filterParts.push(`[${inputIdx}:v]format=yuv420p[vbase]`);
      inputIdx++;
    } else {
      for (let i = 0; i < videoClips.length; i++) {
        const clip = videoClips[i];
        const filePath = resolveSafeMediaPath(clip.mediaUrl)!;
        const clipDur = Math.max(1, Number((clip.durationSec / Math.max(0.5, clip.speed)).toFixed(2)));

        if (isVideoFile(filePath)) {
          args.push('-ss', String(Math.max(0, clip.trimStartSec)), '-t', String(clipDur), '-i', filePath);
        } else {
          args.push('-loop', '1', '-t', String(clipDur), '-i', filePath);
        }

        const label = `vc${i}`;
        const scaleFilter =
          clip.cropMode === 'contain'
            ? `scale=${job.width}:${job.height}:force_original_aspect_ratio=decrease,pad=${job.width}:${job.height}:(ow-iw)/2:(oh-ih)/2:color=#090B0A`
            : `scale=${job.width}:${job.height}:force_original_aspect_ratio=increase,crop=${job.width}:${job.height}`;

        const speedFilter = clip.speed !== 1 ? `,setpts=PTS/${clip.speed}` : '';
        filterParts.push(`[${inputIdx}:v]${scaleFilter},fps=${job.fps},setsar=1${speedFilter}[${label}]`);
        videoStreamLabels.push(`[${label}]`);
        inputIdx++;
      }

      if (videoStreamLabels.length === 1) {
        filterParts.push(`${videoStreamLabels[0]}copy[vbase]`);
      } else {
        filterParts.push(`${videoStreamLabels.join('')}concat=n=${videoStreamLabels.length}:v=1:a=0[vbase]`);
      }
    }

    // Apply color grading (brightness + exposure + contrast + saturation)
    const cg = project.colorGrade;
    const rawBright = (cg?.brightness ?? 0) + (cg?.exposure ?? 0) * 0.65;
    const brightness = Math.max(-0.5, Math.min(0.5, Number(rawBright.toFixed(3))));
    const contrast = Math.max(0.5, Math.min(2.0, cg?.contrast ?? 1));
    const saturation = Math.max(0.0, Math.min(2.5, cg?.saturation ?? 1));
    let currentV = 'vbase';
    filterParts.push(`[${currentV}]eq=brightness=${brightness}:contrast=${contrast}:saturation=${saturation}[vgraded]`);
    currentV = 'vgraded';

    // Burn in subtitles if present
    const srtContent = textTrack ? timelineToSrt([textTrack]) : '';
    if (srtContent.trim().length > 0) {
      fs.writeFileSync(tempSrtPath, srtContent, 'utf-8');
      const escapedSrt = tempSrtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
      filterParts.push(
        `[${currentV}]subtitles='${escapedSrt}':force_style='FontName=Arial,FontSize=16,PrimaryColour=&H00F1F5F2,OutlineColour=&H80000000,BackColour=&H80090B0A,BorderStyle=3,Outline=1,MarginV=36'[vsub]`
      );
      currentV = 'vsub';
    }

    filterParts.push(`[${currentV}]format=yuv420p[vout]`);

    // Audio tracks mixing with fade-in/fade-out
    const audioStreamLabels: string[] = [];
    for (let i = 0; i < audioClips.length; i++) {
      const aClip = audioClips[i];
      const aPath = resolveSafeMediaPath(aClip.mediaUrl)!;
      args.push('-i', aPath);
      const aLabel = `ac${i}`;
      const dur = Math.max(1, aClip.durationSec);
      const delayMs = Math.max(0, Math.round(aClip.startSec * 1000));
      const vol = Math.max(0, Math.min(1.5, aClip.volume));
      const fadeIn = Math.max(0, Math.min(dur / 2, aClip.fadeInSec ?? 0));
      const fadeOut = Math.max(0, Math.min(dur / 2, aClip.fadeOutSec ?? 0));
      const fadeInExpr = fadeIn > 0 ? `,afade=t=in:st=0:d=${fadeIn}` : '';
      const fadeOutExpr = fadeOut > 0 ? `,afade=t=out:st=${Math.max(0, Number((dur - fadeOut).toFixed(2)))}:d=${fadeOut}` : '';
      filterParts.push(
        `[${inputIdx}:a]atrim=start=${Math.max(0, aClip.trimStartSec)}:duration=${dur},asetpts=PTS-STARTPTS,volume=${vol}${fadeInExpr}${fadeOutExpr},adelay=${delayMs}|${delayMs}[${aLabel}]`
      );
      audioStreamLabels.push(`[${aLabel}]`);
      inputIdx++;
    }

    if (audioStreamLabels.length === 0) {
      args.push('-f', 'lavfi', '-t', String(totalDuration), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
      filterParts.push(`[${inputIdx}:a]acopy[aout]`);
      inputIdx++;
    } else if (audioStreamLabels.length === 1) {
      filterParts.push(`${audioStreamLabels[0]}apad=whole_dur=${totalDuration}[aout]`);
    } else {
      filterParts.push(
        `${audioStreamLabels.join('')}amix=inputs=${audioStreamLabels.length}:duration=longest:dropout_transition=2,apad=whole_dur=${totalDuration}[aout]`
      );
    }

    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '[vout]',
      '-map',
      '[aout]',
      '-t',
      String(totalDuration),
      '-c:v',
      'libx264',
      '-preset',
      job.quality === 'draft' ? 'ultrafast' : 'veryfast',
      '-b:v',
      `${job.bitrateKbps}k`,
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-movflags',
      '+faststart',
      '-progress',
      'pipe:1',
      outputPath
    );

    await runFfmpegWithProgress(args, totalDuration, (pct) => {
      db.prepare('UPDATE render_jobs SET progress = ?, updated_at = ? WHERE id = ?').run(
        Math.min(99, Math.max(10, pct)),
        new Date().toISOString(),
        jobId
      );
    });

    const stat = fs.statSync(outputPath);
    const doneAt = new Date().toISOString();

    db.prepare(`
      UPDATE render_jobs
      SET status = 'completed', progress = 100, output_path = ?, output_url = ?, output_size_bytes = ?, updated_at = ?
      WHERE id = ?
    `).run(outputPath, outputUrl, stat.size, doneAt, jobId);

    db.prepare('UPDATE projects SET status = ?, updated_at = ? WHERE id = ?').run('exported', doneAt, project.id);

    addNotification(
      job.userId,
      'Video Export Completed',
      `"${project.title}" (${job.width}×${job.height} @ ${job.fps}fps MP4) finished rendering.`,
      'render'
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'FFmpeg render failed.';
    markJobFailed(jobId, message);
    addNotification(job.userId, 'Render Job Failed', `"${project.title}" failed: ${message}`, 'render');
  } finally {
    if (fs.existsSync(tempSrtPath)) {
      fs.unlinkSync(tempSrtPath);
    }
  }
}

function markJobFailed(jobId: string, errorMessage: string): void {
  db.prepare('UPDATE render_jobs SET status = ?, error_message = ?, updated_at = ? WHERE id = ?').run(
    'failed',
    errorMessage,
    new Date().toISOString(),
    jobId
  );
}

function runFfmpegWithProgress(
  args: string[],
  totalDurationSec: number,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { shell: false });
    let stderrTail = '';

    proc.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf-8');
      const match = text.match(/out_time_us=(\d+)/);
      if (match) {
        const us = Number(match[1]);
        const pct = Math.round((us / (totalDurationSec * 1_000_000)) * 100);
        onProgress(pct);
      }
    });

    proc.stderr.on('data', (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString('utf-8')).slice(-1500);
    });

    proc.on('error', (err) => {
      reject(new Error(`Failed to launch FFmpeg: ${err.message}`));
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg exited with code ${code}: ${stderrTail.split('\n').slice(-4).join(' ')}`));
      }
    });
  });
}
