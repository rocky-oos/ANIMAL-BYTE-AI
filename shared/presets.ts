import type { ColorGradeSettings, ExportPreset } from './types';

export const EXPORT_PRESETS: ExportPreset[] = [
  {
    id: 'yt-shorts-1080x1920',
    name: 'YouTube Shorts (9:16)',
    platform: 'YouTube Shorts',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    fps: 30,
    bitrateKbps: 8000,
    quality: 'high',
  },
  {
    id: 'yt-landscape-1920x1080',
    name: 'YouTube Documentary (16:9)',
    platform: 'YouTube Landscape',
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    fps: 30,
    bitrateKbps: 12000,
    quality: 'high',
  },
  {
    id: 'ig-reels-1080x1920',
    name: 'Instagram Reels (9:16)',
    platform: 'Instagram Reels',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    fps: 60,
    bitrateKbps: 10000,
    quality: 'master',
  },
  {
    id: 'ig-square-1080x1080',
    name: 'Square Documentary (1:1)',
    platform: 'Instagram Reels',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    fps: 30,
    bitrateKbps: 9000,
    quality: 'high',
  },
  {
    id: 'custom-mp4-720p',
    name: 'Fast Draft MP4 (720p)',
    platform: 'Custom MP4',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    fps: 24,
    bitrateKbps: 4000,
    quality: 'draft',
  },
];

export const COLOR_GRADE_PRESETS: Array<{ name: string; settings: ColorGradeSettings }> = [
  {
    name: 'Natural Documentary',
    settings: { presetId: 'natural', brightness: 0, contrast: 1.05, saturation: 1.08, exposure: 0, warmth: 0, vignette: 0.15 },
  },
  {
    name: 'Emerald Jungle',
    settings: { presetId: 'emerald-jungle', brightness: -0.03, contrast: 1.16, saturation: 1.24, exposure: 0.02, warmth: -0.1, vignette: 0.3 },
  },
  {
    name: 'Alpine Slate',
    settings: { presetId: 'alpine-slate', brightness: 0.02, contrast: 1.18, saturation: 0.88, exposure: 0, warmth: -0.25, vignette: 0.25 },
  },
  {
    name: 'Golden Savanna',
    settings: { presetId: 'golden-savanna', brightness: 0.04, contrast: 1.12, saturation: 1.18, exposure: 0.04, warmth: 0.35, vignette: 0.2 },
  },
  {
    name: 'Nocturnal Monochrome',
    settings: { presetId: 'nocturnal-mono', brightness: -0.04, contrast: 1.32, saturation: 0.1, exposure: -0.04, warmth: 0, vignette: 0.45 },
  },
];

export interface WildlifeSpeciesPreset {
  id: string;
  name: string;
  nameHi: string;
  scientificName: string;
  habitat: string;
  habitatHi: string;
  defaultTopic: string;
  defaultTopicHi: string;
  starterImageUrl: string;
}

export const STARTER_SPECIES: WildlifeSpeciesPreset[] = [
  {
    id: 'bengal-tiger',
    name: 'Royal Bengal Tiger',
    nameHi: 'रॉयल बंगाल टाइगर',
    scientificName: 'Panthera tigris tigris',
    habitat: 'Sundarbans & Indian Subcontinent Forests',
    habitatHi: 'सुंदरबन और भारतीय उपमहाद्वीप के जंगल',
    defaultTopic: 'Silent Ambush & Stripe Camouflage',
    defaultTopicHi: 'मूक शिकार तकनीक और धारियों का छलावरण',
    starterImageUrl: '/src/assets/images/wildlife_bengal_tiger_1795616681076.jpg',
  },
  {
    id: 'snow-leopard',
    name: 'Himalayan Snow Leopard',
    nameHi: 'हिमालयन स्नो लेपर्ड',
    scientificName: 'Panthera uncia',
    habitat: 'High-Altitude Himalayan & Central Asian Ridges',
    habitatHi: 'ऊंचे हिमालयी और मध्य एशियाई पर्वत शिखर',
    defaultTopic: 'The Ghost of the Mountains Survival Secrets',
    defaultTopicHi: 'पर्वतों के भूत की अनोखी जीवित रहने की कला',
    starterImageUrl: '/src/assets/images/wildlife_snow_leopard_1795616684367.jpg',
  },
  {
    id: 'common-kingfisher',
    name: 'Emerald Kingfisher',
    nameHi: 'नीलकंठ किंगफिशर',
    scientificName: 'Alcedo atthis',
    habitat: 'Clear Forest Streams & Wetlands',
    habitatHi: 'स्वच्छ वन नदियां और आर्द्रभूमि',
    defaultTopic: 'Supersonic Splash-Free Water Dive Physics',
    defaultTopicHi: 'पानी में बिना छींटे उड़ाए गोता लगाने का विज्ञान',
    starterImageUrl: '/src/assets/images/wildlife_kingfisher_1795616681088.jpg',
  },
  {
    id: 'savanna-elephant',
    name: 'African Savanna Elephant',
    nameHi: 'अफ्रीकी सवाना हाथी',
    scientificName: 'Loxodonta africana',
    habitat: 'River Wetlands & Sub-Saharan Savannas',
    habitatHi: 'नदी की आर्द्रभूमि और उप-सहारा सवाना',
    defaultTopic: 'Infrasonic Memory & Matriarchal Migration',
    defaultTopicHi: 'इन्फ्रासोनिक संवाद और मातृसत्तात्मक प्रवास',
    starterImageUrl: '/src/assets/images/wildlife_elephant_herd_1795616681200.jpg',
  },
];
