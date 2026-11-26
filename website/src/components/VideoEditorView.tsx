import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Film,
  Layers,
  Lock,
  Merge,
  Mic,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Scissors,
  SkipBack,
  Sliders,
  Square,
  StepBack,
  StepForward,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { COLOR_GRADE_PRESETS, EXPORT_PRESETS } from '../../shared/presets';
import type {
  AspectRatio,
  ColorGradeSettings,
  KeyframeType,
  MediaAsset,
  Project,
  RenderJob,
  TimelineClip,
  TimelineState,
  TimelineTrack,
  TransitionType,
} from '../../shared/types';
import { formatTimecode } from '../../shared/wildlifeEngine';
import { api } from '../lib/api';
import { enqueueOfflineMutation } from '../lib/syncEngine';

interface VideoEditorViewProps {
  userId: string;
  project: Project | null;
  mediaAssets: MediaAsset[];
  renderJobs: RenderJob[];
  onProjectSaved: (updated: Project) => void;
  onQueuedOffline?: (pendingCount: number) => void;
  onMediaUploaded: (asset: MediaAsset) => void;
  onRenderStarted: (job: RenderJob) => void;
  onCreateBlankProject: () => void;
}

export const VideoEditorView: React.FC<VideoEditorViewProps> = ({
  userId,
  project,
  mediaAssets,
  renderJobs,
  onProjectSaved,
  onQueuedOffline,
  onMediaUploaded,
  onRenderStarted,
  onCreateBlankProject,
}) => {
  const [title, setTitle] = useState(project?.title ?? '');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(project?.aspectRatio ?? '9:16');
  const [fps, setFps] = useState<24 | 30 | 60>(project?.fps ?? 30);
  const [timeline, setTimeline] = useState<TimelineState>(
    project?.timeline ?? { tracks: [], totalDurationSec: 0 }
  );
  const [colorGrade, setColorGrade] = useState<ColorGradeSettings>(
    project?.colorGrade ?? COLOR_GRADE_PRESETS[0].settings
  );

  // Undo/Redo stacks
  const [history, setHistory] = useState<TimelineState[]>([]);
  const [future, setFuture] = useState<TimelineState[]>([]);

  // Playback & Transport
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(32);

  // Selection & Panels
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'media' | 'fx' | 'text' | 'color' | 'voice'>('media');
  const [saving, setSaving] = useState(false);
  const [lastSavedLabel, setLastSavedLabel] = useState('Saved');
  const [error, setError] = useState<string | null>(null);

  // Voiceover Recording
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Audio playback elements for A1/A2 tracks
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);

  // Export Modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState(EXPORT_PRESETS[0].id);
  const [exportFps, setExportFps] = useState<24 | 30 | 60>(30);
  const [exportBitrate, setExportBitrate] = useState(8000);
  const [exportQuality, setExportQuality] = useState<'draft' | 'standard' | 'high' | 'master'>('high');
  const [exporting, setExporting] = useState(false);

  // Sync when active project switches
  useEffect(() => {
    if (!project) return;
    setTitle(project.title);
    setAspectRatio(project.aspectRatio);
    setFps(project.fps);
    setTimeline(project.timeline);
    setColorGrade(project.colorGrade);
    setHistory([]);
    setFuture([]);
    setPlayheadSec(0);
    setIsPlaying(false);
    setSelectedClipId(project.timeline.tracks[0]?.clips[0]?.id ?? null);
  }, [project?.id]);

  // Compute total duration dynamically from clips
  const totalDuration = useMemo(() => {
    let maxEnd = 0;
    for (const track of timeline.tracks) {
      for (const clip of track.clips) {
        maxEnd = Math.max(maxEnd, clip.startSec + clip.durationSec);
      }
    }
    return Math.max(10, Number(maxEnd.toFixed(2)));
  }, [timeline]);

  // Autosave debounce
  useEffect(() => {
    if (!project) return;
    setLastSavedLabel('Unsaved changes');
    const timer = setTimeout(() => {
      void persistProject(false);
    }, 1800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline, colorGrade, title, aspectRatio, fps]);

  // Real-time playback timer
  useEffect(() => {
    if (!isPlaying) {
      audioElementsRef.current.forEach((el) => el.pause());
      videoPreviewRef.current?.pause();
      return;
    }
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = ((now - lastTs) / 1000) * playbackSpeed;
      lastTs = now;
      setPlayheadSec((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed, totalDuration]);

  // Sync audio tracks with playhead during playback
  useEffect(() => {
    const audioTracks = timeline.tracks.filter((t) => t.type === 'audio' || t.type === 'music');
    const activeIds = new Set<string>();

    for (const tr of audioTracks) {
      if (tr.muted) continue;
      for (const clip of tr.clips) {
        if (clip.muted || !clip.mediaUrl) continue;
        if (playheadSec >= clip.startSec && playheadSec <= clip.startSec + clip.durationSec) {
          activeIds.add(clip.id);
          let el = audioElementsRef.current.get(clip.id);
          if (!el) {
            el = new Audio(clip.mediaUrl);
            audioElementsRef.current.set(clip.id, el);
          }
          el.volume = Math.min(1, Math.max(0, clip.volume * tr.volume));
          el.playbackRate = playbackSpeed;
          const desiredTime = clip.trimStartSec + (playheadSec - clip.startSec);
          if (Math.abs(el.currentTime - desiredTime) > 0.35) {
            el.currentTime = desiredTime;
          }
          if (isPlaying && el.paused) {
            void el.play().catch(() => {});
          }
        }
      }
    }

    audioElementsRef.current.forEach((el, id) => {
      if (!activeIds.has(id) || !isPlaying) {
        el.pause();
      }
    });
  }, [playheadSec, isPlaying, timeline, playbackSpeed]);

  const commitTimeline = (nextTracks: TimelineTrack[]) => {
    setHistory((prev) => [...prev.slice(-24), timeline]);
    setFuture([]);
    let maxEnd = 0;
    for (const tr of nextTracks) {
      for (const c of tr.clips) maxEnd = Math.max(maxEnd, c.startSec + c.durationSec);
    }
    setTimeline({ tracks: nextTracks, totalDurationSec: Number(maxEnd.toFixed(2)) });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [timeline, ...f]);
    setTimeline(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, timeline]);
    setTimeline(next);
  };

  const persistProject = async (manualTrigger: boolean) => {
    if (!project) return;
    if (manualTrigger) setSaving(true);
    const payload = {
      title: title.trim() || project.title,
      aspectRatio,
      fps,
      durationSec: totalDuration,
      timeline,
      colorGrade,
    };
    try {
      const res = await api.updateProject(project.id, payload);
      onProjectSaved(res.project);
      setLastSavedLabel(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    } catch (err) {
      const q = enqueueOfflineMutation(userId, {
        entity: 'project',
        action: 'upsert',
        id: project.id,
        payload,
      });
      onQueuedOffline?.(q.length);
      setLastSavedLabel(`Queued offline (${q.length} pending)`);
      if (manualTrigger && typeof navigator !== 'undefined' && navigator.onLine) {
        setError(err instanceof Error ? err.message : 'Save failed; queued for sync.');
      }
    } finally {
      if (manualTrigger) setSaving(false);
    }
  };

  const handleDownloadDesktopPackage = async () => {
    if (!project) return;
    setError(null);
    try {
      await persistProject(false);
      const blob = await api.downloadProjectPackageBlob(project.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${(title || project.title).replace(/[^a-z0-9_-]+/gi, '_')}.animalbyte.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export Windows Desktop bundle.');
    }
  };

  const selectedClip = useMemo(() => {
    for (const tr of timeline.tracks) {
      const found = tr.clips.find((c) => c.id === selectedClipId);
      if (found) return found;
    }
    return null;
  }, [timeline, selectedClipId]);

  const updateClip = (clipId: string, patch: Partial<TimelineClip>) => {
    const nextTracks = timeline.tracks.map((tr) => ({
      ...tr,
      clips: tr.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
    }));
    commitTimeline(nextTracks);
  };

  const addMediaToTrack = (asset: MediaAsset, targetTrackId?: string, dropSec?: number) => {
    const defaultType = asset.type === 'audio' ? 'audio' : 'video';
    const track =
      timeline.tracks.find((t) => t.id === targetTrackId) ??
      timeline.tracks.find((t) => t.type === defaultType) ??
      timeline.tracks[0];
    if (!track || track.locked) return;

    const endOfTrack = track.clips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    const startSec = dropSec !== undefined ? Math.max(0, Number(dropSec.toFixed(2))) : Number(endOfTrack.toFixed(2));
    const newClip: TimelineClip = {
      id: `clip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      trackId: track.id,
      trackType: track.type,
      mediaAssetId: asset.id,
      mediaUrl: asset.url,
      label: asset.name,
      startSec,
      durationSec: Math.max(2, Math.min(20, asset.durationSec || 6)),
      trimStartSec: 0,
      volume: 1,
      speed: 1,
      opacity: 1,
      transition: 'crossfade',
      transitionDurationSec: 0.5,
      keyframe: asset.type === 'image' ? 'ken_burns_in' : 'none',
      cropMode: 'cover',
    };

    const nextTracks = timeline.tracks.map((tr) =>
      tr.id === track.id ? { ...tr, clips: [...tr.clips, newClip] } : tr
    );
    commitTimeline(nextTracks);
    setSelectedClipId(newClip.id);
  };

  const addTextClip = () => {
    const textTrack = timeline.tracks.find((t) => t.type === 'text');
    if (!textTrack || textTrack.locked) return;
    const newClip: TimelineClip = {
      id: `txt-${Date.now().toString(36)}`,
      trackId: textTrack.id,
      trackType: 'text',
      label: 'Title Caption',
      startSec: Number(playheadSec.toFixed(2)),
      durationSec: 4,
      trimStartSec: 0,
      volume: 1,
      speed: 1,
      opacity: 1,
      transition: 'cut',
      transitionDurationSec: 0,
      keyframe: 'none',
      cropMode: 'cover',
      textContent: 'WILDLIFE DOCUMENTARY CAPTION',
      textPosition: 'bottom',
      textSize: 34,
      textColor: '#F1F5F2',
    };
    const nextTracks = timeline.tracks.map((tr) =>
      tr.id === textTrack.id ? { ...tr, clips: [...tr.clips, newClip] } : tr
    );
    commitTimeline(nextTracks);
    setSelectedClipId(newClip.id);
  };

  const splitSelectedAtPlayhead = () => {
    if (!selectedClip) return;
    const splitPoint = playheadSec;
    if (splitPoint <= selectedClip.startSec + 0.25 || splitPoint >= selectedClip.startSec + selectedClip.durationSec - 0.25) {
      setError('Move the playhead inside the selected clip to split it.');
      return;
    }
    setError(null);
    const leftDur = Number((splitPoint - selectedClip.startSec).toFixed(2));
    const rightDur = Number((selectedClip.durationSec - leftDur).toFixed(2));
    const rightClip: TimelineClip = {
      ...selectedClip,
      id: `${selectedClip.id}-b-${Date.now().toString(36).slice(-4)}`,
      startSec: Number(splitPoint.toFixed(2)),
      durationSec: rightDur,
      trimStartSec: Number((selectedClip.trimStartSec + leftDur).toFixed(2)),
    };

    const nextTracks = timeline.tracks.map((tr) => {
      if (tr.id !== selectedClip.trackId) return tr;
      return {
        ...tr,
        clips: tr.clips.flatMap((c) => (c.id === selectedClip.id ? [{ ...c, durationSec: leftDur }, rightClip] : [c])),
      };
    });
    commitTimeline(nextTracks);
    setSelectedClipId(rightClip.id);
  };

  const duplicateSelectedClip = () => {
    if (!selectedClip) return;
    const copy: TimelineClip = {
      ...selectedClip,
      id: `dup-${Date.now().toString(36)}`,
      label: `${selectedClip.label} (Copy)`,
      startSec: Number((selectedClip.startSec + selectedClip.durationSec).toFixed(2)),
    };
    const nextTracks = timeline.tracks.map((tr) =>
      tr.id === selectedClip.trackId ? { ...tr, clips: [...tr.clips, copy] } : tr
    );
    commitTimeline(nextTracks);
    setSelectedClipId(copy.id);
  };

  const mergeWithNextClip = () => {
    if (!selectedClip) return;
    const track = timeline.tracks.find((t) => t.id === selectedClip.trackId);
    if (!track) return;
    const sorted = [...track.clips].sort((a, b) => a.startSec - b.startSec);
    const idx = sorted.findIndex((c) => c.id === selectedClip.id);
    if (idx === -1 || idx >= sorted.length - 1) {
      setError('Select a clip followed by another clip on the same track to merge.');
      return;
    }
    setError(null);
    const nextClip = sorted[idx + 1];
    const mergedDur = Number(
      (Math.max(selectedClip.startSec + selectedClip.durationSec, nextClip.startSec + nextClip.durationSec) -
        selectedClip.startSec).toFixed(2)
    );
    const nextTracks = timeline.tracks.map((tr) => {
      if (tr.id !== track.id) return tr;
      return {
        ...tr,
        clips: tr.clips
          .filter((c) => c.id !== nextClip.id)
          .map((c) => (c.id === selectedClip.id ? { ...c, durationSec: mergedDur, label: `${c.label} + Merged` } : c)),
      };
    });
    commitTimeline(nextTracks);
  };

  const deleteSelectedClip = () => {
    if (!selectedClip) return;
    const nextTracks = timeline.tracks.map((tr) => ({
      ...tr,
      clips: tr.clips.filter((c) => c.id !== selectedClip.id),
    }));
    commitTimeline(nextTracks);
    setSelectedClipId(null);
  };

  const toggleTrackFlag = (trackId: string, field: 'muted' | 'locked') => {
    const nextTracks = timeline.tracks.map((tr) => (tr.id === trackId ? { ...tr, [field]: !tr[field] } : tr));
    commitTimeline(nextTracks);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const res = await api.uploadMedia(file, file.name, 'upload', project?.id);
      onMediaUploaded(res.asset);
      addMediaToTrack(res.asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Media import failed.');
    }
  };

  const toggleVoiceoverRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const name = `Voiceover_${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.webm`;
        try {
          const res = await api.uploadMedia(blob, name, 'recorded', project?.id);
          onMediaUploaded(res.asset);
          const a1 = timeline.tracks.find((t) => t.type === 'audio');
          addMediaToTrack(res.asset, a1?.id, playheadSec);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to save recorded voiceover.');
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch {
      setError('Microphone permission is required to record voiceover.');
    }
  };

  const handleStartExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    setExporting(true);
    setError(null);
    try {
      await persistProject(false);
      const preset = EXPORT_PRESETS.find((p) => p.id === selectedPresetId) ?? EXPORT_PRESETS[0];
      const res = await api.startRender({
        projectId: project.id,
        presetId: preset.id,
        width: preset.width,
        height: preset.height,
        fps: exportFps,
        bitrateKbps: exportBitrate,
        quality: exportQuality,
      });
      onRenderStarted(res.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start render.');
    } finally {
      setExporting(false);
    }
  };

  // Determine active visual & subtitle clips at current playhead
  const activeVideoClip = useMemo(() => {
    const v1 = timeline.tracks.find((t) => t.type === 'video' && !t.muted);
    return v1?.clips.find((c) => playheadSec >= c.startSec && playheadSec <= c.startSec + c.durationSec) ?? null;
  }, [timeline, playheadSec]);

  const activeOverlayClip = useMemo(() => {
    const v2 = timeline.tracks.find((t) => t.type === 'overlay' && !t.muted);
    return v2?.clips.find((c) => playheadSec >= c.startSec && playheadSec <= c.startSec + c.durationSec) ?? null;
  }, [timeline, playheadSec]);

  const activeTextClips = useMemo(() => {
    const t1 = timeline.tracks.find((t) => t.type === 'text' && !t.muted);
    return (t1?.clips ?? []).filter((c) => playheadSec >= c.startSec && playheadSec <= c.startSec + c.durationSec);
  }, [timeline, playheadSec]);

  const cssFilter = useMemo(() => {
    const brightness = 1 + colorGrade.brightness + (colorGrade.exposure ?? 0) * 0.65;
    const contrast = colorGrade.contrast;
    const saturate = colorGrade.saturation;
    const sepia = colorGrade.warmth > 0 ? colorGrade.warmth * 0.25 : 0;
    const hue = colorGrade.warmth < 0 ? colorGrade.warmth * 18 : 0;
    return `brightness(${brightness}) contrast(${contrast}) saturate(${saturate}) sepia(${sepia}) hue-rotate(${hue}deg)`;
  }, [colorGrade]);

  if (!project) {
    return (
      <div className="bg-[#111513] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
        <Film className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="font-display text-xl font-semibold text-white">No Project Open in Editor</h2>
        <p className="text-sm text-[#95A39B] max-w-md mx-auto">
          Select an existing project from the Dashboard or create a blank multi-track Manual project right now.
        </p>
        <button
          type="button"
          onClick={onCreateBlankProject}
          className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white"
        >
          Create New Manual Project
        </button>
      </div>
    );
  }

  const projectRenders = renderJobs.filter((j) => j.projectId === project.id);

  return (
    <div className="space-y-4">
      {/* Top Project Control Strip */}
      <div className="bg-[#111513] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <input
            type="text"
            aria-label="Project title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-[#161B18] border border-white/[0.08] rounded-lg px-3 py-1.5 text-sm font-medium text-white min-w-[200px] max-w-sm focus:outline-none focus:border-emerald-500"
          />
          <span className="text-xs text-[#7E8C84] whitespace-nowrap hidden sm:inline">{lastSavedLabel}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-0.5 rounded-lg bg-[#161B18] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setAspectRatio('9:16')}
              className={`px-2.5 py-1 text-xs rounded-md ${
                aspectRatio === '9:16' ? 'bg-[#222B27] text-white font-medium' : 'text-[#95A39B]'
              }`}
            >
              9:16
            </button>
            <button
              type="button"
              onClick={() => setAspectRatio('16:9')}
              className={`px-2.5 py-1 text-xs rounded-md ${
                aspectRatio === '16:9' ? 'bg-[#222B27] text-white font-medium' : 'text-[#95A39B]'
              }`}
            >
              16:9
            </button>
            <button
              type="button"
              onClick={() => setAspectRatio('1:1')}
              className={`px-2.5 py-1 text-xs rounded-md ${
                aspectRatio === '1:1' ? 'bg-[#222B27] text-white font-medium' : 'text-[#95A39B]'
              }`}
            >
              1:1
            </button>
          </div>

          <select
            aria-label="Project FPS"
            value={fps}
            onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
            className="px-2.5 py-1.5 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs font-mono text-white"
          >
            <option value={24}>24 FPS</option>
            <option value={30}>30 FPS</option>
            <option value={60}>60 FPS</option>
          </select>

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo"
            className="p-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-[#C8D3CD] hover:text-white disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo"
            className="p-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-[#C8D3CD] hover:text-white disabled:opacity-40"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleDownloadDesktopPackage}
            title="Download portable .animalbyte.json bundle for Windows Desktop"
            className="px-3 py-1.5 rounded-lg bg-[#161B18] hover:bg-[#1E2521] border border-white/[0.08] text-xs font-medium text-[#C8D3CD] hover:text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden xl:inline">.animalbyte.json</span>
          </button>

          <button
            type="button"
            onClick={() => persistProject(true)}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-[#1A211E] hover:bg-[#232C28] border border-white/[0.08] text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export MP4</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Pane Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Media, FX, Text, Color, Voiceover */}
        <div className="lg:col-span-4 xl:col-span-3 bg-[#111513] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden max-h-[480px]">
          <div className="grid grid-cols-5 border-b border-white/[0.08] bg-[#0D100F]">
            {(
              [
                { id: 'media', label: 'Media', icon: Film },
                { id: 'fx', label: 'FX', icon: Layers },
                { id: 'text', label: 'Text', icon: Type },
                { id: 'color', label: 'Color', icon: Sliders },
                { id: 'voice', label: 'Voice', icon: Mic },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeftTab(tab.id)}
                  className={`py-2.5 flex flex-col items-center gap-1 text-[10px] font-medium transition-colors ${
                    leftTab === tab.id ? 'bg-[#161B18] text-emerald-400' : 'text-[#89978F] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
            {leftTab === 'media' && (
              <>
                <label className="w-full py-2 px-3 rounded-lg bg-[#1A211E] hover:bg-[#232C28] border border-dashed border-emerald-500/40 text-xs font-medium text-emerald-300 flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Video / Image / Audio</span>
                  <input type="file" accept="video/*,image/*,audio/*" onChange={handleFileImport} className="hidden" />
                </label>

                <div className="space-y-2">
                  {mediaAssets.map((asset) => (
                    <div
                      key={asset.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('application/x-media-id', asset.id)}
                      className="p-2 rounded-lg bg-[#161B18] border border-white/[0.06] flex items-center justify-between gap-2.5 hover:border-emerald-500/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-8 rounded bg-[#0D100F] overflow-hidden shrink-0 flex items-center justify-center">
                          {asset.type === 'image' ? (
                            <img src={asset.url} alt={asset.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : asset.type === 'video' ? (
                            <video src={asset.url} className="w-full h-full object-cover" muted />
                          ) : (
                            <Volume2 className="w-4 h-4 text-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-white truncate">{asset.name}</p>
                          <p className="text-[10px] font-mono text-[#7E8C84] uppercase">
                            {asset.type} · {asset.durationSec}s
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addMediaToTrack(asset)}
                        title="Add to Timeline"
                        className="p-1.5 rounded bg-[#222B27] hover:bg-emerald-600 text-white shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {leftTab === 'fx' && (
              <div className="space-y-4">
                <p className="text-xs text-[#95A39B]">
                  {selectedClip
                    ? `Editing FX for "${selectedClip.label}"`
                    : 'Select a clip on the timeline to apply transitions and keyframes.'}
                </p>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#C8D3CD]">Transitions</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['cut', 'crossfade', 'dip_to_black', 'slide_left', 'zoom_in'] as TransitionType[]).map((tr) => (
                      <button
                        key={tr}
                        type="button"
                        disabled={!selectedClip}
                        onClick={() => selectedClip && updateClip(selectedClip.id, { transition: tr })}
                        className={`px-2.5 py-1.5 rounded text-xs capitalize border text-left ${
                          selectedClip?.transition === tr
                            ? 'bg-emerald-600/20 border-emerald-500 text-white'
                            : 'bg-[#161B18] border-white/[0.06] text-[#95A39B]'
                        }`}
                      >
                        {tr.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#C8D3CD]">Keyframe Motion</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['none', 'ken_burns_in', 'ken_burns_out', 'pan_left', 'pan_right', 'pulse'] as KeyframeType[]).map(
                      (kf) => (
                        <button
                          key={kf}
                          type="button"
                          disabled={!selectedClip}
                          onClick={() => selectedClip && updateClip(selectedClip.id, { keyframe: kf })}
                          className={`px-2.5 py-1.5 rounded text-xs capitalize border text-left ${
                            selectedClip?.keyframe === kf
                              ? 'bg-emerald-600/20 border-emerald-500 text-white'
                              : 'bg-[#161B18] border-white/[0.06] text-[#95A39B]'
                          }`}
                        >
                          {kf.replace(/_/g, ' ')}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'text' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={addTextClip}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Subtitle / Title at Playhead</span>
                </button>
                <div className="space-y-2">
                  {(timeline.tracks.find((t) => t.type === 'text')?.clips ?? []).map((tc) => (
                    <div
                      key={tc.id}
                      onClick={() => setSelectedClipId(tc.id)}
                      className={`p-2.5 rounded-lg border cursor-pointer space-y-1.5 ${
                        selectedClipId === tc.id
                          ? 'bg-emerald-600/15 border-emerald-500'
                          : 'bg-[#161B18] border-white/[0.06]'
                      }`}
                    >
                      <div className="flex justify-between text-[10px] font-mono text-emerald-400">
                        <span>
                          {tc.startSec.toFixed(1)}s – {(tc.startSec + tc.durationSec).toFixed(1)}s
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={tc.textContent ?? ''}
                        onChange={(e) => updateClip(tc.id, { textContent: e.target.value })}
                        className="w-full bg-[#0D100F] border border-white/[0.08] rounded p-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'color' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#C8D3CD]">Documentary Color Presets</p>
                  <div className="space-y-1.5">
                    {COLOR_GRADE_PRESETS.map((preset) => (
                      <button
                        key={preset.settings.presetId}
                        type="button"
                        onClick={() => setColorGrade(preset.settings)}
                        className={`w-full px-3 py-2 rounded-lg text-xs text-left border transition-colors ${
                          colorGrade.presetId === preset.settings.presetId
                            ? 'bg-emerald-600/20 border-emerald-500 text-white'
                            : 'bg-[#161B18] border-white/[0.06] text-[#A5B1AA]'
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#95A39B]">Brightness</span>
                      <span className="font-mono text-white tabular-nums">{colorGrade.brightness.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={-0.4}
                      max={0.4}
                      step={0.02}
                      value={colorGrade.brightness}
                      onChange={(e) => setColorGrade({ ...colorGrade, brightness: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#95A39B]">Contrast</span>
                      <span className="font-mono text-white tabular-nums">{colorGrade.contrast.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.8}
                      step={0.05}
                      value={colorGrade.contrast}
                      onChange={(e) => setColorGrade({ ...colorGrade, contrast: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#95A39B]">Exposure</span>
                      <span className="font-mono text-white tabular-nums">{(colorGrade.exposure ?? 0).toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={-0.5}
                      max={0.5}
                      step={0.02}
                      value={colorGrade.exposure ?? 0}
                      onChange={(e) => setColorGrade({ ...colorGrade, exposure: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#95A39B]">Saturation</span>
                      <span className="font-mono text-white tabular-nums">{colorGrade.saturation.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={colorGrade.saturation}
                      onChange={(e) => setColorGrade({ ...colorGrade, saturation: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'voice' && (
              <div className="space-y-4">
                <p className="text-xs text-[#95A39B] leading-relaxed">
                  Record wildlife narration directly from your microphone. Recordings are saved to local storage and
                  placed on Track A1 at the playhead.
                </p>
                <button
                  type="button"
                  onClick={toggleVoiceoverRecording}
                  className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors ${
                    recording ? 'bg-red-600 hover:bg-red-500' : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{recording ? 'Stop & Save Voiceover' : 'Record Voiceover'}</span>
                </button>
                {project.aiContent?.voiceoverScript && (
                  <div className="p-3 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-1.5">
                    <p className="text-[11px] font-medium text-emerald-400">Teleprompter Script</p>
                    <p className="text-xs text-[#DCE4DF] leading-relaxed">{project.aiContent.voiceoverScript}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center: Preview Monitor */}
        <div className="lg:col-span-5 xl:col-span-6 bg-[#0D100F] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between gap-4">
          <div className="flex-1 flex items-center justify-center min-h-[300px] bg-[#060807] rounded-lg overflow-hidden relative p-3">
            <div
              className={`relative overflow-hidden bg-black shadow-2xl border border-white/[0.08] ${
                aspectRatio === '9:16'
                  ? 'h-[340px] aspect-[9/16]'
                  : aspectRatio === '1:1'
                    ? 'h-[320px] aspect-square'
                    : 'w-full max-w-[540px] aspect-video'
              }`}
            >
              {activeVideoClip?.mediaUrl ? (
                activeVideoClip.mediaUrl.match(/\.(mp4|mov|webm|mkv)$/i) ? (
                  <video
                    ref={videoPreviewRef}
                    src={activeVideoClip.mediaUrl}
                    style={{ filter: cssFilter }}
                    className={`w-full h-full ${activeVideoClip.cropMode === 'contain' ? 'object-contain' : 'object-cover'}`}
                    muted
                  />
                ) : (
                  <img
                    src={activeVideoClip.mediaUrl}
                    alt={activeVideoClip.label}
                    referrerPolicy="no-referrer"
                    style={{
                      filter: cssFilter,
                      transform:
                        activeVideoClip.keyframe === 'ken_burns_in'
                          ? `scale(${1 + ((playheadSec - activeVideoClip.startSec) / Math.max(1, activeVideoClip.durationSec)) * 0.14})`
                          : activeVideoClip.keyframe === 'ken_burns_out'
                            ? `scale(${1.14 - ((playheadSec - activeVideoClip.startSec) / Math.max(1, activeVideoClip.durationSec)) * 0.14})`
                            : undefined,
                    }}
                    className={`w-full h-full transition-transform duration-100 ${
                      activeVideoClip.cropMode === 'contain' ? 'object-contain' : 'object-cover'
                    }`}
                  />
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-[#6E7C74]">
                  No video clip at {formatTimecode(playheadSec, fps)}
                </div>
              )}

              {/* Picture-in-Picture / B-Roll V2 */}
              {activeOverlayClip?.mediaUrl && (
                <div className="absolute top-3 right-3 w-1/3 aspect-video rounded border border-white/20 overflow-hidden shadow-lg">
                  <img
                    src={activeOverlayClip.mediaUrl}
                    alt={activeOverlayClip.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Vignette Scrim */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(circle, transparent 52%, rgba(0,0,0,${colorGrade.vignette}) 100%)`,
                }}
              />

              {/* Subtitles Overlay */}
              {activeTextClips.map((tc) => (
                <div
                  key={tc.id}
                  className={`absolute inset-x-3 flex justify-center pointer-events-none ${
                    tc.textPosition === 'top'
                      ? 'top-4'
                      : tc.textPosition === 'center'
                        ? 'top-1/2 -translate-y-1/2'
                        : 'bottom-4'
                  }`}
                >
                  <p
                    className="px-3 py-1.5 rounded bg-black/75 text-center font-medium leading-snug max-w-[92%]"
                    style={{
                      color: tc.textColor || '#F1F5F2',
                      fontSize: aspectRatio === '9:16' ? '12px' : '14px',
                    }}
                  >
                    {tc.textContent}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Transport Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="font-mono text-xs text-emerald-400 tabular-nums">
              {formatTimecode(playheadSec, fps)} <span className="text-[#6E7C74]">/ {formatTimecode(totalDuration, fps)}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlayheadSec(0)}
                title="Jump to Start"
                className="p-2 rounded-lg bg-[#161B18] hover:bg-[#222B27] text-white"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((p) => Math.max(0, Number((p - 1 / fps).toFixed(3))))}
                title="Previous Frame"
                className="p-2 rounded-lg bg-[#161B18] hover:bg-[#222B27] text-white"
              >
                <StepBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 text-xs font-semibold"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((p) => Math.min(totalDuration, Number((p + 1 / fps).toFixed(3))))}
                title="Next Frame"
                className="p-2 rounded-lg bg-[#161B18] hover:bg-[#222B27] text-white"
              >
                <StepForward className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#7E8C84]">Speed</span>
              <select
                aria-label="Playback Speed"
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                className="px-2 py-1 rounded bg-[#161B18] border border-white/[0.08] text-xs font-mono text-white"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1.0x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>
            </div>
          </div>
        </div>

        {/* Right: Clip Inspector */}
        <div className="lg:col-span-3 bg-[#111513] border border-white/[0.08] rounded-xl p-4 space-y-4 max-h-[480px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <h3 className="font-display text-sm font-semibold text-white">Clip Inspector</h3>
            {selectedClip && (
              <span className="text-[11px] font-mono text-emerald-400 uppercase">{selectedClip.trackType}</span>
            )}
          </div>

          {!selectedClip ? (
            <p className="text-xs text-[#7E8C84] py-8 text-center">
              Click any clip on the multi-track timeline below to trim, adjust speed, volume, crop, or split.
            </p>
          ) : (
            <div className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="text-[#95A39B]">Label</label>
                <input
                  type="text"
                  value={selectedClip.label}
                  onChange={(e) => updateClip(selectedClip.id, { label: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[#95A39B]">Start (s)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={selectedClip.startSec}
                    onChange={(e) => updateClip(selectedClip.id, { startSec: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#95A39B]">Duration (s)</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={selectedClip.durationSec}
                    onChange={(e) =>
                      updateClip(selectedClip.id, { durationSec: Math.max(0.5, Number(e.target.value)) })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[#95A39B]">Trim In (s)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.2}
                    value={selectedClip.trimStartSec}
                    onChange={(e) =>
                      updateClip(selectedClip.id, { trimStartSec: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#95A39B]">Speed ({selectedClip.speed}x)</label>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.25}
                    value={selectedClip.speed}
                    onChange={(e) => updateClip(selectedClip.id, { speed: Number(e.target.value) })}
                    className="w-full accent-emerald-500 mt-2"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <label className="text-[#95A39B]">Volume</label>
                  <span className="font-mono text-white">{Math.round(selectedClip.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={selectedClip.volume}
                  onChange={(e) => updateClip(selectedClip.id, { volume: Number(e.target.value) })}
                  className="w-full accent-emerald-500"
                />
              </div>

              {(selectedClip.trackType === 'audio' || selectedClip.trackType === 'music') && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[#95A39B]">Fade In (s)</label>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      step={0.25}
                      value={selectedClip.fadeInSec ?? 0}
                      onChange={(e) =>
                        updateClip(selectedClip.id, { fadeInSec: Math.max(0, Math.min(5, Number(e.target.value))) })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] font-mono text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#95A39B]">Fade Out (s)</label>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      step={0.25}
                      value={selectedClip.fadeOutSec ?? 0}
                      onChange={(e) =>
                        updateClip(selectedClip.id, { fadeOutSec: Math.max(0, Math.min(5, Number(e.target.value))) })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] font-mono text-white"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[#95A39B]">Framing / Crop Mode</label>
                <select
                  value={selectedClip.cropMode}
                  onChange={(e) => updateClip(selectedClip.id, { cropMode: e.target.value as TimelineClip['cropMode'] })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] text-white"
                >
                  <option value="cover">Fill Frame (Cover Crop)</option>
                  <option value="contain">Fit Whole Frame (Letterbox)</option>
                  <option value="zoom_center">Center Telephoto Crop</option>
                </select>
              </div>

              {selectedClip.trackType === 'text' && (
                <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                  <label className="text-[#95A39B]">Subtitle Text</label>
                  <textarea
                    rows={2}
                    value={selectedClip.textContent ?? ''}
                    onChange={(e) => updateClip(selectedClip.id, { textContent: e.target.value })}
                    className="w-full p-2 rounded bg-[#161B18] border border-white/[0.08] text-white"
                  />
                  <select
                    value={selectedClip.textPosition ?? 'bottom'}
                    onChange={(e) =>
                      updateClip(selectedClip.id, { textPosition: e.target.value as 'top' | 'center' | 'bottom' })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#161B18] border border-white/[0.08] text-white"
                  >
                    <option value="bottom">Bottom Third</option>
                    <option value="center">Center Hook</option>
                    <option value="top">Top Header</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={splitSelectedAtPlayhead}
                  className="py-1.5 px-2 rounded bg-[#1A211E] hover:bg-[#232C28] text-white flex items-center justify-center gap-1"
                >
                  <Scissors className="w-3.5 h-3.5 text-emerald-400" /> Split
                </button>
                <button
                  type="button"
                  onClick={duplicateSelectedClip}
                  className="py-1.5 px-2 rounded bg-[#1A211E] hover:bg-[#232C28] text-white flex items-center justify-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-400" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={mergeWithNextClip}
                  className="py-1.5 px-2 rounded bg-[#1A211E] hover:bg-[#232C28] text-white flex items-center justify-center gap-1"
                >
                  <Merge className="w-3.5 h-3.5 text-emerald-400" /> Merge Next
                </button>
                <button
                  type="button"
                  onClick={deleteSelectedClip}
                  className="py-1.5 px-2 rounded bg-red-500/15 hover:bg-red-500/30 text-red-300 flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Multi-Track Timeline */}
      <div className="bg-[#111513] border border-white/[0.08] rounded-xl overflow-hidden">
        {/* Timeline Toolbar */}
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#0D100F]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={splitSelectedAtPlayhead}
              disabled={!selectedClip}
              className="px-2.5 py-1 rounded bg-[#161B18] hover:bg-[#222B27] disabled:opacity-40 text-xs text-white flex items-center gap-1.5"
            >
              <Scissors className="w-3.5 h-3.5 text-emerald-400" />
              <span>Split at Playhead</span>
            </button>
            <button
              type="button"
              onClick={addTextClip}
              className="px-2.5 py-1 rounded bg-[#161B18] hover:bg-[#222B27] text-xs text-white flex items-center gap-1.5"
            >
              <Type className="w-3.5 h-3.5 text-emerald-400" />
              <span>Add Subtitle</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <ZoomOut className="w-3.5 h-3.5 text-[#7E8C84]" />
            <input
              type="range"
              aria-label="Timeline Zoom"
              min={16}
              max={72}
              value={zoomPxPerSec}
              onChange={(e) => setZoomPxPerSec(Number(e.target.value))}
              className="w-28 accent-emerald-500"
            />
            <ZoomIn className="w-3.5 h-3.5 text-[#7E8C84]" />
          </div>
        </div>

        {/* Scrollable Track Area */}
        <div className="overflow-x-auto">
          <div style={{ minWidth: `${Math.max(820, totalDuration * zoomPxPerSec + 220)}px` }}>
            {/* Time Ruler */}
            <div className="flex border-b border-white/[0.06] bg-[#0B0E0D]">
              <div className="w-44 shrink-0 px-3 py-1.5 text-[11px] font-mono text-[#7E8C84] border-r border-white/[0.06]">
                TRACKS
              </div>
              <div
                className="relative flex-1 h-7 cursor-pointer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, e.clientX - rect.left);
                  setPlayheadSec(Math.min(totalDuration, Number((x / zoomPxPerSec).toFixed(2))));
                }}
              >
                {Array.from({ length: Math.ceil(totalDuration) + 1 }).map((_, sec) =>
                  sec % 2 === 0 ? (
                    <div
                      key={sec}
                      className="absolute top-0 bottom-0 border-l border-white/[0.08] pl-1 text-[10px] font-mono text-[#7E8C84]"
                      style={{ left: `${sec * zoomPxPerSec}px` }}
                    >
                      {sec}s
                    </div>
                  ) : null
                )}
                {/* Playhead marker */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-emerald-400 z-20 pointer-events-none"
                  style={{ left: `${playheadSec * zoomPxPerSec}px` }}
                />
              </div>
            </div>

            {/* Tracks */}
            <div className="divide-y divide-white/[0.06]">
              {timeline.tracks.map((track) => (
                <div key={track.id} className="flex min-h-[54px]">
                  {/* Track Header */}
                  <div className="w-44 shrink-0 px-3 py-2 bg-[#0D100F] border-r border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#C8D3CD] truncate">{track.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleTrackFlag(track.id, 'muted')}
                        title={track.muted ? 'Unmute Track' : 'Mute Track'}
                        className={`p-1 rounded ${track.muted ? 'text-red-400 bg-red-500/10' : 'text-[#7E8C84] hover:text-white'}`}
                      >
                        {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTrackFlag(track.id, 'locked')}
                        title={track.locked ? 'Unlock Track' : 'Lock Track'}
                        className={`p-1 rounded ${track.locked ? 'text-amber-400 bg-amber-500/10' : 'text-[#7E8C84] hover:text-white'}`}
                      >
                        {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>

                  {/* Track Lane */}
                  <div
                    className="relative flex-1 bg-[#111513]"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const mediaId = e.dataTransfer.getData('application/x-media-id');
                      const asset = mediaAssets.find((m) => m.id === mediaId);
                      if (!asset) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const dropSec = Math.max(0, (e.clientX - rect.left) / zoomPxPerSec);
                      addMediaToTrack(asset, track.id, dropSec);
                    }}
                  >
                    {/* Playhead vertical line */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-emerald-400/70 z-10 pointer-events-none"
                      style={{ left: `${playheadSec * zoomPxPerSec}px` }}
                    />

                    {track.clips.map((clip) => {
                      const isSelected = clip.id === selectedClipId;
                      const colorClass =
                        track.type === 'video'
                          ? 'bg-emerald-950/80 border-emerald-500/50'
                          : track.type === 'overlay'
                            ? 'bg-teal-950/80 border-teal-500/50'
                            : track.type === 'audio' || track.type === 'music'
                              ? 'bg-slate-800/90 border-sky-500/40'
                              : 'bg-amber-950/60 border-amber-500/40';

                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={() => setSelectedClipId(clip.id)}
                          style={{
                            left: `${clip.startSec * zoomPxPerSec}px`,
                            width: `${Math.max(40, clip.durationSec * zoomPxPerSec)}px`,
                          }}
                          className={`absolute top-1.5 bottom-1.5 rounded-md border px-2 text-left overflow-hidden flex flex-col justify-center transition-all ${colorClass} ${
                            isSelected ? 'ring-2 ring-emerald-400' : 'hover:brightness-110'
                          }`}
                        >
                          <span className="text-[11px] font-medium text-white truncate block">{clip.label}</span>
                          {(track.type === 'audio' || track.type === 'music') && (
                            <div className="flex items-end gap-0.5 h-2.5 mt-0.5 opacity-60">
                              {Array.from({ length: 16 }).map((_, i) => (
                                <span
                                  key={i}
                                  className="w-1 bg-sky-400 rounded-t"
                                  style={{ height: `${30 + ((i * 37) % 70)}%` }}
                                />
                              ))}
                            </div>
                          )}
                          {track.type === 'text' && (
                            <span className="text-[10px] text-amber-200/80 truncate block">{clip.textContent}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Export & Render Queue Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#111513] border border-white/[0.1] rounded-xl w-full max-w-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">FFmpeg Video Export</h2>
                <p className="text-xs text-[#95A39B]">
                  Renders genuine H.264 MP4 with timeline cuts, color grading, audio mixing, and burned subtitles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="text-xs text-[#95A39B] hover:text-white"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleStartExport} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EXPORT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(preset.id);
                      setExportFps(preset.fps);
                      setExportBitrate(preset.bitrateKbps);
                      setExportQuality(preset.quality);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      selectedPresetId === preset.id
                        ? 'bg-emerald-600/20 border-emerald-500 text-white'
                        : 'bg-[#161B18] border-white/[0.06] text-[#A5B1AA]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-white">{preset.name}</p>
                    <p className="text-[11px] font-mono text-[#7E8C84] tabular-nums">
                      {preset.width}×{preset.height} · {preset.fps}fps · {preset.bitrateKbps}kbps
                    </p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[#95A39B]">FPS</label>
                  <select
                    value={exportFps}
                    onChange={(e) => setExportFps(Number(e.target.value) as 24 | 30 | 60)}
                    className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] font-mono text-white"
                  >
                    <option value={24}>24 FPS</option>
                    <option value={30}>30 FPS</option>
                    <option value={60}>60 FPS</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[#95A39B]">Bitrate (kbps)</label>
                  <input
                    type="number"
                    min={1500}
                    max={25000}
                    step={500}
                    value={exportBitrate}
                    onChange={(e) => setExportBitrate(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#95A39B]">Quality</label>
                  <select
                    value={exportQuality}
                    onChange={(e) =>
                      setExportQuality(e.target.value as 'draft' | 'standard' | 'high' | 'master')
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-white"
                  >
                    <option value="draft">Draft (Fast)</option>
                    <option value="standard">Standard</option>
                    <option value="high">High</option>
                    <option value="master">Master</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={exporting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white"
              >
                {exporting ? 'Starting FFmpeg Render...' : 'Start MP4 Export'}
              </button>
            </form>

            {/* Export History for this project */}
            {projectRenders.length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
                <p className="text-xs font-medium text-[#C8D3CD]">Project Export History</p>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {projectRenders.map((job) => (
                    <div
                      key={job.id}
                      className="p-3 rounded-lg bg-[#161B18] border border-white/[0.06] flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-mono text-white tabular-nums">
                          {job.width}×{job.height} · {job.fps}fps · {job.status.toUpperCase()} ({job.progress}%)
                        </p>
                        {job.errorMessage && <p className="text-red-300 text-[11px]">{job.errorMessage}</p>}
                      </div>
                      {job.status === 'completed' && job.outputUrl && (
                        <div className="flex items-center gap-2">
                          <a
                            href={job.outputUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded bg-[#222B27] hover:bg-[#2E3A34] text-white"
                          >
                            Preview
                          </a>
                          <a
                            href={job.outputUrl}
                            download
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
                          >
                            Download MP4
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
