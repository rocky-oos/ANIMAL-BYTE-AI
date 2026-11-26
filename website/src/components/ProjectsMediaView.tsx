import React, { useState } from 'react';
import {
  Download,
  Edit3,
  FolderOpen,
  HardDriveUpload,
  Plus,
  Search,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { MediaAsset, Project } from '../../shared/types';
import { formatTimecode } from '../../shared/wildlifeEngine';
import { api } from '../lib/api';

interface ProjectsMediaViewProps {
  projects: Project[];
  mediaAssets: MediaAsset[];
  onOpenProject: (project: Project) => void;
  onCreateBlankProject: () => void;
  onProjectDeleted: (projectId: string) => void;
  onProjectUpdated: (project: Project) => void;
  onMediaUploaded: (asset: MediaAsset) => void;
  onMediaDeleted: (assetId: string) => void;
  onWorkspaceRestored: () => void;
}

export const ProjectsMediaView: React.FC<ProjectsMediaViewProps> = ({
  projects,
  mediaAssets,
  onOpenProject,
  onCreateBlankProject,
  onProjectDeleted,
  onProjectUpdated,
  onMediaUploaded,
  onMediaDeleted,
  onWorkspaceRestored,
}) => {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'auto' | 'manual' | 'hybrid'>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video' | 'audio'>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filteredProjects = projects.filter((p) => {
    const matchText =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.species.toLowerCase().includes(search.toLowerCase());
    const matchMode = modeFilter === 'all' || p.mode === modeFilter;
    return matchText && matchMode;
  });

  const filteredMedia = mediaAssets.filter((m) => mediaFilter === 'all' || m.type === mediaFilter);

  const handleRenameSubmit = async (project: Project) => {
    if (!renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    const res = await api.updateProject(project.id, { title: renameValue.trim() });
    onProjectUpdated(res.project);
    setRenamingId(null);
  };

  const handleDeleteProject = async (id: string) => {
    await api.deleteProject(id);
    onProjectDeleted(id);
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await api.uploadMedia(file, file.name, 'upload');
    onMediaUploaded(res.asset);
    setStatusMsg(`Imported "${res.asset.name}" to local media storage.`);
  };

  const handleDeleteMedia = async (id: string) => {
    await api.deleteMedia(id);
    onMediaDeleted(id);
  };

  const handleBackupExport = async () => {
    const data = await api.exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `animal-byte-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Workspace backup JSON downloaded.');
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const payload = JSON.parse(text) as Record<string, unknown>;
    const res = await api.restoreBackup(payload);
    setStatusMsg(`Restored ${res.restoredProjects} project(s) from backup.`);
    onWorkspaceRestored();
  };

  return (
    <div className="space-y-8">
      {/* Header + Backup Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Projects & Local Media</h1>
          <p className="text-sm text-[#95A39B]">
            Manage persistent documentary projects, imported footage, voiceovers, and workspace backups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBackupExport}
            className="px-3 py-2 rounded-lg bg-[#1A211E] hover:bg-[#232C28] border border-white/[0.08] text-xs font-medium text-white flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Backup JSON</span>
          </button>
          <label className="px-3 py-2 rounded-lg bg-[#1A211E] hover:bg-[#232C28] border border-white/[0.08] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer">
            <HardDriveUpload className="w-3.5 h-3.5 text-emerald-400" />
            <span>Restore Backup</span>
            <input type="file" accept="application/json" onChange={handleBackupRestore} className="hidden" />
          </label>
          <button
            type="button"
            onClick={onCreateBlankProject}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Manual Project</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Projects Section */}
      <section className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#7E8C84] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by title or species..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs text-white placeholder-[#5C6961] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#161B18] border border-white/[0.06] rounded-lg">
            {(['all', 'auto', 'manual', 'hybrid'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  modeFilter === m ? 'bg-[#222B27] text-white' : 'text-[#95A39B] hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <FolderOpen className="w-8 h-8 text-[#5C6961] mx-auto" />
            <p className="text-sm text-[#95A39B]">No matching projects found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProjects.map((project) => (
              <div
                key={project.id}
                className="rounded-xl bg-[#161B18] border border-white/[0.08] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-video bg-[#090B0A] relative overflow-hidden">
                    <img
                      src={project.thumbnailUrl}
                      alt={project.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 to-transparent" />
                    <span className="absolute bottom-2 left-3 font-mono text-[11px] text-white tabular-nums">
                      {project.aspectRatio} · {formatTimecode(project.durationSec, project.fps)}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    {renamingId === project.id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit(project)}
                          autoFocus
                          className="flex-1 px-2 py-1 rounded bg-[#0D100F] border border-emerald-500 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameSubmit(project)}
                          className="px-2 py-1 rounded bg-emerald-600 text-xs text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-sm font-semibold text-white truncate">{project.title}</h3>
                    )}
                    <p className="text-xs text-[#95A39B] truncate">
                      {project.species} · {project.mode.toUpperCase()} · {project.language.toUpperCase()}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white"
                  >
                    Open in Editor
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(project.id);
                        setRenameValue(project.title);
                      }}
                      title="Rename"
                      className="p-1.5 rounded hover:bg-white/[0.06] text-[#95A39B] hover:text-white"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(project.id)}
                      title="Delete Project"
                      className="p-1.5 rounded hover:bg-red-500/15 text-[#95A39B] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Local Media Management */}
      <section className="bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Local Media Library</h2>
            <p className="text-xs text-[#95A39B]">
              Starter wildlife imagery, ambient beds, imported clips, and recorded voiceovers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#161B18] border border-white/[0.06] rounded-lg">
              {(['all', 'image', 'video', 'audio'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMediaFilter(t)}
                  className={`px-2.5 py-1 rounded text-xs capitalize ${
                    mediaFilter === t ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <label className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>Import File</span>
              <input type="file" accept="video/*,image/*,audio/*" onChange={handleUploadMedia} className="hidden" />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredMedia.map((asset) => (
            <div key={asset.id} className="rounded-lg bg-[#161B18] border border-white/[0.06] overflow-hidden">
              <div className="aspect-video bg-[#090B0A] flex items-center justify-center overflow-hidden">
                {asset.type === 'image' ? (
                  <img src={asset.url} alt={asset.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : asset.type === 'video' ? (
                  <video src={asset.url} controls className="w-full h-full object-cover" />
                ) : (
                  <div className="p-3 w-full space-y-2 text-center">
                    <Volume2 className="w-6 h-6 text-emerald-400 mx-auto" />
                    <audio src={asset.url} controls className="w-full h-8" />
                  </div>
                )}
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{asset.name}</p>
                  <p className="text-[11px] font-mono text-[#7E8C84] tabular-nums">
                    {asset.type.toUpperCase()} · {(asset.sizeBytes / 1024).toFixed(0)} KB
                  </p>
                </div>
                {asset.source !== 'starter' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMedia(asset.id)}
                    title="Delete asset"
                    className="p-1.5 rounded hover:bg-red-500/15 text-[#95A39B] hover:text-red-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
