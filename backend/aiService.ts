import { GoogleGenAI, Type } from '@google/genai';
import type { AIWildlifeContent, ContentLanguage, StoryboardScene, SubtitleCue } from '../shared/types';
import { generateOfflineWildlifeContent } from '../shared/wildlifeEngine';

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateWildlifeStudioContent(params: {
  species: string;
  topic: string;
  language: ContentLanguage;
  engine: 'gemini' | 'offline-template';
  sceneCount?: number;
  targetDurationSec?: 15 | 30 | 45 | 60;
}): Promise<AIWildlifeContent> {
  const sceneCount = Math.min(8, Math.max(3, params.sceneCount ?? 4));
  const targetDurationSec = params.targetDurationSec ?? 30;

  if (params.engine === 'offline-template') {
    return generateOfflineWildlifeContent({
      species: params.species,
      topic: params.topic,
      language: params.language,
      sceneCount,
      targetDurationSec,
    });
  }

  const ai = getGeminiClient();
  const targetLangName = params.language === 'hi' ? 'Hindi (Devanagari script)' : 'English';

  const prompt = [
    `Create a complete wildlife documentary production package for:`,
    `Species: ${params.species}`,
    `Topic / Angle: ${params.topic}`,
    `Output Language: ${targetLangName}`,
    `Scene Count: ${sceneCount} scenes totaling approximately ${targetDurationSec} seconds combined.`,
    `Requirements:`,
    `- All narrative text, hook, facts, voiceover, subtitles, SEO title, SEO description, and thumbnail concept MUST be written naturally in ${targetLangName}.`,
    `- Facts must be scientifically accurate wildlife biology/ecology facts.`,
    `- Visual prompts in scenes should describe realistic telephoto wildlife cinematography.`,
    `- Include cameraMotion from: ken_burns_in, ken_burns_out, pan_left, pan_right.`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a senior wildlife documentary writer, biologist, and YouTube Shorts producer. Return strictly valid JSON matching the requested schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          hook: { type: Type.STRING },
          facts: { type: Type.ARRAY, items: { type: Type.STRING } },
          documentaryScript: { type: Type.STRING },
          voiceoverScript: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                title: { type: Type.STRING },
                visualPrompt: { type: Type.STRING },
                narration: { type: Type.STRING },
                durationSec: { type: Type.NUMBER },
                sfxCue: { type: Type.STRING },
                cameraMotion: { type: Type.STRING },
              },
              required: ['sceneNumber', 'title', 'visualPrompt', 'narration', 'durationSec', 'sfxCue', 'cameraMotion'],
            },
          },
          seoTitle: { type: Type.STRING },
          seoDescription: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          thumbnailConcept: { type: Type.STRING },
        },
        required: [
          'hook',
          'facts',
          'documentaryScript',
          'voiceoverScript',
          'scenes',
          'seoTitle',
          'seoDescription',
          'tags',
          'hashtags',
          'thumbnailConcept',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  const parsed = JSON.parse(rawText) as {
    hook: string;
    facts: string[];
    documentaryScript: string;
    voiceoverScript: string;
    scenes: StoryboardScene[];
    seoTitle: string;
    seoDescription: string;
    tags: string[];
    hashtags: string[];
    thumbnailConcept: string;
  };

  const validMotions = new Set(['none', 'ken_burns_in', 'ken_burns_out', 'pan_left', 'pan_right', 'pulse']);
  const normalizedScenes: StoryboardScene[] = (parsed.scenes ?? []).map((sc, idx) => ({
    sceneNumber: sc.sceneNumber || idx + 1,
    title: sc.title || `Scene ${idx + 1}`,
    visualPrompt: sc.visualPrompt || `${params.species} in wild habitat`,
    narration: sc.narration || '',
    durationSec: Math.min(15, Math.max(3, Number(sc.durationSec) || 6)),
    sfxCue: sc.sfxCue || 'Natural ambience',
    cameraMotion: validMotions.has(sc.cameraMotion)
      ? (sc.cameraMotion as StoryboardScene['cameraMotion'])
      : 'ken_burns_in',
  }));

  const subtitles: SubtitleCue[] = [];
  let cursor = 0;
  normalizedScenes.forEach((sc, idx) => {
    subtitles.push({
      id: `sub-${idx + 1}`,
      startSec: Number(cursor.toFixed(2)),
      endSec: Number((cursor + sc.durationSec).toFixed(2)),
      text: sc.narration,
    });
    cursor += sc.durationSec;
  });

  return {
    engine: 'gemini',
    species: params.species,
    topic: params.topic,
    language: params.language,
    hook: parsed.hook,
    facts: parsed.facts,
    documentaryScript: parsed.documentaryScript,
    voiceoverScript: parsed.voiceoverScript,
    scenes: normalizedScenes,
    subtitles,
    seoTitle: parsed.seoTitle,
    seoDescription: parsed.seoDescription,
    tags: parsed.tags,
    hashtags: parsed.hashtags,
    thumbnailConcept: parsed.thumbnailConcept,
    generatedAt: new Date().toISOString(),
  };
}
