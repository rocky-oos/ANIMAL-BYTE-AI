import { STARTER_SPECIES } from './presets';
import type {
  AIWildlifeContent,
  AspectRatio,
  ContentLanguage,
  MediaAsset,
  StoryboardScene,
  SubtitleCue,
  TimelineClip,
  TimelineState,
  TimelineTrack,
} from './types';

interface SpeciesKnowledgeEntry {
  factsEn: string[];
  factsHi: string[];
  hookEn: string;
  hookHi: string;
  sfx: string[];
}

const SPECIES_KNOWLEDGE: Record<string, SpeciesKnowledgeEntry> = {
  'Royal Bengal Tiger': {
    hookEn: 'What looks like bright orange to human eyes is invisible emerald camouflage to a Bengal tiger’s prey.',
    hookHi: 'जो नारंगी रंग हमें चमकदार दिखता है, वही जंगल के हिरण की आंखों के लिए बिल्कुल अदृश्य छलावरण बन जाता है।',
    factsEn: [
      'A Royal Bengal tiger’s stripe pattern is as unique as a human fingerprint, extending even onto its skin.',
      'Deer are dichromatic and perceive orange wavelengths as green, blending the tiger directly into tall grass.',
      'Bengal tigers can leap horizontally up to 10 meters and drag prey heavier than their own body weight into cover.',
      'Soft padded paws absorb acoustic vibration, letting a 220-kilogram predator stalk within 15 meters unheard.',
    ],
    factsHi: [
      'रॉयल बंगाल टाइगर की धारियों का पैटर्न इंसानी फिंगरप्रिंट की तरह अनूठा होता है और यह उनकी त्वचा पर भी छपा होता है।',
      'हिरण लाल-नारंगी रंग नहीं देख पाते; उन्हें बाघ का नारंगी शरीर घनी हरी घास में पूरी तरह मिला हुआ दिखाई देता है।',
      'बंगाल टाइगर एक छलांग में 10 मीटर तक की दूरी तय कर सकता है और अपने वजन से भारी शिकार को खींच सकता है।',
      'उनके गद्देदार पंजे कदमों की आहट को पूरी तरह सोख लेते हैं, जिससे 220 किलो का शिकारी भी 15 मीटर पास आकर अदृश्य रहता है।',
    ],
    sfx: ['Deep bamboo wind ambience', 'Soft twig snap & low tiger breath', 'Sub-bass documentary impact', 'Dawn forest birdsong'],
  },
  'Himalayan Snow Leopard': {
    hookEn: 'At 4,500 meters where oxygen thins and cliffs turn vertical, one predator moves without leaving a sound.',
    hookHi: '4,500 मीटर की ऊंचाई पर जहां ऑक्सीजन कम और चट्टानें खड़ी होती हैं, वहां एक शिकारी बिना आवाज के राज करता है।',
    factsEn: [
      'Snow leopards cannot roar because their vocal folds lack the fibro-elastic ligament found in lions and tigers.',
      'Their oversized fur-lined paws act as natural snowshoes, distributing weight over loose alpine powder.',
      'A snow leopard’s tail can match its body length, acting as both a high-speed rudder and an insulating blanket.',
      'Enlarged nasal cavities warm freezing mountain air before it reaches the lungs during high-speed cliff pursuits.',
    ],
    factsHi: [
      'स्नो लेपर्ड दहाड़ नहीं सकते क्योंकि उनके वोकल कॉर्ड में शेर और बाघ जैसा लिगामेंट नहीं होता।',
      'उनके बड़े और रोएंदार पंजे प्राकृतिक स्नो-शू की तरह काम करते हैं, जिससे वे गहरी बर्फ में नहीं धंसते।',
      'उनकी लंबी और घनी पूंछ दौड़ते समय संतुलन बनाती है और सोते समय चेहरे को ठंड से बचाने वाला कंबल बन जाती है।',
      'उनकी चौड़ी नासिका गुहा बर्फीली हवा को फेफड़ों तक पहुंचने से पहले ही गर्म कर देती है।',
    ],
    sfx: ['High-altitude alpine wind', 'Crystalline snow crunch', 'Tense string riser', 'Distant mountain echo'],
  },
  'Emerald Kingfisher': {
    hookEn: 'Before a bullet train could cut air without a shockwave, an emerald bird solved the same physics in river water.',
    hookHi: 'बुलेट ट्रेन के शॉकवेव रहित डिजाइन से लाखों साल पहले, एक छोटे से किंगफिशर पक्षी ने पानी में गोते का यह विज्ञान सुलझा लिया था।',
    factsEn: [
      'The kingfisher’s wedge-shaped beak parts water molecules smoothly, preventing splash ripples that would warn fish.',
      'Japanese Shinkansen engineers redesigned the 500-series bullet train nose after studying the kingfisher’s bill.',
      'Specialized nictitating membranes close over its eyes at impact, shifting refraction for crisp underwater vision.',
      'A kingfisher compensates automatically for light refraction angle before leaving its mossy branch.',
    ],
    factsHi: [
      'किंगफिशर की कील जैसी चोंच पानी की सतह को बिना छींटे उड़ाए चीरती है, जिससे मछलियों को खतरा महसूस नहीं होता।',
      'जापान की शिंकानसेन बुलेट ट्रेन की नाक का डिजाइन इसी पक्षी की चोंच से प्रेरित होकर बनाया गया था।',
      'पानी में घुसते ही इसकी आंखों पर एक पारदर्शी झिल्ली आ जाती है जो पानी के अंदर साफ देखने में मदद करती है।',
      'यह पक्षी छलांग लगाने से पहले ही पानी में प्रकाश के अपवर्तन कोण का सटीक हिसाब लगा लेता है।',
    ],
    sfx: ['Gentle forest stream flow', 'Crisp wingbeat flutter', 'Clean underwater plunge', 'Morning river mist chime'],
  },
  'African Savanna Elephant': {
    hookEn: 'Across ten kilometers of silent twilight wetland, an elephant herd communicates through vibrations beneath their feet.',
    hookHi: 'गोधूलि के शांत दलदल में दस किलोमीटर दूर से भी हाथियों का झुंड अपने पैरों के नीचे की तरंगों से बात करता है।',
    factsEn: [
      'Elephants generate infrasonic rumbles below 20 Hz that travel through both air and seismic ground layers.',
      'Sensitive Pacinian corpuscles inside their footpads detect distant herd calls and approaching seasonal storms.',
      'Matriarchs retain decades-long mental maps of hidden waterholes during multi-year droughts.',
      'An elephant’s trunk houses over 40,000 individual muscles capable of lifting 300 kg or picking up a single blade of grass.',
    ],
    factsHi: [
      'हाथी 20 हर्ट्ज से कम की इन्फ्रासोनिक आवाजें निकालते हैं जो हवा और जमीन दोनों के जरिए कई किलोमीटर तक जाती हैं।',
      'उनके पैरों के तलवों में मौजूद संवेदनशील कोशिकाएं दूर के झुंड के संदेश और बारिश के तूफान को भांप लेती हैं।',
      'झुंड की मुखिया मादा हाथी दशकों पुराने सूखे के रास्तों और छिपे हुए जल स्रोतों की याद संजोए रखती है।',
      'हाथी की सूंड में 40,000 से अधिक मांसपेशियां होती हैं जो 300 किलो वजन उठा सकती हैं और एक तिनका भी पकड़ सकती हैं।',
    ],
    sfx: ['Low seismic rumble', 'Wetland water wading splash', 'Warm twilight cicadas', 'Deep documentary cello swell'],
  },
};

export function generateOfflineWildlifeContent(params: {
  species: string;
  topic: string;
  language: ContentLanguage;
  sceneCount?: number;
  targetDurationSec?: 15 | 30 | 45 | 60;
}): AIWildlifeContent {
  const species = params.species.trim() || 'Royal Bengal Tiger';
  const topic = params.topic.trim() || 'Wild Survival Instincts';
  const language = params.language;
  const knowledge = SPECIES_KNOWLEDGE[species];

  const hook = knowledge
    ? language === 'hi'
      ? knowledge.hookHi
      : knowledge.hookEn
    : language === 'hi'
      ? `${species} की दुनिया में हर सेकंड जीवन और अस्तित्व की एक अनकही कहानी छिपी है — आइए जानें ${topic} का रहस्य।`
      : `In the hidden corridors of the wild, ${species} has mastered an extraordinary evolutionary edge: ${topic}.`;

  const facts = knowledge
    ? language === 'hi'
      ? knowledge.factsHi
      : knowledge.factsEn
    : language === 'hi'
      ? [
          `${species} अपने प्राकृतिक आवास में संतुलन बनाए रखने वाली एक प्रमुख प्रजाति है।`,
          `${topic} के पीछे लाखों वर्षों का प्राकृतिक विकास और सटीक अनुकूलन काम करता है।`,
          `शिकार और सुरक्षा दोनों के लिए ${species} अपनी संवेदी क्षमताओं पर निर्भर रहता है।`,
          `जलवायु और आवास संरक्षण ${species} के भविष्य के लिए अत्यंत महत्वपूर्ण है।`,
        ]
      : [
          `${species} serves as a keystone indicator of ecosystem balance within its native habitat.`,
          `Millions of years of adaptation shaped how ${species} executes ${topic} with minimal energy loss.`,
          `Specialized sensory anatomy lets ${species} detect subtle environmental shifts long before predators or prey react.`,
          `Protecting unbroken wildlife corridors remains critical for long-term ${species} genetic diversity.`,
        ];

  const sfxList = knowledge?.sfx ?? [
    'Natural habitat wind ambience',
    'Subtle foliage movement',
    'Documentary low-end pulse',
    'Atmospheric closing chord',
  ];

  const matchedSpecies = STARTER_SPECIES.find(
    (s) => s.name.toLowerCase() === species.toLowerCase() || s.nameHi === species
  );

  const sceneTitlesEn = [
    '01. Opening Hook & Habitat Reveal',
    '02. Sensory Anatomy Breakdown',
    '03. Behavioral Climax in Motion',
    '04. Ecological Legacy & Call to Protect',
    '05. Conservation Horizon & Closing Note',
    '06. Wild Future Epilogue',
  ];
  const sceneTitlesHi = [
    '01. शुरुआती हुक और आवास परिचय',
    '02. अनोखी शारीरिक संरचना',
    '03. शिकार और व्यवहार का रोमांच',
    '04. पारिस्थितिक महत्व और संरक्षण',
    '05. संरक्षण संदेश और निष्कर्ष',
    '06. प्रकृति का भविष्य',
  ];

  const motions: Array<StoryboardScene['cameraMotion']> = [
    'ken_burns_in',
    'pan_right',
    'ken_burns_out',
    'pan_left',
  ];

  const count = Math.min(6, Math.max(3, params.sceneCount ?? 4));
  const targetDur = params.targetDurationSec ?? 30;
  const baseSceneDur = Number((targetDur / count).toFixed(1));

  const scenes: StoryboardScene[] = Array.from({ length: count }).map((_, idx) => {
    const fact = facts[idx % facts.length];
    const narration = idx === 0 ? `${hook} ${fact}` : fact;
    const isLast = idx === count - 1;
    const dur = isLast
      ? Number(Math.max(3, targetDur - baseSceneDur * (count - 1)).toFixed(1))
      : baseSceneDur;
    return {
      sceneNumber: idx + 1,
      title: (language === 'hi' ? sceneTitlesHi : sceneTitlesEn)[idx] ?? `Scene ${idx + 1}`,
      visualPrompt: `Cinematic wildlife documentary frame of ${species} showcasing ${topic}, scene ${idx + 1}, natural atmospheric lighting, 400mm telephoto lens.`,
      narration,
      durationSec: dur,
      sfxCue: sfxList[idx % sfxList.length],
      cameraMotion: motions[idx % motions.length],
      suggestedMediaId: matchedSpecies?.id,
    };
  });

  const subtitles: SubtitleCue[] = [];
  let cursor = 0;
  scenes.forEach((scene, idx) => {
    subtitles.push({
      id: `sub-${idx + 1}`,
      startSec: Number(cursor.toFixed(2)),
      endSec: Number((cursor + scene.durationSec).toFixed(2)),
      text: scene.narration,
    });
    cursor += scene.durationSec;
  });

  const documentaryScript = scenes
    .map((s) => `[${s.title} — ${s.durationSec}s]\nVisual: ${s.visualPrompt}\nNarration: ${s.narration}\nSFX: ${s.sfxCue}`)
    .join('\n\n');

  const voiceoverScript = scenes.map((s) => s.narration).join(' ');

  const cleanTagSpecies = species.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const seoTitle =
    language === 'hi'
      ? `${species} का अद्भुत रहस्य | ${topic} | Animal Byte AI डॉक्यूमेंट्री`
      : `How the ${species} Masters ${topic} | Wildlife Documentary Short`;

  const seoDescription =
    language === 'hi'
      ? `${species} से जुड़े हैरान करने वाले तथ्य और ${topic} का वैज्ञानिक विश्लेषण। पूरी वाइल्डलाइफ डॉक्यूमेंट्री देखें और प्रकृति संरक्षण से जुड़ें।\n\nअध्याय:\n${scenes.map((s, i) => `00:${String(i * 6).padStart(2, '0')} ${s.title}`).join('\n')}`
      : `Discover how the ${species} evolved to master ${topic}. Produced with Animal Byte AI Creator Studio.\n\nChapters:\n${scenes.map((s, i) => `00:${String(i * 6).padStart(2, '0')} ${s.title}`).join('\n')}`;

  return {
    engine: 'offline-template',
    species,
    topic,
    language,
    hook,
    facts,
    documentaryScript,
    voiceoverScript,
    scenes,
    subtitles,
    seoTitle,
    seoDescription,
    tags: [species, topic, 'wildlife documentary', 'animal facts', 'nature shorts', 'conservation'],
    hashtags: [`#${cleanTagSpecies || 'wildlife'}`, '#wildlifedocumentary', '#animalfacts', '#nature', '#shorts'],
    thumbnailConcept: `Extreme telephoto close-up of ${species} emerging from dark emerald shadows with crisp rim light and bold 3-word contrast title: "${topic.split(' ').slice(0, 3).join(' ').toUpperCase()}"`,
    generatedAt: new Date().toISOString(),
  };
}

export function assembleTimelineFromContent(params: {
  content: AIWildlifeContent;
  mediaAssets: MediaAsset[];
  aspectRatio: AspectRatio;
}): TimelineState {
  const visualAssets = params.mediaAssets.filter((m) => m.type === 'image' || m.type === 'video');
  const audioAssets = params.mediaAssets.filter((m) => m.type === 'audio');

  const videoClips: TimelineClip[] = [];
  const textClips: TimelineClip[] = [];
  let currentSec = 0;

  params.content.scenes.forEach((scene, index) => {
    const asset =
      visualAssets.find((a) =>
        a.name.toLowerCase().includes(params.content.species.split(' ').pop()?.toLowerCase() ?? '')
      ) ?? visualAssets[index % Math.max(1, visualAssets.length)];

    videoClips.push({
      id: `v1-clip-${index + 1}`,
      trackId: 'track-v1',
      trackType: 'video',
      mediaAssetId: asset?.id,
      mediaUrl: asset?.url,
      label: scene.title,
      startSec: currentSec,
      durationSec: scene.durationSec,
      trimStartSec: 0,
      volume: 1,
      speed: 1,
      opacity: 1,
      transition: index === 0 ? 'cut' : 'crossfade',
      transitionDurationSec: 0.6,
      keyframe: scene.cameraMotion,
      cropMode: params.aspectRatio === '9:16' ? 'cover' : 'cover',
    });

    textClips.push({
      id: `t1-clip-${index + 1}`,
      trackId: 'track-t1',
      trackType: 'text',
      label: `Subtitle ${index + 1}`,
      startSec: currentSec,
      durationSec: scene.durationSec,
      trimStartSec: 0,
      volume: 1,
      speed: 1,
      opacity: 1,
      transition: 'cut',
      transitionDurationSec: 0,
      keyframe: 'none',
      cropMode: 'cover',
      textContent: scene.narration,
      textPosition: 'bottom',
      textSize: params.aspectRatio === '9:16' ? 38 : 32,
      textColor: '#F1F5F2',
    });

    currentSec += scene.durationSec;
  });

  const musicClips: TimelineClip[] = [];
  if (audioAssets.length > 0 && currentSec > 0) {
    const bed = audioAssets[0];
    musicClips.push({
      id: 'a2-music-1',
      trackId: 'track-a2',
      trackType: 'music',
      mediaAssetId: bed.id,
      mediaUrl: bed.url,
      label: bed.name,
      startSec: 0,
      durationSec: currentSec,
      trimStartSec: 0,
      volume: 0.35,
      speed: 1,
      opacity: 1,
      transition: 'crossfade',
      transitionDurationSec: 1.0,
      keyframe: 'none',
      cropMode: 'cover',
    });
  }

  const tracks: TimelineTrack[] = [
    { id: 'track-v1', name: 'V1 Main Video', type: 'video', muted: false, locked: false, volume: 1, clips: videoClips },
    { id: 'track-v2', name: 'V2 B-Roll / Overlay', type: 'overlay', muted: false, locked: false, volume: 1, clips: [] },
    { id: 'track-a1', name: 'A1 Voiceover', type: 'audio', muted: false, locked: false, volume: 1, clips: [] },
    { id: 'track-a2', name: 'A2 Music & SFX', type: 'music', muted: false, locked: false, volume: 0.5, clips: musicClips },
    { id: 'track-t1', name: 'T1 Subtitles & Titles', type: 'text', muted: false, locked: false, volume: 1, clips: textClips },
  ];

  return {
    tracks,
    totalDurationSec: currentSec,
  };
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function timelineToSrt(tracks: TimelineTrack[]): string {
  const textTrack = tracks.find((t) => t.type === 'text');
  if (!textTrack || textTrack.clips.length === 0) return '';
  const sorted = [...textTrack.clips].sort((a, b) => a.startSec - b.startSec);

  const fmtSrt = (sec: number) => {
    const ms = Math.round((sec - Math.floor(sec)) * 1000);
    const totalSec = Math.floor(sec);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };

  return sorted
    .filter((c) => (c.textContent ?? '').trim().length > 0)
    .map((clip, i) => `${i + 1}\n${fmtSrt(clip.startSec)} --> ${fmtSrt(clip.startSec + clip.durationSec)}\n${clip.textContent?.trim()}\n`)
    .join('\n');
}
