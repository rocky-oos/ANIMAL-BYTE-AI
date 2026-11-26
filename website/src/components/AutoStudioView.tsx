import React, { useState } from 'react';
import {
  Check,
  Film,
  Languages,
  Layers,
  Mic,
  Play,
  Scissors,
  Sparkles,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import { EXPORT_PRESETS, STARTER_SPECIES } from '../../shared/presets';
import type {
  AIWildlifeContent,
  AspectRatio,
  ContentLanguage,
  MediaAsset,
  Project,
} from '../../shared/types';
import { assembleTimelineFromContent } from '../../shared/wildlifeEngine';
import { api } from '../lib/api';

interface AutoStudioViewProps {
  geminiConfigured: boolean;
  mediaAssets: MediaAsset[];
  onMediaUploaded: (asset: MediaAsset) => void;
  onProjectCreated: (project: Project, openInEditor: boolean) => void;
  onRenderQueued: () => void;
}

export const AutoStudioView: React.FC<AutoStudioViewProps> = ({
  geminiConfigured,
  mediaAssets,
  onMediaUploaded,
  onProjectCreated,
  onRenderQueued,
}) => {
  const [selectedSpecies, setSelectedSpecies] = useState(STARTER_SPECIES[0].name);
  const [customSpecies, setCustomSpecies] = useState('');
  const [topic, setTopic] = useState(STARTER_SPECIES[0].defaultTopic);
  const [language, setLanguage] = useState<ContentLanguage>('en');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [targetDurationSec, setTargetDurationSec] = useState<15 | 30 | 45 | 60>(30);
  const [sceneCount, setSceneCount] = useState(4);
  const [engine, setEngine] = useState<'gemini' | 'offline-template'>(
    geminiConfigured ? 'gemini' : 'offline-template'
  );
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>(() =>
    mediaAssets.filter((m) => m.type !== 'audio').slice(0, 4).map((m) => m.id)
  );

  const [generating, setGenerating] = useState(false);
  const [assembling, setAssembling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [content, setContent] = useState<AIWildlifeContent | null>(null);
  const [activeTab, setActiveTab] = useState<'storyboard' | 'script' | 'subtitles' | 'seo'>('storyboard');
  const [speaking, setSpeaking] = useState(false);

  const activeSpecies = customSpecies.trim() || selectedSpecies;

  const handleSelectStarter = (presetId: string) => {
    const found = STARTER_SPECIES.find((s) => s.id === presetId);
    if (!found) return;
    setCustomSpecies('');
    setSelectedSpecies(found.name);
    setTopic(language === 'hi' ? found.defaultTopicHi : found.defaultTopic);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await api.generateWildlifeContent({
        species: activeSpecies,
        topic: topic.trim() || 'Wild Survival Documentary',
        language,
        engine,
        sceneCount,
        targetDurationSec,
      });
      setContent(res.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadMedia(file, file.name, 'upload');
      onMediaUploaded(res.asset);
      if (res.asset.type !== 'audio') {
        setSelectedMediaIds((prev) => [res.asset.id, ...prev]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const toggleMediaSelection = (id: string) => {
    setSelectedMediaIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleVoiceoverPreview = () => {
    if (!content || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(content.voiceoverScript);
    utter.lang = language === 'hi' ? 'hi-IN' : 'en-US';
    utter.rate = 0.96;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleAssembleProject = async (mode: 'auto' | 'hybrid', autoExport = false) => {
    if (!content) return;
    setAssembling(true);
    setError(null);
    try {
      const chosenVisuals = mediaAssets.filter((m) => selectedMediaIds.includes(m.id));
      const audioBeds = mediaAssets.filter((m) => m.type === 'audio');
      const pool = [...(chosenVisuals.length > 0 ? chosenVisuals : mediaAssets.filter((m) => m.type !== 'audio')), ...audioBeds];

      const timeline = assembleTimelineFromContent({
        content,
        mediaAssets: pool,
        aspectRatio,
      });

      const res = await api.createProject({
        title: content.seoTitle.slice(0, 80) || `${activeSpecies} — ${topic}`,
        species: activeSpecies,
        topic,
        mode,
        language,
        aspectRatio,
        fps: 30,
        aiContent: content,
        timeline,
        thumbnailUrl: chosenVisuals[0]?.url || mediaAssets.find((m) => m.type === 'image')?.url,
      });

      if (autoExport) {
        const preset =
          EXPORT_PRESETS.find((p) => p.aspectRatio === aspectRatio) ??
          (aspectRatio === '9:16' ? EXPORT_PRESETS[0] : EXPORT_PRESETS[1]);
        await api.startRender({
          projectId: res.project.id,
          presetId: preset.id,
          width: preset.width,
          height: preset.height,
          fps: preset.fps,
          bitrateKbps: preset.bitrateKbps,
          quality: preset.quality,
        });
        onRenderQueued();
      }

      onProjectCreated(res.project, !autoExport);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assemble project.');
    } finally {
      setAssembling(false);
    }
  };

  const visualMedia = mediaAssets.filter((m) => m.type === 'image' || m.type === 'video');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Auto & Hybrid Wildlife Studio</h1>
          <p className="text-sm text-[#95A39B]">
            Generate facts, documentary scripts, storyboards, subtitles, and SEO packages in English or Hindi (15s–60s,
            9:16 / 16:9 / 1:1), then auto-assemble onto a multi-track timeline.
          </p>
        </div>
        <div className="text-xs text-[#95A39B] shrink-0 text-right">
          <div>
            AI Engine:{' '}
            <span className={geminiConfigured ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
              {geminiConfigured ? 'Gemini Connected + Offline Ready' : 'Local Offline Wildlife Engine'}
            </span>
          </div>
          <p className="text-[11px] text-[#7E8C84]">
            {geminiConfigured
              ? 'Uses server-side GEMINI_API_KEY (free fallback built in).'
              : 'No external AI key needed in Offline mode; add GEMINI_API_KEY for generative AI.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">{error}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration Form */}
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-5 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5"
        >
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#C8D3CD]">Select Wildlife Species</label>
            <div className="grid grid-cols-2 gap-2">
              {STARTER_SPECIES.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSelectStarter(sp.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    !customSpecies && selectedSpecies === sp.name
                      ? 'bg-emerald-600/15 border-emerald-500/60 text-white'
                      : 'bg-[#161B18] border-white/[0.06] text-[#A5B1AA] hover:text-white'
                  }`}
                >
                  <p className="text-xs font-medium truncate">{language === 'hi' ? sp.nameHi : sp.name}</p>
                  <p className="text-[11px] text-[#7E8C84] italic truncate">{sp.scientificName}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-species" className="block text-xs font-medium text-[#C8D3CD]">
              Or Enter Any Custom Animal Species
            </label>
            <input
              id="custom-species"
              type="text"
              value={customSpecies}
              onChange={(e) => setCustomSpecies(e.target.value)}
              placeholder="e.g. Peregrine Falcon, Blue Whale, Red Panda"
              className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-sm text-white placeholder-[#5C6961] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="topic-input" className="block text-xs font-medium text-[#C8D3CD]">
              Documentary Topic / Angle
            </label>
            <input
              id="topic-input"
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Silent Night Hunting & Vision"
              className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-sm text-white placeholder-[#5C6961] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#C8D3CD]">Script Language</label>
              <div className="flex p-1 rounded-lg bg-[#161B18] border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    language === 'en' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    language === 'hi' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                  }`}
                >
                  हिन्दी (Hindi)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#C8D3CD]">Target Duration</label>
              <div className="grid grid-cols-4 p-1 rounded-lg bg-[#161B18] border border-white/[0.06] gap-1">
                {([15, 30, 45, 60] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTargetDurationSec(sec)}
                    className={`py-1.5 text-xs font-mono rounded-md transition-colors ${
                      targetDurationSec === sec ? 'bg-[#222B27] text-emerald-400 font-semibold' : 'text-[#95A39B]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#C8D3CD]">Video Aspect Format</label>
            <div className="grid grid-cols-3 p-1 rounded-lg bg-[#161B18] border border-white/[0.06] gap-1">
              <button
                type="button"
                onClick={() => setAspectRatio('9:16')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  aspectRatio === '9:16' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                }`}
              >
                9:16 Shorts
              </button>
              <button
                type="button"
                onClick={() => setAspectRatio('16:9')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  aspectRatio === '16:9' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                }`}
              >
                16:9 Wide
              </button>
              <button
                type="button"
                onClick={() => setAspectRatio('1:1')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  aspectRatio === '1:1' ? 'bg-[#222B27] text-white' : 'text-[#95A39B]'
                }`}
              >
                1:1 Square
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="engine-select" className="block text-xs font-medium text-[#C8D3CD]">
                Generation Engine
              </label>
              <select
                id="engine-select"
                value={engine}
                onChange={(e) => setEngine(e.target.value as 'gemini' | 'offline-template')}
                className="w-full px-3 py-2 rounded-lg bg-[#161B18] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="gemini" disabled={!geminiConfigured}>
                  {geminiConfigured ? 'Gemini AI (Server Key)' : 'Gemini AI (Add Key in Secrets)'}
                </option>
                <option value="offline-template">Local Offline Wildlife Engine (Free)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="scene-count" className="block text-xs font-medium text-[#C8D3CD]">
                Scenes ({sceneCount})
              </label>
              <input
                id="scene-count"
                type="range"
                min={3}
                max={6}
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="w-full accent-emerald-500 mt-2"
              />
            </div>
          </div>

          {/* Footage Selection with License Attribution */}
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#C8D3CD]">Licensed Timeline Footage</span>
              <label className="cursor-pointer text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" />
                <span>Import Media</span>
                <input type="file" accept="video/*,image/*,audio/*" onChange={handleUploadMedia} className="hidden" />
              </label>
            </div>
            <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto pr-1">
              {visualMedia.map((asset) => {
                const selected = selectedMediaIds.includes(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => toggleMediaSelection(asset.id)}
                    title={`${asset.name} — ${asset.licenseInfo || 'User/Creator Media'} (${asset.sourceAttribution || asset.source})`}
                    className={`relative aspect-video rounded-md overflow-hidden border transition-all ${
                      selected ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-white/[0.08] opacity-65 hover:opacity-100'
                    }`}
                  >
                    {asset.type === 'video' ? (
                      <video src={asset.url} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={asset.url} alt={asset.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    )}
                    <span className="absolute bottom-0 inset-x-0 bg-black/75 px-1 py-0.5 text-[9px] text-[#DCE4DF] truncate text-left">
                      {asset.licenseInfo ? asset.licenseInfo.split(' ')[0] : asset.source}
                    </span>
                    {selected && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-white" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-sm font-medium text-white transition-colors flex items-center justify-center gap-2"
          >
            <Wand2 className="w-4 h-4" />
            <span>{generating ? 'Generating Wildlife Production...' : 'Generate Script, Storyboard & SEO'}</span>
          </button>
        </form>

        {/* Right: Generated Studio Package */}
        <div className="xl:col-span-7 bg-[#111513] border border-white/[0.08] rounded-xl p-6 space-y-5 min-h-[540px]">
          {!content ? (
            <div className="h-[460px] flex flex-col items-center justify-center text-center space-y-3 px-6">
              <div className="w-12 h-12 rounded-xl bg-[#161B18] border border-white/[0.08] flex items-center justify-center text-emerald-400">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-semibold text-white">Ready to Produce</h2>
              <p className="text-sm text-[#95A39B] max-w-md">
                Pick an animal and topic on the left, choose English or Hindi, and generate a complete documentary
                storyboard ready for instant Auto Export or Hybrid Manual Editing.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                <div>
                  <p className="text-xs text-emerald-400 font-medium">
                    {content.engine === 'gemini' ? 'Generated via Gemini AI' : 'Generated via Local Offline Engine'} ·{' '}
                    {content.language === 'hi' ? 'Hindi' : 'English'}
                  </p>
                  <h2 className="font-display text-lg font-semibold text-white mt-0.5">{content.seoTitle}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleVoiceoverPreview}
                    className="px-3 py-1.5 rounded-lg bg-[#1A211E] hover:bg-[#232C28] text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{speaking ? 'Stop Voiceover' : 'Preview Voiceover'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={assembling}
                    onClick={() => handleAssembleProject('hybrid', false)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Open in Manual Editor (Hybrid)</span>
                  </button>
                  <button
                    type="button"
                    disabled={assembling}
                    onClick={() => handleAssembleProject('auto', true)}
                    className="px-3 py-1.5 rounded-lg bg-white text-[#090B0A] hover:bg-emerald-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Auto Assemble & Render MP4</span>
                  </button>
                </div>
              </div>

              {/* Sub-tabs */}
              <div className="flex items-center gap-1 p-1 bg-[#161B18] border border-white/[0.06] rounded-lg overflow-x-auto">
                {(
                  [
                    { id: 'storyboard', label: 'Scenes & Storyboard', icon: Layers },
                    { id: 'script', label: 'Facts, Hook & Script', icon: Mic },
                    { id: 'subtitles', label: 'Subtitles', icon: Languages },
                    { id: 'seo', label: 'SEO & Thumbnail', icon: Film },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        activeTab === t.id ? 'bg-[#222B27] text-white' : 'text-[#95A39B] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeTab === 'storyboard' && (
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {content.scenes.map((scene) => (
                    <div
                      key={scene.sceneNumber}
                      className="p-4 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">{scene.title}</span>
                        <span className="font-mono text-emerald-400 tabular-nums">
                          {scene.durationSec}s · {scene.cameraMotion}
                        </span>
                      </div>
                      <p className="text-xs text-[#C8D3CD] leading-relaxed">{scene.narration}</p>
                      <p className="text-[11px] text-[#7E8C84]">
                        Visual: {scene.visualPrompt} · SFX: {scene.sfxCue}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'script' && (
                <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                  <div className="p-4 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-1.5">
                    <p className="text-xs font-medium text-emerald-400">Opening Hook</p>
                    <p className="text-sm text-white leading-relaxed">{content.hook}</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#C8D3CD]">Verified Wildlife Facts</p>
                    <ul className="space-y-2">
                      {content.facts.map((fact, idx) => (
                        <li
                          key={idx}
                          className="p-3 rounded-lg bg-[#161B18] border border-white/[0.06] text-xs text-[#DCE4DF]"
                        >
                          {idx + 1}. {fact}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#C8D3CD]">Full Documentary Script</p>
                    <pre className="p-4 rounded-lg bg-[#0D100F] border border-white/[0.06] text-xs text-[#C8D3CD] whitespace-pre-wrap font-sans leading-relaxed">
                      {content.documentaryScript}
                    </pre>
                  </div>
                </div>
              )}

              {activeTab === 'subtitles' && (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {content.subtitles.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 rounded-lg bg-[#161B18] border border-white/[0.06] flex items-start gap-4 text-xs"
                    >
                      <span className="font-mono text-emerald-400 tabular-nums shrink-0">
                        {sub.startSec.toFixed(1)}s – {sub.endSec.toFixed(1)}s
                      </span>
                      <p className="text-[#E5ECE8] leading-relaxed">{sub.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'seo' && (
                <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1 text-xs">
                  <div className="p-4 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-1.5">
                    <p className="font-medium text-emerald-400">Thumbnail Visual Concept</p>
                    <p className="text-[#DCE4DF] leading-relaxed">{content.thumbnailConcept}</p>
                  </div>
                  <div className="p-4 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-2">
                    <p className="font-medium text-[#C8D3CD]">YouTube Description</p>
                    <pre className="whitespace-pre-wrap font-sans text-[#A5B1AA] leading-relaxed">
                      {content.seoDescription}
                    </pre>
                  </div>
                  <div className="p-4 rounded-lg bg-[#161B18] border border-white/[0.06] space-y-2">
                    <p className="font-medium text-[#C8D3CD]">Tags & Hashtags</p>
                    <p className="text-[#A5B1AA]">{content.tags.join(', ')}</p>
                    <p className="text-emerald-400 font-mono">{content.hashtags.join(' ')}</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
