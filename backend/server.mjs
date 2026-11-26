// server.ts
import "dotenv/config";
import fs5 from "node:fs";
import path5 from "node:path";
import express2 from "express";
import { createServer as createViteServer } from "vite";

// database/db.ts
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// shared/presets.ts
var EXPORT_PRESETS = [
  {
    id: "yt-shorts-1080x1920",
    name: "YouTube Shorts (9:16)",
    platform: "YouTube Shorts",
    width: 1080,
    height: 1920,
    aspectRatio: "9:16",
    fps: 30,
    bitrateKbps: 8e3,
    quality: "high"
  },
  {
    id: "yt-landscape-1920x1080",
    name: "YouTube Documentary (16:9)",
    platform: "YouTube Landscape",
    width: 1920,
    height: 1080,
    aspectRatio: "16:9",
    fps: 30,
    bitrateKbps: 12e3,
    quality: "high"
  },
  {
    id: "ig-reels-1080x1920",
    name: "Instagram Reels (9:16)",
    platform: "Instagram Reels",
    width: 1080,
    height: 1920,
    aspectRatio: "9:16",
    fps: 60,
    bitrateKbps: 1e4,
    quality: "master"
  },
  {
    id: "ig-square-1080x1080",
    name: "Square Documentary (1:1)",
    platform: "Instagram Reels",
    width: 1080,
    height: 1080,
    aspectRatio: "1:1",
    fps: 30,
    bitrateKbps: 9e3,
    quality: "high"
  },
  {
    id: "custom-mp4-720p",
    name: "Fast Draft MP4 (720p)",
    platform: "Custom MP4",
    width: 1280,
    height: 720,
    aspectRatio: "16:9",
    fps: 24,
    bitrateKbps: 4e3,
    quality: "draft"
  }
];
var COLOR_GRADE_PRESETS = [
  {
    name: "Natural Documentary",
    settings: { presetId: "natural", brightness: 0, contrast: 1.05, saturation: 1.08, exposure: 0, warmth: 0, vignette: 0.15 }
  },
  {
    name: "Emerald Jungle",
    settings: { presetId: "emerald-jungle", brightness: -0.03, contrast: 1.16, saturation: 1.24, exposure: 0.02, warmth: -0.1, vignette: 0.3 }
  },
  {
    name: "Alpine Slate",
    settings: { presetId: "alpine-slate", brightness: 0.02, contrast: 1.18, saturation: 0.88, exposure: 0, warmth: -0.25, vignette: 0.25 }
  },
  {
    name: "Golden Savanna",
    settings: { presetId: "golden-savanna", brightness: 0.04, contrast: 1.12, saturation: 1.18, exposure: 0.04, warmth: 0.35, vignette: 0.2 }
  },
  {
    name: "Nocturnal Monochrome",
    settings: { presetId: "nocturnal-mono", brightness: -0.04, contrast: 1.32, saturation: 0.1, exposure: -0.04, warmth: 0, vignette: 0.45 }
  }
];
var STARTER_SPECIES = [
  {
    id: "bengal-tiger",
    name: "Royal Bengal Tiger",
    nameHi: "\u0930\u0949\u092F\u0932 \u092C\u0902\u0917\u093E\u0932 \u091F\u093E\u0907\u0917\u0930",
    scientificName: "Panthera tigris tigris",
    habitat: "Sundarbans & Indian Subcontinent Forests",
    habitatHi: "\u0938\u0941\u0902\u0926\u0930\u092C\u0928 \u0914\u0930 \u092D\u093E\u0930\u0924\u0940\u092F \u0909\u092A\u092E\u0939\u093E\u0926\u094D\u0935\u0940\u092A \u0915\u0947 \u091C\u0902\u0917\u0932",
    defaultTopic: "Silent Ambush & Stripe Camouflage",
    defaultTopicHi: "\u092E\u0942\u0915 \u0936\u093F\u0915\u093E\u0930 \u0924\u0915\u0928\u0940\u0915 \u0914\u0930 \u0927\u093E\u0930\u093F\u092F\u094B\u0902 \u0915\u093E \u091B\u0932\u093E\u0935\u0930\u0923",
    starterImageUrl: "/src/assets/images/wildlife_bengal_tiger_1795616681076.jpg"
  },
  {
    id: "snow-leopard",
    name: "Himalayan Snow Leopard",
    nameHi: "\u0939\u093F\u092E\u093E\u0932\u092F\u0928 \u0938\u094D\u0928\u094B \u0932\u0947\u092A\u0930\u094D\u0921",
    scientificName: "Panthera uncia",
    habitat: "High-Altitude Himalayan & Central Asian Ridges",
    habitatHi: "\u090A\u0902\u091A\u0947 \u0939\u093F\u092E\u093E\u0932\u092F\u0940 \u0914\u0930 \u092E\u0927\u094D\u092F \u090F\u0936\u093F\u092F\u093E\u0908 \u092A\u0930\u094D\u0935\u0924 \u0936\u093F\u0916\u0930",
    defaultTopic: "The Ghost of the Mountains Survival Secrets",
    defaultTopicHi: "\u092A\u0930\u094D\u0935\u0924\u094B\u0902 \u0915\u0947 \u092D\u0942\u0924 \u0915\u0940 \u0905\u0928\u094B\u0916\u0940 \u091C\u0940\u0935\u093F\u0924 \u0930\u0939\u0928\u0947 \u0915\u0940 \u0915\u0932\u093E",
    starterImageUrl: "/src/assets/images/wildlife_snow_leopard_1795616684367.jpg"
  },
  {
    id: "common-kingfisher",
    name: "Emerald Kingfisher",
    nameHi: "\u0928\u0940\u0932\u0915\u0902\u0920 \u0915\u093F\u0902\u0917\u092B\u093F\u0936\u0930",
    scientificName: "Alcedo atthis",
    habitat: "Clear Forest Streams & Wetlands",
    habitatHi: "\u0938\u094D\u0935\u091A\u094D\u091B \u0935\u0928 \u0928\u0926\u093F\u092F\u093E\u0902 \u0914\u0930 \u0906\u0930\u094D\u0926\u094D\u0930\u092D\u0942\u092E\u093F",
    defaultTopic: "Supersonic Splash-Free Water Dive Physics",
    defaultTopicHi: "\u092A\u093E\u0928\u0940 \u092E\u0947\u0902 \u092C\u093F\u0928\u093E \u091B\u0940\u0902\u091F\u0947 \u0909\u0921\u093C\u093E\u090F \u0917\u094B\u0924\u093E \u0932\u0917\u093E\u0928\u0947 \u0915\u093E \u0935\u093F\u091C\u094D\u091E\u093E\u0928",
    starterImageUrl: "/src/assets/images/wildlife_kingfisher_1795616681088.jpg"
  },
  {
    id: "savanna-elephant",
    name: "African Savanna Elephant",
    nameHi: "\u0905\u092B\u094D\u0930\u0940\u0915\u0940 \u0938\u0935\u093E\u0928\u093E \u0939\u093E\u0925\u0940",
    scientificName: "Loxodonta africana",
    habitat: "River Wetlands & Sub-Saharan Savannas",
    habitatHi: "\u0928\u0926\u0940 \u0915\u0940 \u0906\u0930\u094D\u0926\u094D\u0930\u092D\u0942\u092E\u093F \u0914\u0930 \u0909\u092A-\u0938\u0939\u093E\u0930\u093E \u0938\u0935\u093E\u0928\u093E",
    defaultTopic: "Infrasonic Memory & Matriarchal Migration",
    defaultTopicHi: "\u0907\u0928\u094D\u092B\u094D\u0930\u093E\u0938\u094B\u0928\u093F\u0915 \u0938\u0902\u0935\u093E\u0926 \u0914\u0930 \u092E\u093E\u0924\u0943\u0938\u0924\u094D\u0924\u093E\u0924\u094D\u092E\u0915 \u092A\u094D\u0930\u0935\u093E\u0938",
    starterImageUrl: "/src/assets/images/wildlife_elephant_herd_1795616681200.jpg"
  }
];

// shared/wildlifeEngine.ts
var SPECIES_KNOWLEDGE = {
  "Royal Bengal Tiger": {
    hookEn: "What looks like bright orange to human eyes is invisible emerald camouflage to a Bengal tiger\u2019s prey.",
    hookHi: "\u091C\u094B \u0928\u093E\u0930\u0902\u0917\u0940 \u0930\u0902\u0917 \u0939\u092E\u0947\u0902 \u091A\u092E\u0915\u0926\u093E\u0930 \u0926\u093F\u0916\u0924\u093E \u0939\u0948, \u0935\u0939\u0940 \u091C\u0902\u0917\u0932 \u0915\u0947 \u0939\u093F\u0930\u0923 \u0915\u0940 \u0906\u0902\u0916\u094B\u0902 \u0915\u0947 \u0932\u093F\u090F \u092C\u093F\u0932\u094D\u0915\u0941\u0932 \u0905\u0926\u0943\u0936\u094D\u092F \u091B\u0932\u093E\u0935\u0930\u0923 \u092C\u0928 \u091C\u093E\u0924\u093E \u0939\u0948\u0964",
    factsEn: [
      "A Royal Bengal tiger\u2019s stripe pattern is as unique as a human fingerprint, extending even onto its skin.",
      "Deer are dichromatic and perceive orange wavelengths as green, blending the tiger directly into tall grass.",
      "Bengal tigers can leap horizontally up to 10 meters and drag prey heavier than their own body weight into cover.",
      "Soft padded paws absorb acoustic vibration, letting a 220-kilogram predator stalk within 15 meters unheard."
    ],
    factsHi: [
      "\u0930\u0949\u092F\u0932 \u092C\u0902\u0917\u093E\u0932 \u091F\u093E\u0907\u0917\u0930 \u0915\u0940 \u0927\u093E\u0930\u093F\u092F\u094B\u0902 \u0915\u093E \u092A\u0948\u091F\u0930\u094D\u0928 \u0907\u0902\u0938\u093E\u0928\u0940 \u092B\u093F\u0902\u0917\u0930\u092A\u094D\u0930\u093F\u0902\u091F \u0915\u0940 \u0924\u0930\u0939 \u0905\u0928\u0942\u0920\u093E \u0939\u094B\u0924\u093E \u0939\u0948 \u0914\u0930 \u092F\u0939 \u0909\u0928\u0915\u0940 \u0924\u094D\u0935\u091A\u093E \u092A\u0930 \u092D\u0940 \u091B\u092A\u093E \u0939\u094B\u0924\u093E \u0939\u0948\u0964",
      "\u0939\u093F\u0930\u0923 \u0932\u093E\u0932-\u0928\u093E\u0930\u0902\u0917\u0940 \u0930\u0902\u0917 \u0928\u0939\u0940\u0902 \u0926\u0947\u0916 \u092A\u093E\u0924\u0947; \u0909\u0928\u094D\u0939\u0947\u0902 \u092C\u093E\u0918 \u0915\u093E \u0928\u093E\u0930\u0902\u0917\u0940 \u0936\u0930\u0940\u0930 \u0918\u0928\u0940 \u0939\u0930\u0940 \u0918\u093E\u0938 \u092E\u0947\u0902 \u092A\u0942\u0930\u0940 \u0924\u0930\u0939 \u092E\u093F\u0932\u093E \u0939\u0941\u0906 \u0926\u093F\u0916\u093E\u0908 \u0926\u0947\u0924\u093E \u0939\u0948\u0964",
      "\u092C\u0902\u0917\u093E\u0932 \u091F\u093E\u0907\u0917\u0930 \u090F\u0915 \u091B\u0932\u093E\u0902\u0917 \u092E\u0947\u0902 10 \u092E\u0940\u091F\u0930 \u0924\u0915 \u0915\u0940 \u0926\u0942\u0930\u0940 \u0924\u092F \u0915\u0930 \u0938\u0915\u0924\u093E \u0939\u0948 \u0914\u0930 \u0905\u092A\u0928\u0947 \u0935\u091C\u0928 \u0938\u0947 \u092D\u093E\u0930\u0940 \u0936\u093F\u0915\u093E\u0930 \u0915\u094B \u0916\u0940\u0902\u091A \u0938\u0915\u0924\u093E \u0939\u0948\u0964",
      "\u0909\u0928\u0915\u0947 \u0917\u0926\u094D\u0926\u0947\u0926\u093E\u0930 \u092A\u0902\u091C\u0947 \u0915\u0926\u092E\u094B\u0902 \u0915\u0940 \u0906\u0939\u091F \u0915\u094B \u092A\u0942\u0930\u0940 \u0924\u0930\u0939 \u0938\u094B\u0916 \u0932\u0947\u0924\u0947 \u0939\u0948\u0902, \u091C\u093F\u0938\u0938\u0947 220 \u0915\u093F\u0932\u094B \u0915\u093E \u0936\u093F\u0915\u093E\u0930\u0940 \u092D\u0940 15 \u092E\u0940\u091F\u0930 \u092A\u093E\u0938 \u0906\u0915\u0930 \u0905\u0926\u0943\u0936\u094D\u092F \u0930\u0939\u0924\u093E \u0939\u0948\u0964"
    ],
    sfx: ["Deep bamboo wind ambience", "Soft twig snap & low tiger breath", "Sub-bass documentary impact", "Dawn forest birdsong"]
  },
  "Himalayan Snow Leopard": {
    hookEn: "At 4,500 meters where oxygen thins and cliffs turn vertical, one predator moves without leaving a sound.",
    hookHi: "4,500 \u092E\u0940\u091F\u0930 \u0915\u0940 \u090A\u0902\u091A\u093E\u0908 \u092A\u0930 \u091C\u0939\u093E\u0902 \u0911\u0915\u094D\u0938\u0940\u091C\u0928 \u0915\u092E \u0914\u0930 \u091A\u091F\u094D\u091F\u093E\u0928\u0947\u0902 \u0916\u0921\u093C\u0940 \u0939\u094B\u0924\u0940 \u0939\u0948\u0902, \u0935\u0939\u093E\u0902 \u090F\u0915 \u0936\u093F\u0915\u093E\u0930\u0940 \u092C\u093F\u0928\u093E \u0906\u0935\u093E\u091C \u0915\u0947 \u0930\u093E\u091C \u0915\u0930\u0924\u093E \u0939\u0948\u0964",
    factsEn: [
      "Snow leopards cannot roar because their vocal folds lack the fibro-elastic ligament found in lions and tigers.",
      "Their oversized fur-lined paws act as natural snowshoes, distributing weight over loose alpine powder.",
      "A snow leopard\u2019s tail can match its body length, acting as both a high-speed rudder and an insulating blanket.",
      "Enlarged nasal cavities warm freezing mountain air before it reaches the lungs during high-speed cliff pursuits."
    ],
    factsHi: [
      "\u0938\u094D\u0928\u094B \u0932\u0947\u092A\u0930\u094D\u0921 \u0926\u0939\u093E\u0921\u093C \u0928\u0939\u0940\u0902 \u0938\u0915\u0924\u0947 \u0915\u094D\u092F\u094B\u0902\u0915\u093F \u0909\u0928\u0915\u0947 \u0935\u094B\u0915\u0932 \u0915\u0949\u0930\u094D\u0921 \u092E\u0947\u0902 \u0936\u0947\u0930 \u0914\u0930 \u092C\u093E\u0918 \u091C\u0948\u0938\u093E \u0932\u093F\u0917\u093E\u092E\u0947\u0902\u091F \u0928\u0939\u0940\u0902 \u0939\u094B\u0924\u093E\u0964",
      "\u0909\u0928\u0915\u0947 \u092C\u0921\u093C\u0947 \u0914\u0930 \u0930\u094B\u090F\u0902\u0926\u093E\u0930 \u092A\u0902\u091C\u0947 \u092A\u094D\u0930\u093E\u0915\u0943\u0924\u093F\u0915 \u0938\u094D\u0928\u094B-\u0936\u0942 \u0915\u0940 \u0924\u0930\u0939 \u0915\u093E\u092E \u0915\u0930\u0924\u0947 \u0939\u0948\u0902, \u091C\u093F\u0938\u0938\u0947 \u0935\u0947 \u0917\u0939\u0930\u0940 \u092C\u0930\u094D\u092B \u092E\u0947\u0902 \u0928\u0939\u0940\u0902 \u0927\u0902\u0938\u0924\u0947\u0964",
      "\u0909\u0928\u0915\u0940 \u0932\u0902\u092C\u0940 \u0914\u0930 \u0918\u0928\u0940 \u092A\u0942\u0902\u091B \u0926\u094C\u0921\u093C\u0924\u0947 \u0938\u092E\u092F \u0938\u0902\u0924\u0941\u0932\u0928 \u092C\u0928\u093E\u0924\u0940 \u0939\u0948 \u0914\u0930 \u0938\u094B\u0924\u0947 \u0938\u092E\u092F \u091A\u0947\u0939\u0930\u0947 \u0915\u094B \u0920\u0902\u0921 \u0938\u0947 \u092C\u091A\u093E\u0928\u0947 \u0935\u093E\u0932\u093E \u0915\u0902\u092C\u0932 \u092C\u0928 \u091C\u093E\u0924\u0940 \u0939\u0948\u0964",
      "\u0909\u0928\u0915\u0940 \u091A\u094C\u0921\u093C\u0940 \u0928\u093E\u0938\u093F\u0915\u093E \u0917\u0941\u0939\u093E \u092C\u0930\u094D\u092B\u0940\u0932\u0940 \u0939\u0935\u093E \u0915\u094B \u092B\u0947\u092B\u0921\u093C\u094B\u0902 \u0924\u0915 \u092A\u0939\u0941\u0902\u091A\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 \u0939\u0940 \u0917\u0930\u094D\u092E \u0915\u0930 \u0926\u0947\u0924\u0940 \u0939\u0948\u0964"
    ],
    sfx: ["High-altitude alpine wind", "Crystalline snow crunch", "Tense string riser", "Distant mountain echo"]
  },
  "Emerald Kingfisher": {
    hookEn: "Before a bullet train could cut air without a shockwave, an emerald bird solved the same physics in river water.",
    hookHi: "\u092C\u0941\u0932\u0947\u091F \u091F\u094D\u0930\u0947\u0928 \u0915\u0947 \u0936\u0949\u0915\u0935\u0947\u0935 \u0930\u0939\u093F\u0924 \u0921\u093F\u091C\u093E\u0907\u0928 \u0938\u0947 \u0932\u093E\u0916\u094B\u0902 \u0938\u093E\u0932 \u092A\u0939\u0932\u0947, \u090F\u0915 \u091B\u094B\u091F\u0947 \u0938\u0947 \u0915\u093F\u0902\u0917\u092B\u093F\u0936\u0930 \u092A\u0915\u094D\u0937\u0940 \u0928\u0947 \u092A\u093E\u0928\u0940 \u092E\u0947\u0902 \u0917\u094B\u0924\u0947 \u0915\u093E \u092F\u0939 \u0935\u093F\u091C\u094D\u091E\u093E\u0928 \u0938\u0941\u0932\u091D\u093E \u0932\u093F\u092F\u093E \u0925\u093E\u0964",
    factsEn: [
      "The kingfisher\u2019s wedge-shaped beak parts water molecules smoothly, preventing splash ripples that would warn fish.",
      "Japanese Shinkansen engineers redesigned the 500-series bullet train nose after studying the kingfisher\u2019s bill.",
      "Specialized nictitating membranes close over its eyes at impact, shifting refraction for crisp underwater vision.",
      "A kingfisher compensates automatically for light refraction angle before leaving its mossy branch."
    ],
    factsHi: [
      "\u0915\u093F\u0902\u0917\u092B\u093F\u0936\u0930 \u0915\u0940 \u0915\u0940\u0932 \u091C\u0948\u0938\u0940 \u091A\u094B\u0902\u091A \u092A\u093E\u0928\u0940 \u0915\u0940 \u0938\u0924\u0939 \u0915\u094B \u092C\u093F\u0928\u093E \u091B\u0940\u0902\u091F\u0947 \u0909\u0921\u093C\u093E\u090F \u091A\u0940\u0930\u0924\u0940 \u0939\u0948, \u091C\u093F\u0938\u0938\u0947 \u092E\u091B\u0932\u093F\u092F\u094B\u0902 \u0915\u094B \u0916\u0924\u0930\u093E \u092E\u0939\u0938\u0942\u0938 \u0928\u0939\u0940\u0902 \u0939\u094B\u0924\u093E\u0964",
      "\u091C\u093E\u092A\u093E\u0928 \u0915\u0940 \u0936\u093F\u0902\u0915\u093E\u0928\u0938\u0947\u0928 \u092C\u0941\u0932\u0947\u091F \u091F\u094D\u0930\u0947\u0928 \u0915\u0940 \u0928\u093E\u0915 \u0915\u093E \u0921\u093F\u091C\u093E\u0907\u0928 \u0907\u0938\u0940 \u092A\u0915\u094D\u0937\u0940 \u0915\u0940 \u091A\u094B\u0902\u091A \u0938\u0947 \u092A\u094D\u0930\u0947\u0930\u093F\u0924 \u0939\u094B\u0915\u0930 \u092C\u0928\u093E\u092F\u093E \u0917\u092F\u093E \u0925\u093E\u0964",
      "\u092A\u093E\u0928\u0940 \u092E\u0947\u0902 \u0918\u0941\u0938\u0924\u0947 \u0939\u0940 \u0907\u0938\u0915\u0940 \u0906\u0902\u0916\u094B\u0902 \u092A\u0930 \u090F\u0915 \u092A\u093E\u0930\u0926\u0930\u094D\u0936\u0940 \u091D\u093F\u0932\u094D\u0932\u0940 \u0906 \u091C\u093E\u0924\u0940 \u0939\u0948 \u091C\u094B \u092A\u093E\u0928\u0940 \u0915\u0947 \u0905\u0902\u0926\u0930 \u0938\u093E\u092B \u0926\u0947\u0916\u0928\u0947 \u092E\u0947\u0902 \u092E\u0926\u0926 \u0915\u0930\u0924\u0940 \u0939\u0948\u0964",
      "\u092F\u0939 \u092A\u0915\u094D\u0937\u0940 \u091B\u0932\u093E\u0902\u0917 \u0932\u0917\u093E\u0928\u0947 \u0938\u0947 \u092A\u0939\u0932\u0947 \u0939\u0940 \u092A\u093E\u0928\u0940 \u092E\u0947\u0902 \u092A\u094D\u0930\u0915\u093E\u0936 \u0915\u0947 \u0905\u092A\u0935\u0930\u094D\u0924\u0928 \u0915\u094B\u0923 \u0915\u093E \u0938\u091F\u0940\u0915 \u0939\u093F\u0938\u093E\u092C \u0932\u0917\u093E \u0932\u0947\u0924\u093E \u0939\u0948\u0964"
    ],
    sfx: ["Gentle forest stream flow", "Crisp wingbeat flutter", "Clean underwater plunge", "Morning river mist chime"]
  },
  "African Savanna Elephant": {
    hookEn: "Across ten kilometers of silent twilight wetland, an elephant herd communicates through vibrations beneath their feet.",
    hookHi: "\u0917\u094B\u0927\u0942\u0932\u093F \u0915\u0947 \u0936\u093E\u0902\u0924 \u0926\u0932\u0926\u0932 \u092E\u0947\u0902 \u0926\u0938 \u0915\u093F\u0932\u094B\u092E\u0940\u091F\u0930 \u0926\u0942\u0930 \u0938\u0947 \u092D\u0940 \u0939\u093E\u0925\u093F\u092F\u094B\u0902 \u0915\u093E \u091D\u0941\u0902\u0921 \u0905\u092A\u0928\u0947 \u092A\u0948\u0930\u094B\u0902 \u0915\u0947 \u0928\u0940\u091A\u0947 \u0915\u0940 \u0924\u0930\u0902\u0917\u094B\u0902 \u0938\u0947 \u092C\u093E\u0924 \u0915\u0930\u0924\u093E \u0939\u0948\u0964",
    factsEn: [
      "Elephants generate infrasonic rumbles below 20 Hz that travel through both air and seismic ground layers.",
      "Sensitive Pacinian corpuscles inside their footpads detect distant herd calls and approaching seasonal storms.",
      "Matriarchs retain decades-long mental maps of hidden waterholes during multi-year droughts.",
      "An elephant\u2019s trunk houses over 40,000 individual muscles capable of lifting 300 kg or picking up a single blade of grass."
    ],
    factsHi: [
      "\u0939\u093E\u0925\u0940 20 \u0939\u0930\u094D\u091F\u094D\u091C \u0938\u0947 \u0915\u092E \u0915\u0940 \u0907\u0928\u094D\u092B\u094D\u0930\u093E\u0938\u094B\u0928\u093F\u0915 \u0906\u0935\u093E\u091C\u0947\u0902 \u0928\u093F\u0915\u093E\u0932\u0924\u0947 \u0939\u0948\u0902 \u091C\u094B \u0939\u0935\u093E \u0914\u0930 \u091C\u092E\u0940\u0928 \u0926\u094B\u0928\u094B\u0902 \u0915\u0947 \u091C\u0930\u093F\u090F \u0915\u0908 \u0915\u093F\u0932\u094B\u092E\u0940\u091F\u0930 \u0924\u0915 \u091C\u093E\u0924\u0940 \u0939\u0948\u0902\u0964",
      "\u0909\u0928\u0915\u0947 \u092A\u0948\u0930\u094B\u0902 \u0915\u0947 \u0924\u0932\u0935\u094B\u0902 \u092E\u0947\u0902 \u092E\u094C\u091C\u0942\u0926 \u0938\u0902\u0935\u0947\u0926\u0928\u0936\u0940\u0932 \u0915\u094B\u0936\u093F\u0915\u093E\u090F\u0902 \u0926\u0942\u0930 \u0915\u0947 \u091D\u0941\u0902\u0921 \u0915\u0947 \u0938\u0902\u0926\u0947\u0936 \u0914\u0930 \u092C\u093E\u0930\u093F\u0936 \u0915\u0947 \u0924\u0942\u092B\u093E\u0928 \u0915\u094B \u092D\u093E\u0902\u092A \u0932\u0947\u0924\u0940 \u0939\u0948\u0902\u0964",
      "\u091D\u0941\u0902\u0921 \u0915\u0940 \u092E\u0941\u0916\u093F\u092F\u093E \u092E\u093E\u0926\u093E \u0939\u093E\u0925\u0940 \u0926\u0936\u0915\u094B\u0902 \u092A\u0941\u0930\u093E\u0928\u0947 \u0938\u0942\u0916\u0947 \u0915\u0947 \u0930\u093E\u0938\u094D\u0924\u094B\u0902 \u0914\u0930 \u091B\u093F\u092A\u0947 \u0939\u0941\u090F \u091C\u0932 \u0938\u094D\u0930\u094B\u0924\u094B\u0902 \u0915\u0940 \u092F\u093E\u0926 \u0938\u0902\u091C\u094B\u090F \u0930\u0916\u0924\u0940 \u0939\u0948\u0964",
      "\u0939\u093E\u0925\u0940 \u0915\u0940 \u0938\u0942\u0902\u0921 \u092E\u0947\u0902 40,000 \u0938\u0947 \u0905\u0927\u093F\u0915 \u092E\u093E\u0902\u0938\u092A\u0947\u0936\u093F\u092F\u093E\u0902 \u0939\u094B\u0924\u0940 \u0939\u0948\u0902 \u091C\u094B 300 \u0915\u093F\u0932\u094B \u0935\u091C\u0928 \u0909\u0920\u093E \u0938\u0915\u0924\u0940 \u0939\u0948\u0902 \u0914\u0930 \u090F\u0915 \u0924\u093F\u0928\u0915\u093E \u092D\u0940 \u092A\u0915\u0921\u093C \u0938\u0915\u0924\u0940 \u0939\u0948\u0902\u0964"
    ],
    sfx: ["Low seismic rumble", "Wetland water wading splash", "Warm twilight cicadas", "Deep documentary cello swell"]
  }
};
function generateOfflineWildlifeContent(params) {
  const species = params.species.trim() || "Royal Bengal Tiger";
  const topic = params.topic.trim() || "Wild Survival Instincts";
  const language = params.language;
  const knowledge = SPECIES_KNOWLEDGE[species];
  const hook = knowledge ? language === "hi" ? knowledge.hookHi : knowledge.hookEn : language === "hi" ? `${species} \u0915\u0940 \u0926\u0941\u0928\u093F\u092F\u093E \u092E\u0947\u0902 \u0939\u0930 \u0938\u0947\u0915\u0902\u0921 \u091C\u0940\u0935\u0928 \u0914\u0930 \u0905\u0938\u094D\u0924\u093F\u0924\u094D\u0935 \u0915\u0940 \u090F\u0915 \u0905\u0928\u0915\u0939\u0940 \u0915\u0939\u093E\u0928\u0940 \u091B\u093F\u092A\u0940 \u0939\u0948 \u2014 \u0906\u0907\u090F \u091C\u093E\u0928\u0947\u0902 ${topic} \u0915\u093E \u0930\u0939\u0938\u094D\u092F\u0964` : `In the hidden corridors of the wild, ${species} has mastered an extraordinary evolutionary edge: ${topic}.`;
  const facts = knowledge ? language === "hi" ? knowledge.factsHi : knowledge.factsEn : language === "hi" ? [
    `${species} \u0905\u092A\u0928\u0947 \u092A\u094D\u0930\u093E\u0915\u0943\u0924\u093F\u0915 \u0906\u0935\u093E\u0938 \u092E\u0947\u0902 \u0938\u0902\u0924\u0941\u0932\u0928 \u092C\u0928\u093E\u090F \u0930\u0916\u0928\u0947 \u0935\u093E\u0932\u0940 \u090F\u0915 \u092A\u094D\u0930\u092E\u0941\u0916 \u092A\u094D\u0930\u091C\u093E\u0924\u093F \u0939\u0948\u0964`,
    `${topic} \u0915\u0947 \u092A\u0940\u091B\u0947 \u0932\u093E\u0916\u094B\u0902 \u0935\u0930\u094D\u0937\u094B\u0902 \u0915\u093E \u092A\u094D\u0930\u093E\u0915\u0943\u0924\u093F\u0915 \u0935\u093F\u0915\u093E\u0938 \u0914\u0930 \u0938\u091F\u0940\u0915 \u0905\u0928\u0941\u0915\u0942\u0932\u0928 \u0915\u093E\u092E \u0915\u0930\u0924\u093E \u0939\u0948\u0964`,
    `\u0936\u093F\u0915\u093E\u0930 \u0914\u0930 \u0938\u0941\u0930\u0915\u094D\u0937\u093E \u0926\u094B\u0928\u094B\u0902 \u0915\u0947 \u0932\u093F\u090F ${species} \u0905\u092A\u0928\u0940 \u0938\u0902\u0935\u0947\u0926\u0940 \u0915\u094D\u0937\u092E\u0924\u093E\u0913\u0902 \u092A\u0930 \u0928\u093F\u0930\u094D\u092D\u0930 \u0930\u0939\u0924\u093E \u0939\u0948\u0964`,
    `\u091C\u0932\u0935\u093E\u092F\u0941 \u0914\u0930 \u0906\u0935\u093E\u0938 \u0938\u0902\u0930\u0915\u094D\u0937\u0923 ${species} \u0915\u0947 \u092D\u0935\u093F\u0937\u094D\u092F \u0915\u0947 \u0932\u093F\u090F \u0905\u0924\u094D\u092F\u0902\u0924 \u092E\u0939\u0924\u094D\u0935\u092A\u0942\u0930\u094D\u0923 \u0939\u0948\u0964`
  ] : [
    `${species} serves as a keystone indicator of ecosystem balance within its native habitat.`,
    `Millions of years of adaptation shaped how ${species} executes ${topic} with minimal energy loss.`,
    `Specialized sensory anatomy lets ${species} detect subtle environmental shifts long before predators or prey react.`,
    `Protecting unbroken wildlife corridors remains critical for long-term ${species} genetic diversity.`
  ];
  const sfxList = knowledge?.sfx ?? [
    "Natural habitat wind ambience",
    "Subtle foliage movement",
    "Documentary low-end pulse",
    "Atmospheric closing chord"
  ];
  const matchedSpecies = STARTER_SPECIES.find(
    (s) => s.name.toLowerCase() === species.toLowerCase() || s.nameHi === species
  );
  const sceneTitlesEn = [
    "01. Opening Hook & Habitat Reveal",
    "02. Sensory Anatomy Breakdown",
    "03. Behavioral Climax in Motion",
    "04. Ecological Legacy & Call to Protect",
    "05. Conservation Horizon & Closing Note",
    "06. Wild Future Epilogue"
  ];
  const sceneTitlesHi = [
    "01. \u0936\u0941\u0930\u0941\u0906\u0924\u0940 \u0939\u0941\u0915 \u0914\u0930 \u0906\u0935\u093E\u0938 \u092A\u0930\u093F\u091A\u092F",
    "02. \u0905\u0928\u094B\u0916\u0940 \u0936\u093E\u0930\u0940\u0930\u093F\u0915 \u0938\u0902\u0930\u091A\u0928\u093E",
    "03. \u0936\u093F\u0915\u093E\u0930 \u0914\u0930 \u0935\u094D\u092F\u0935\u0939\u093E\u0930 \u0915\u093E \u0930\u094B\u092E\u093E\u0902\u091A",
    "04. \u092A\u093E\u0930\u093F\u0938\u094D\u0925\u093F\u0924\u093F\u0915 \u092E\u0939\u0924\u094D\u0935 \u0914\u0930 \u0938\u0902\u0930\u0915\u094D\u0937\u0923",
    "05. \u0938\u0902\u0930\u0915\u094D\u0937\u0923 \u0938\u0902\u0926\u0947\u0936 \u0914\u0930 \u0928\u093F\u0937\u094D\u0915\u0930\u094D\u0937",
    "06. \u092A\u094D\u0930\u0915\u0943\u0924\u093F \u0915\u093E \u092D\u0935\u093F\u0937\u094D\u092F"
  ];
  const motions = [
    "ken_burns_in",
    "pan_right",
    "ken_burns_out",
    "pan_left"
  ];
  const count = Math.min(6, Math.max(3, params.sceneCount ?? 4));
  const targetDur = params.targetDurationSec ?? 30;
  const baseSceneDur = Number((targetDur / count).toFixed(1));
  const scenes = Array.from({ length: count }).map((_, idx) => {
    const fact = facts[idx % facts.length];
    const narration = idx === 0 ? `${hook} ${fact}` : fact;
    const isLast = idx === count - 1;
    const dur = isLast ? Number(Math.max(3, targetDur - baseSceneDur * (count - 1)).toFixed(1)) : baseSceneDur;
    return {
      sceneNumber: idx + 1,
      title: (language === "hi" ? sceneTitlesHi : sceneTitlesEn)[idx] ?? `Scene ${idx + 1}`,
      visualPrompt: `Cinematic wildlife documentary frame of ${species} showcasing ${topic}, scene ${idx + 1}, natural atmospheric lighting, 400mm telephoto lens.`,
      narration,
      durationSec: dur,
      sfxCue: sfxList[idx % sfxList.length],
      cameraMotion: motions[idx % motions.length],
      suggestedMediaId: matchedSpecies?.id
    };
  });
  const subtitles = [];
  let cursor = 0;
  scenes.forEach((scene, idx) => {
    subtitles.push({
      id: `sub-${idx + 1}`,
      startSec: Number(cursor.toFixed(2)),
      endSec: Number((cursor + scene.durationSec).toFixed(2)),
      text: scene.narration
    });
    cursor += scene.durationSec;
  });
  const documentaryScript = scenes.map((s) => `[${s.title} \u2014 ${s.durationSec}s]
Visual: ${s.visualPrompt}
Narration: ${s.narration}
SFX: ${s.sfxCue}`).join("\n\n");
  const voiceoverScript = scenes.map((s) => s.narration).join(" ");
  const cleanTagSpecies = species.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const seoTitle = language === "hi" ? `${species} \u0915\u093E \u0905\u0926\u094D\u092D\u0941\u0924 \u0930\u0939\u0938\u094D\u092F | ${topic} | Animal Byte AI \u0921\u0949\u0915\u094D\u092F\u0942\u092E\u0947\u0902\u091F\u094D\u0930\u0940` : `How the ${species} Masters ${topic} | Wildlife Documentary Short`;
  const seoDescription = language === "hi" ? `${species} \u0938\u0947 \u091C\u0941\u0921\u093C\u0947 \u0939\u0948\u0930\u093E\u0928 \u0915\u0930\u0928\u0947 \u0935\u093E\u0932\u0947 \u0924\u0925\u094D\u092F \u0914\u0930 ${topic} \u0915\u093E \u0935\u0948\u091C\u094D\u091E\u093E\u0928\u093F\u0915 \u0935\u093F\u0936\u094D\u0932\u0947\u0937\u0923\u0964 \u092A\u0942\u0930\u0940 \u0935\u093E\u0907\u0932\u094D\u0921\u0932\u093E\u0907\u092B \u0921\u0949\u0915\u094D\u092F\u0942\u092E\u0947\u0902\u091F\u094D\u0930\u0940 \u0926\u0947\u0916\u0947\u0902 \u0914\u0930 \u092A\u094D\u0930\u0915\u0943\u0924\u093F \u0938\u0902\u0930\u0915\u094D\u0937\u0923 \u0938\u0947 \u091C\u0941\u0921\u093C\u0947\u0902\u0964

\u0905\u0927\u094D\u092F\u093E\u092F:
${scenes.map((s, i) => `00:${String(i * 6).padStart(2, "0")} ${s.title}`).join("\n")}` : `Discover how the ${species} evolved to master ${topic}. Produced with Animal Byte AI Creator Studio.

Chapters:
${scenes.map((s, i) => `00:${String(i * 6).padStart(2, "0")} ${s.title}`).join("\n")}`;
  return {
    engine: "offline-template",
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
    tags: [species, topic, "wildlife documentary", "animal facts", "nature shorts", "conservation"],
    hashtags: [`#${cleanTagSpecies || "wildlife"}`, "#wildlifedocumentary", "#animalfacts", "#nature", "#shorts"],
    thumbnailConcept: `Extreme telephoto close-up of ${species} emerging from dark emerald shadows with crisp rim light and bold 3-word contrast title: "${topic.split(" ").slice(0, 3).join(" ").toUpperCase()}"`,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function assembleTimelineFromContent(params) {
  const visualAssets = params.mediaAssets.filter((m) => m.type === "image" || m.type === "video");
  const audioAssets = params.mediaAssets.filter((m) => m.type === "audio");
  const videoClips = [];
  const textClips = [];
  let currentSec = 0;
  params.content.scenes.forEach((scene, index) => {
    const asset = visualAssets.find(
      (a) => a.name.toLowerCase().includes(params.content.species.split(" ").pop()?.toLowerCase() ?? "")
    ) ?? visualAssets[index % Math.max(1, visualAssets.length)];
    videoClips.push({
      id: `v1-clip-${index + 1}`,
      trackId: "track-v1",
      trackType: "video",
      mediaAssetId: asset?.id,
      mediaUrl: asset?.url,
      label: scene.title,
      startSec: currentSec,
      durationSec: scene.durationSec,
      trimStartSec: 0,
      volume: 1,
      speed: 1,
      opacity: 1,
      transition: index === 0 ? "cut" : "crossfade",
      transitionDurationSec: 0.6,
      keyframe: scene.cameraMotion,
      cropMode: params.aspectRatio === "9:16" ? "cover" : "cover"
    });
    textClips.push({
      id: `t1-clip-${index + 1}`,
      trackId: "track-t1",
      trackType: "text",
      label: `Subtitle ${index + 1}`,
      startSec: currentSec,
      durationSec: scene.durationSec,
      trimStartSec: 0,
      volume: 1,
      speed: 1,
      opacity: 1,
      transition: "cut",
      transitionDurationSec: 0,
      keyframe: "none",
      cropMode: "cover",
      textContent: scene.narration,
      textPosition: "bottom",
      textSize: params.aspectRatio === "9:16" ? 38 : 32,
      textColor: "#F1F5F2"
    });
    currentSec += scene.durationSec;
  });
  const musicClips = [];
  if (audioAssets.length > 0 && currentSec > 0) {
    const bed = audioAssets[0];
    musicClips.push({
      id: "a2-music-1",
      trackId: "track-a2",
      trackType: "music",
      mediaAssetId: bed.id,
      mediaUrl: bed.url,
      label: bed.name,
      startSec: 0,
      durationSec: currentSec,
      trimStartSec: 0,
      volume: 0.35,
      speed: 1,
      opacity: 1,
      transition: "crossfade",
      transitionDurationSec: 1,
      keyframe: "none",
      cropMode: "cover"
    });
  }
  const tracks = [
    { id: "track-v1", name: "V1 Main Video", type: "video", muted: false, locked: false, volume: 1, clips: videoClips },
    { id: "track-v2", name: "V2 B-Roll / Overlay", type: "overlay", muted: false, locked: false, volume: 1, clips: [] },
    { id: "track-a1", name: "A1 Voiceover", type: "audio", muted: false, locked: false, volume: 1, clips: [] },
    { id: "track-a2", name: "A2 Music & SFX", type: "music", muted: false, locked: false, volume: 0.5, clips: musicClips },
    { id: "track-t1", name: "T1 Subtitles & Titles", type: "text", muted: false, locked: false, volume: 1, clips: textClips }
  ];
  return {
    tracks,
    totalDurationSec: currentSec
  };
}
function timelineToSrt(tracks) {
  const textTrack = tracks.find((t) => t.type === "text");
  if (!textTrack || textTrack.clips.length === 0) return "";
  const sorted = [...textTrack.clips].sort((a, b) => a.startSec - b.startSec);
  const fmtSrt = (sec) => {
    const ms = Math.round((sec - Math.floor(sec)) * 1e3);
    const totalSec = Math.floor(sec);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor(totalSec % 3600 / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
  };
  return sorted.filter((c) => (c.textContent ?? "").trim().length > 0).map((clip, i) => `${i + 1}
${fmtSrt(clip.startSec)} --> ${fmtSrt(clip.startSec + clip.durationSec)}
${clip.textContent?.trim()}
`).join("\n");
}

// database/db.ts
var ROOT_DIR = process.env.ANIMAL_BYTE_APP_DIR || process.cwd();
var DATA_BASE_DIR = process.env.ANIMAL_BYTE_DATA_DIR || ROOT_DIR;
var DB_DIR = path.resolve(DATA_BASE_DIR, "database");
var DB_PATH = path.resolve(DB_DIR, "animal_byte.db");
var STORAGE_DIR = path.resolve(DATA_BASE_DIR, "storage");
var UPLOADS_DIR = path.resolve(STORAGE_DIR, "uploads");
var EXPORTS_DIR = path.resolve(STORAGE_DIR, "exports");
var STARTER_AUDIO_DIR = path.resolve(STORAGE_DIR, "starter_audio");
fs.mkdirSync(DB_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(EXPORTS_DIR, { recursive: true });
fs.mkdirSync(STARTER_AUDIO_DIR, { recursive: true });
var db = new DatabaseSync(DB_PATH);
function initDatabase() {
  const schemaCandidates = [
    path.resolve(ROOT_DIR, "database", "schema.sql"),
    path.resolve(DB_DIR, "schema.sql")
  ];
  const schemaPath = schemaCandidates.find((p) => fs.existsSync(p)) ?? schemaCandidates[0];
  const schemaSql = fs.readFileSync(schemaPath, "utf-8");
  db.exec(schemaSql);
  ensureColumn("projects", "version", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn("projects", "sync_origin", "TEXT NOT NULL DEFAULT 'cloud'");
  ensureColumn("calendar_entries", "version", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn("calendar_entries", "updated_at", "TEXT");
  ensureStarterAudioFiles();
}
function ensureColumn(tableName, colName, definition) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === colName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${definition}`);
  }
}
function ensureStarterAudioFiles() {
  const forestBed = path.resolve(STARTER_AUDIO_DIR, "forest_dawn_ambience.mp3");
  if (!fs.existsSync(forestBed)) {
    spawnSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anoisesrc=color=pink:amplitude=0.03:duration=35,lowpass=f=420,aecho=0.8:0.88:60:0.4",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "128k",
        forestBed
      ],
      { stdio: "ignore" }
    );
  }
  const alpineBed = path.resolve(STARTER_AUDIO_DIR, "alpine_wind_bed.mp3");
  if (!fs.existsSync(alpineBed)) {
    spawnSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anoisesrc=color=brown:amplitude=0.04:duration=35,bandpass=f=320:width_type=h:w=220",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "128k",
        alpineBed
      ],
      { stdio: "ignore" }
    );
  }
}
function seedUserWorkspace(userId) {
  const existing = db.prepare("SELECT COUNT(*) as cnt FROM media_assets WHERE user_id = ?").get(userId);
  if (existing.cnt > 0) return;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const starterImages = [
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: "Bengal Tiger Dawn Jungle.jpg",
      filePath: path.resolve(ROOT_DIR, "src/assets/images/wildlife_bengal_tiger_1795616681076.jpg"),
      url: "/src/assets/images/wildlife_bengal_tiger_1795616681076.jpg",
      w: 1920,
      h: 1080
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: "Himalayan Snow Leopard Ridge.jpg",
      filePath: path.resolve(ROOT_DIR, "src/assets/images/wildlife_snow_leopard_1795616684367.jpg"),
      url: "/src/assets/images/wildlife_snow_leopard_1795616684367.jpg",
      w: 1920,
      h: 1080
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: "Emerald Kingfisher Stream.jpg",
      filePath: path.resolve(ROOT_DIR, "src/assets/images/wildlife_kingfisher_1795616681088.jpg"),
      url: "/src/assets/images/wildlife_kingfisher_1795616681088.jpg",
      w: 1440,
      h: 1080
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: "Savanna Elephant Wetland Herd.jpg",
      filePath: path.resolve(ROOT_DIR, "src/assets/images/wildlife_elephant_herd_1795616681200.jpg"),
      url: "/src/assets/images/wildlife_elephant_herd_1795616681200.jpg",
      w: 1920,
      h: 1080
    }
  ];
  const insertMedia = db.prepare(`
    INSERT INTO media_assets (id, user_id, project_id, name, type, mime_type, file_path, url, size_bytes, duration_sec, width, height, source, created_at)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'starter', ?)
  `);
  const seededAssets = [];
  for (const img of starterImages) {
    const size = fs.existsSync(img.filePath) ? fs.statSync(img.filePath).size : 18e4;
    insertMedia.run(img.id, userId, img.name, "image", "image/jpeg", img.filePath, img.url, size, 6, img.w, img.h, now);
    seededAssets.push({
      id: img.id,
      userId,
      projectId: null,
      name: img.name,
      type: "image",
      mimeType: "image/jpeg",
      url: img.url,
      sizeBytes: size,
      durationSec: 6,
      width: img.w,
      height: img.h,
      source: "starter",
      createdAt: now
    });
  }
  const audioBeds = [
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: "Forest Dawn Ambience.mp3",
      filePath: path.resolve(STARTER_AUDIO_DIR, "forest_dawn_ambience.mp3"),
      url: "/storage/starter_audio/forest_dawn_ambience.mp3"
    },
    {
      id: `media-${crypto.randomUUID().slice(0, 8)}`,
      name: "Alpine Wind Documentary Bed.mp3",
      filePath: path.resolve(STARTER_AUDIO_DIR, "alpine_wind_bed.mp3"),
      url: "/storage/starter_audio/alpine_wind_bed.mp3"
    }
  ];
  for (const aud of audioBeds) {
    if (fs.existsSync(aud.filePath)) {
      const size = fs.statSync(aud.filePath).size;
      insertMedia.run(aud.id, userId, aud.name, "audio", "audio/mpeg", aud.filePath, aud.url, size, 35, 0, 0, now);
      seededAssets.push({
        id: aud.id,
        userId,
        projectId: null,
        name: aud.name,
        type: "audio",
        mimeType: "audio/mpeg",
        url: aud.url,
        sizeBytes: size,
        durationSec: 35,
        width: 0,
        height: 0,
        source: "starter",
        createdAt: now
      });
    }
  }
  const tigerPreset = STARTER_SPECIES[0];
  const tigerContent = generateOfflineWildlifeContent({
    species: tigerPreset.name,
    topic: tigerPreset.defaultTopic,
    language: "en"
  });
  const tigerTimeline = assembleTimelineFromContent({
    content: tigerContent,
    mediaAssets: seededAssets,
    aspectRatio: "9:16"
  });
  const tigerId = `proj-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'hybrid', 'en', '9:16', 30, ?, ?, 'ready', ?, ?, ?, ?, ?)
  `).run(
    tigerId,
    userId,
    "Bengal Tiger: Invisible Orange Camouflage",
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
    language: "en"
  });
  const leopardTimeline = assembleTimelineFromContent({
    content: leopardContent,
    mediaAssets: [seededAssets[1], ...seededAssets.filter((a) => a.type === "audio")],
    aspectRatio: "16:9"
  });
  const leopardId = `proj-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'auto', 'en', '16:9', 30, ?, ?, 'draft', ?, ?, ?, ?, ?)
  `).run(
    leopardId,
    userId,
    "Snow Leopard: Ghost of the Himalayas",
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
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'YouTube Shorts', 'ready', ?, ?, ?, ?, ?)
  `).run(
    `cal-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    tigerId,
    "Bengal Tiger Short",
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
    "Himalayan Snow Leopard Documentary",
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
    "Creator Studio Ready",
    "Starter wildlife footage, ambient audio beds, and two documentary projects have been initialized in your local SQLite workspace.",
    "system"
  );
}
function addNotification(userId, title, message, category) {
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(`notif-${crypto.randomUUID().slice(0, 8)}`, userId, title, message, category, (/* @__PURE__ */ new Date()).toISOString());
}
function mapProjectRow(row) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    species: String(row.species),
    topic: String(row.topic),
    mode: row.mode,
    language: row.language,
    aspectRatio: row.aspect_ratio,
    fps: Number(row.fps),
    durationSec: Number(row.duration_sec),
    thumbnailUrl: String(row.thumbnail_url),
    status: row.status,
    timeline: JSON.parse(String(row.timeline_json)),
    aiContent: row.ai_content_json ? JSON.parse(String(row.ai_content_json)) : null,
    colorGrade: JSON.parse(String(row.color_grade_json)),
    version: row.version != null ? Number(row.version) : 1,
    syncOrigin: row.sync_origin ? String(row.sync_origin) : "cloud",
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}
function mapMediaRow(row) {
  const source = row.source;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : null,
    name: String(row.name),
    type: row.type,
    mimeType: String(row.mime_type),
    url: String(row.url),
    sizeBytes: Number(row.size_bytes),
    durationSec: Number(row.duration_sec),
    width: Number(row.width),
    height: Number(row.height),
    source,
    sourceAttribution: source === "starter" ? "ANIMAL BYTE AI Studio Starter Pack" : source === "recorded" ? "Creator Microphone Recording" : "Creator Imported Media",
    licenseInfo: source === "starter" ? "Royalty-free bundled studio asset (commercial use permitted)" : "User-owned / creator-supplied media",
    createdAt: String(row.created_at)
  };
}
function mapRenderJobRow(row) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: String(row.project_id),
    projectTitle: String(row.project_title),
    presetId: String(row.preset_id),
    format: "mp4",
    width: Number(row.width),
    height: Number(row.height),
    fps: Number(row.fps),
    bitrateKbps: Number(row.bitrate_kbps),
    quality: String(row.quality),
    status: row.status,
    progress: Number(row.progress),
    errorMessage: row.error_message ? String(row.error_message) : null,
    outputUrl: row.output_url ? String(row.output_url) : null,
    outputSizeBytes: Number(row.output_size_bytes),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}
function mapCalendarRow(row) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : null,
    title: String(row.title),
    species: String(row.species),
    scheduledDate: String(row.scheduled_date),
    platform: row.platform,
    status: row.status,
    seoTitle: String(row.seo_title),
    seoDescription: String(row.seo_description),
    seoTags: JSON.parse(String(row.seo_tags_json || "[]")),
    hashtags: JSON.parse(String(row.hashtags_json || "[]")),
    version: row.version != null ? Number(row.version) : 1,
    updatedAt: row.updated_at ? String(row.updated_at) : String(row.created_at),
    createdAt: String(row.created_at)
  };
}
function mapYouTubeUploadRow(row) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : null,
    renderJobId: row.render_job_id ? String(row.render_job_id) : null,
    title: String(row.title),
    description: String(row.description),
    tags: JSON.parse(String(row.tags_json || "[]")),
    privacyStatus: row.privacy_status,
    scheduledAt: row.scheduled_at ? String(row.scheduled_at) : null,
    youtubeVideoId: row.youtube_video_id ? String(row.youtube_video_id) : null,
    status: row.status,
    viewsCount: Number(row.views_count),
    likesCount: Number(row.likes_count),
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at)
  };
}
function mapUserRow(row) {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role,
    avatarUrl: String(row.avatar_url),
    preferredLanguage: row.preferred_language,
    defaultAspectRatio: row.default_aspect_ratio,
    createdAt: String(row.created_at)
  };
}

// backend/routes.ts
import { spawnSync as spawnSync2 } from "node:child_process";
import crypto5 from "node:crypto";
import fs4 from "node:fs";
import path4 from "node:path";
import { ZipArchive } from "archiver";
import express from "express";
import multer from "multer";

// backend/aiService.ts
import { GoogleGenAI, Type } from "@google/genai";
function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
async function generateWildlifeStudioContent(params) {
  const sceneCount = Math.min(8, Math.max(3, params.sceneCount ?? 4));
  const targetDurationSec = params.targetDurationSec ?? 30;
  if (params.engine === "offline-template") {
    return generateOfflineWildlifeContent({
      species: params.species,
      topic: params.topic,
      language: params.language,
      sceneCount,
      targetDurationSec
    });
  }
  const ai = getGeminiClient();
  const targetLangName = params.language === "hi" ? "Hindi (Devanagari script)" : "English";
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
    `- Include cameraMotion from: ken_burns_in, ken_burns_out, pan_left, pan_right.`
  ].join("\n");
  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: prompt,
    config: {
      systemInstruction: "You are a senior wildlife documentary writer, biologist, and YouTube Shorts producer. Return strictly valid JSON matching the requested schema.",
      responseMimeType: "application/json",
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
                cameraMotion: { type: Type.STRING }
              },
              required: ["sceneNumber", "title", "visualPrompt", "narration", "durationSec", "sfxCue", "cameraMotion"]
            }
          },
          seoTitle: { type: Type.STRING },
          seoDescription: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          thumbnailConcept: { type: Type.STRING }
        },
        required: [
          "hook",
          "facts",
          "documentaryScript",
          "voiceoverScript",
          "scenes",
          "seoTitle",
          "seoDescription",
          "tags",
          "hashtags",
          "thumbnailConcept"
        ]
      }
    }
  });
  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }
  const parsed = JSON.parse(rawText);
  const validMotions = /* @__PURE__ */ new Set(["none", "ken_burns_in", "ken_burns_out", "pan_left", "pan_right", "pulse"]);
  const normalizedScenes = (parsed.scenes ?? []).map((sc, idx) => ({
    sceneNumber: sc.sceneNumber || idx + 1,
    title: sc.title || `Scene ${idx + 1}`,
    visualPrompt: sc.visualPrompt || `${params.species} in wild habitat`,
    narration: sc.narration || "",
    durationSec: Math.min(15, Math.max(3, Number(sc.durationSec) || 6)),
    sfxCue: sc.sfxCue || "Natural ambience",
    cameraMotion: validMotions.has(sc.cameraMotion) ? sc.cameraMotion : "ken_burns_in"
  }));
  const subtitles = [];
  let cursor = 0;
  normalizedScenes.forEach((sc, idx) => {
    subtitles.push({
      id: `sub-${idx + 1}`,
      startSec: Number(cursor.toFixed(2)),
      endSec: Number((cursor + sc.durationSec).toFixed(2)),
      text: sc.narration
    });
    cursor += sc.durationSec;
  });
  return {
    engine: "gemini",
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
    generatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// backend/auth.ts
import crypto2 from "node:crypto";
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto2.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto2.timingSafeEqual(derived, keyBuf);
}
function hashSessionToken(token) {
  return crypto2.createHash("sha256").update(token).digest("hex");
}
function createSession(userId) {
  const rawToken = crypto2.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const now = /* @__PURE__ */ new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1e3);
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expires.toISOString(), now.toISOString());
  return rawToken;
}
function deleteSession(tokenHash) {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}
function getUserCount() {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM users").get();
  return row.cnt;
}
function registerUser(params) {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim() || cleanEmail.split("@")[0];
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please provide a valid email address.");
  }
  if (params.password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(cleanEmail);
  if (existing) {
    throw new Error("An account with this email already exists.");
  }
  const isFirstUser = getUserCount() === 0;
  const userId = `usr-${crypto2.randomUUID().slice(0, 12)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const passwordHash = hashPassword(params.password);
  db.prepare(`
    INSERT INTO users (id, email, name, password_hash, role, avatar_url, preferred_language, default_aspect_ratio, created_at)
    VALUES (?, ?, ?, ?, ?, '/src/assets/images/creator_avatar_1795616681631.jpg', 'en', '9:16', ?)
  `).run(userId, cleanEmail, cleanName, passwordHash, isFirstUser ? "admin" : "creator", now);
  seedUserWorkspace(userId);
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const token = createSession(userId);
  return { user: mapUserRow(row), token };
}
function authenticateUser(email, password) {
  const cleanEmail = email.trim().toLowerCase();
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);
  if (!row || !verifyPassword(password, String(row.password_hash))) {
    throw new Error("Invalid email or password.");
  }
  seedUserWorkspace(String(row.id));
  const token = createSession(String(row.id));
  return { user: mapUserRow(row), token };
}
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) {
    res.status(401).json({ error: "Missing bearer token." });
    return;
  }
  const tokenHash = hashSessionToken(rawToken);
  const sessionRow = db.prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?").get(tokenHash);
  if (!sessionRow) {
    res.status(401).json({ error: "Session expired or invalid." });
    return;
  }
  if (new Date(sessionRow.expires_at).getTime() < Date.now()) {
    deleteSession(tokenHash);
    res.status(401).json({ error: "Session expired. Please sign in again." });
    return;
  }
  const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(sessionRow.user_id);
  if (!userRow) {
    res.status(401).json({ error: "User account not found." });
    return;
  }
  req.user = mapUserRow(userRow);
  req.sessionTokenHash = tokenHash;
  next();
}

// backend/ffmpegRenderer.ts
import { spawn } from "node:child_process";
import crypto3 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
function resolveSafeMediaPath(mediaUrl) {
  if (!mediaUrl) return null;
  const cleanRel = mediaUrl.replace(/^\/+/, "");
  const resolved = path2.resolve(ROOT_DIR, cleanRel);
  const allowedRoots = [
    path2.resolve(ROOT_DIR, "src", "assets") + path2.sep,
    path2.resolve(ROOT_DIR, "storage") + path2.sep
  ];
  if (!allowedRoots.some((prefix) => resolved.startsWith(prefix))) {
    return null;
  }
  return fs2.existsSync(resolved) ? resolved : null;
}
function isVideoFile(filePath) {
  const ext = path2.extname(filePath).toLowerCase();
  return [".mp4", ".mov", ".webm", ".mkv", ".avi"].includes(ext);
}
function enqueueRenderJob(params) {
  const jobId = `ren-${crypto3.randomUUID().slice(0, 10)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
  db.prepare("UPDATE projects SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?").run(
    "rendering",
    now,
    params.project.id,
    params.userId
  );
  setImmediate(() => {
    void processRenderJob(jobId);
  });
  const row = db.prepare("SELECT * FROM render_jobs WHERE id = ?").get(jobId);
  return mapRenderJobRow(row);
}
async function processRenderJob(jobId) {
  const jobRow = db.prepare("SELECT * FROM render_jobs WHERE id = ?").get(jobId);
  if (!jobRow) return;
  const job = mapRenderJobRow(jobRow);
  const projRow = db.prepare("SELECT * FROM projects WHERE id = ?").get(job.projectId);
  if (!projRow) {
    markJobFailed(jobId, "Source project no longer exists.");
    return;
  }
  const project = mapProjectRow(projRow);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare("UPDATE render_jobs SET status = ?, progress = ?, error_message = NULL, updated_at = ? WHERE id = ?").run(
    "processing",
    5,
    now,
    jobId
  );
  const outputFileName = `${job.projectId}_${job.id}.mp4`;
  const outputPath = path2.resolve(EXPORTS_DIR, outputFileName);
  const outputUrl = `/storage/exports/${outputFileName}`;
  const tempSrtPath = path2.resolve(EXPORTS_DIR, `${job.id}.srt`);
  try {
    const v1Track = project.timeline.tracks.find((t) => t.type === "video");
    const audioTracks = project.timeline.tracks.filter((t) => (t.type === "audio" || t.type === "music") && !t.muted);
    const textTrack = project.timeline.tracks.find((t) => t.type === "text" && !t.muted);
    const videoClips = [...v1Track?.clips ?? []].sort((a, b) => a.startSec - b.startSec).filter((c) => resolveSafeMediaPath(c.mediaUrl) !== null);
    const audioClips = [];
    for (const tr of audioTracks) {
      for (const c of tr.clips) {
        if (!c.muted && resolveSafeMediaPath(c.mediaUrl)) {
          audioClips.push(c);
        }
      }
    }
    const totalDuration = Math.max(
      3,
      videoClips.reduce((acc, c) => acc + Math.max(1, c.durationSec / Math.max(0.5, c.speed)), 0) || project.durationSec || 10
    );
    const args = ["-y"];
    const filterParts = [];
    let inputIdx = 0;
    const videoStreamLabels = [];
    if (videoClips.length === 0) {
      args.push("-f", "lavfi", "-i", `color=c=#0D1210:s=${job.width}x${job.height}:d=${totalDuration}:r=${job.fps}`);
      filterParts.push(`[${inputIdx}:v]format=yuv420p[vbase]`);
      inputIdx++;
    } else {
      for (let i = 0; i < videoClips.length; i++) {
        const clip = videoClips[i];
        const filePath = resolveSafeMediaPath(clip.mediaUrl);
        const clipDur = Math.max(1, Number((clip.durationSec / Math.max(0.5, clip.speed)).toFixed(2)));
        if (isVideoFile(filePath)) {
          args.push("-ss", String(Math.max(0, clip.trimStartSec)), "-t", String(clipDur), "-i", filePath);
        } else {
          args.push("-loop", "1", "-t", String(clipDur), "-i", filePath);
        }
        const label = `vc${i}`;
        const scaleFilter = clip.cropMode === "contain" ? `scale=${job.width}:${job.height}:force_original_aspect_ratio=decrease,pad=${job.width}:${job.height}:(ow-iw)/2:(oh-ih)/2:color=#090B0A` : `scale=${job.width}:${job.height}:force_original_aspect_ratio=increase,crop=${job.width}:${job.height}`;
        const speedFilter = clip.speed !== 1 ? `,setpts=PTS/${clip.speed}` : "";
        filterParts.push(`[${inputIdx}:v]${scaleFilter},fps=${job.fps},setsar=1${speedFilter}[${label}]`);
        videoStreamLabels.push(`[${label}]`);
        inputIdx++;
      }
      if (videoStreamLabels.length === 1) {
        filterParts.push(`${videoStreamLabels[0]}copy[vbase]`);
      } else {
        filterParts.push(`${videoStreamLabels.join("")}concat=n=${videoStreamLabels.length}:v=1:a=0[vbase]`);
      }
    }
    const cg = project.colorGrade;
    const rawBright = (cg?.brightness ?? 0) + (cg?.exposure ?? 0) * 0.65;
    const brightness = Math.max(-0.5, Math.min(0.5, Number(rawBright.toFixed(3))));
    const contrast = Math.max(0.5, Math.min(2, cg?.contrast ?? 1));
    const saturation = Math.max(0, Math.min(2.5, cg?.saturation ?? 1));
    let currentV = "vbase";
    filterParts.push(`[${currentV}]eq=brightness=${brightness}:contrast=${contrast}:saturation=${saturation}[vgraded]`);
    currentV = "vgraded";
    const srtContent = textTrack ? timelineToSrt([textTrack]) : "";
    if (srtContent.trim().length > 0) {
      fs2.writeFileSync(tempSrtPath, srtContent, "utf-8");
      const escapedSrt = tempSrtPath.replace(/\\/g, "/").replace(/:/g, "\\:");
      filterParts.push(
        `[${currentV}]subtitles='${escapedSrt}':force_style='FontName=Arial,FontSize=16,PrimaryColour=&H00F1F5F2,OutlineColour=&H80000000,BackColour=&H80090B0A,BorderStyle=3,Outline=1,MarginV=36'[vsub]`
      );
      currentV = "vsub";
    }
    filterParts.push(`[${currentV}]format=yuv420p[vout]`);
    const audioStreamLabels = [];
    for (let i = 0; i < audioClips.length; i++) {
      const aClip = audioClips[i];
      const aPath = resolveSafeMediaPath(aClip.mediaUrl);
      args.push("-i", aPath);
      const aLabel = `ac${i}`;
      const dur = Math.max(1, aClip.durationSec);
      const delayMs = Math.max(0, Math.round(aClip.startSec * 1e3));
      const vol = Math.max(0, Math.min(1.5, aClip.volume));
      const fadeIn = Math.max(0, Math.min(dur / 2, aClip.fadeInSec ?? 0));
      const fadeOut = Math.max(0, Math.min(dur / 2, aClip.fadeOutSec ?? 0));
      const fadeInExpr = fadeIn > 0 ? `,afade=t=in:st=0:d=${fadeIn}` : "";
      const fadeOutExpr = fadeOut > 0 ? `,afade=t=out:st=${Math.max(0, Number((dur - fadeOut).toFixed(2)))}:d=${fadeOut}` : "";
      filterParts.push(
        `[${inputIdx}:a]atrim=start=${Math.max(0, aClip.trimStartSec)}:duration=${dur},asetpts=PTS-STARTPTS,volume=${vol}${fadeInExpr}${fadeOutExpr},adelay=${delayMs}|${delayMs}[${aLabel}]`
      );
      audioStreamLabels.push(`[${aLabel}]`);
      inputIdx++;
    }
    if (audioStreamLabels.length === 0) {
      args.push("-f", "lavfi", "-t", String(totalDuration), "-i", "anullsrc=channel_layout=stereo:sample_rate=44100");
      filterParts.push(`[${inputIdx}:a]acopy[aout]`);
      inputIdx++;
    } else if (audioStreamLabels.length === 1) {
      filterParts.push(`${audioStreamLabels[0]}apad=whole_dur=${totalDuration}[aout]`);
    } else {
      filterParts.push(
        `${audioStreamLabels.join("")}amix=inputs=${audioStreamLabels.length}:duration=longest:dropout_transition=2,apad=whole_dur=${totalDuration}[aout]`
      );
    }
    args.push(
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      "[vout]",
      "-map",
      "[aout]",
      "-t",
      String(totalDuration),
      "-c:v",
      "libx264",
      "-preset",
      job.quality === "draft" ? "ultrafast" : "veryfast",
      "-b:v",
      `${job.bitrateKbps}k`,
      "-c:a",
      "aac",
      "-b:a",
      "160k",
      "-movflags",
      "+faststart",
      "-progress",
      "pipe:1",
      outputPath
    );
    await runFfmpegWithProgress(args, totalDuration, (pct) => {
      db.prepare("UPDATE render_jobs SET progress = ?, updated_at = ? WHERE id = ?").run(
        Math.min(99, Math.max(10, pct)),
        (/* @__PURE__ */ new Date()).toISOString(),
        jobId
      );
    });
    const stat = fs2.statSync(outputPath);
    const doneAt = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare(`
      UPDATE render_jobs
      SET status = 'completed', progress = 100, output_path = ?, output_url = ?, output_size_bytes = ?, updated_at = ?
      WHERE id = ?
    `).run(outputPath, outputUrl, stat.size, doneAt, jobId);
    db.prepare("UPDATE projects SET status = ?, updated_at = ? WHERE id = ?").run("exported", doneAt, project.id);
    addNotification(
      job.userId,
      "Video Export Completed",
      `"${project.title}" (${job.width}\xD7${job.height} @ ${job.fps}fps MP4) finished rendering.`,
      "render"
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "FFmpeg render failed.";
    markJobFailed(jobId, message);
    addNotification(job.userId, "Render Job Failed", `"${project.title}" failed: ${message}`, "render");
  } finally {
    if (fs2.existsSync(tempSrtPath)) {
      fs2.unlinkSync(tempSrtPath);
    }
  }
}
function markJobFailed(jobId, errorMessage) {
  db.prepare("UPDATE render_jobs SET status = ?, error_message = ?, updated_at = ? WHERE id = ?").run(
    "failed",
    errorMessage,
    (/* @__PURE__ */ new Date()).toISOString(),
    jobId
  );
}
function runFfmpegWithProgress(args, totalDurationSec, onProgress) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { shell: false });
    let stderrTail = "";
    proc.stdout.on("data", (chunk) => {
      const text = chunk.toString("utf-8");
      const match = text.match(/out_time_us=(\d+)/);
      if (match) {
        const us = Number(match[1]);
        const pct = Math.round(us / (totalDurationSec * 1e6) * 100);
        onProgress(pct);
      }
    });
    proc.stderr.on("data", (chunk) => {
      stderrTail = (stderrTail + chunk.toString("utf-8")).slice(-1500);
    });
    proc.on("error", (err) => {
      reject(new Error(`Failed to launch FFmpeg: ${err.message}`));
    });
    proc.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg exited with code ${code}: ${stderrTail.split("\n").slice(-4).join(" ")}`));
      }
    });
  });
}

// backend/youtubeService.ts
import crypto4 from "node:crypto";
import fs3 from "node:fs";
import path3 from "node:path";
function isYouTubeOAuthConfigured() {
  return Boolean(process.env.YOUTUBE_CLIENT_ID?.trim() && process.env.YOUTUBE_CLIENT_SECRET?.trim());
}
function getRedirectUri(reqOrigin) {
  if (process.env.YOUTUBE_REDIRECT_URI?.trim()) {
    return process.env.YOUTUBE_REDIRECT_URI.trim();
  }
  const base = process.env.APP_URL?.trim() || reqOrigin || "http://localhost:3000";
  return `${base.replace(/\/+$/, "")}/api/youtube/callback`;
}
function buildYouTubeAuthUrl(userId, reqOrigin) {
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error("YOUTUBE_CLIENT_ID is not configured on the server.");
  }
  const state = Buffer.from(JSON.stringify({ userId, nonce: crypto4.randomBytes(8).toString("hex") })).toString("base64url");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri(reqOrigin),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/youtube",
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/yt-analytics.readonly"
    ].join(" "),
    state
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}
async function exchangeYouTubeCode(code, userId, reqOrigin) {
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("YouTube OAuth client credentials are not configured.");
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: getRedirectUri(reqOrigin),
      grant_type: "authorization_code"
    })
  });
  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`YouTube OAuth token exchange failed: ${errText}`);
  }
  const tokenData = await tokenRes.json();
  let channelTitle = null;
  try {
    const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    if (chRes.ok) {
      const chJson = await chRes.json();
      channelTitle = chJson.items?.[0]?.snippet?.title ?? null;
    }
  } catch {
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const expiryDate = Date.now() + (tokenData.expires_in || 3600) * 1e3;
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
    `yt-${crypto4.randomUUID().slice(0, 8)}`,
    userId,
    channelTitle,
    tokenData.access_token,
    tokenData.refresh_token ?? null,
    expiryDate,
    now
  );
  return channelTitle;
}
function getYouTubeConnection(userId) {
  const row = db.prepare("SELECT channel_title, access_token FROM youtube_connections WHERE user_id = ?").get(userId);
  if (!row || !row.access_token) {
    return { connected: false, channelTitle: null, accessToken: null };
  }
  return { connected: true, channelTitle: row.channel_title, accessToken: row.access_token };
}
async function getValidAccessToken(userId) {
  const row = db.prepare("SELECT access_token, refresh_token, expiry_date FROM youtube_connections WHERE user_id = ?").get(userId);
  if (!row || !row.access_token) return null;
  const isExpiredOrSoon = row.expiry_date != null && Date.now() >= row.expiry_date - 12e4;
  if (!isExpiredOrSoon) return row.access_token;
  if (!row.refresh_token || !isYouTubeOAuthConfigured()) {
    return row.access_token;
  }
  try {
    const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.YOUTUBE_CLIENT_ID.trim(),
        client_secret: process.env.YOUTUBE_CLIENT_SECRET.trim(),
        refresh_token: row.refresh_token,
        grant_type: "refresh_token"
      })
    });
    if (!refreshRes.ok) return row.access_token;
    const data = await refreshRes.json();
    const newExpiry = Date.now() + (data.expires_in || 3600) * 1e3;
    db.prepare("UPDATE youtube_connections SET access_token = ?, expiry_date = ?, updated_at = ? WHERE user_id = ?").run(
      data.access_token,
      newExpiry,
      (/* @__PURE__ */ new Date()).toISOString(),
      userId
    );
    return data.access_token;
  } catch {
    return row.access_token;
  }
}
async function fetchAuthorizedChannelAnalytics(userId) {
  const conn = getYouTubeConnection(userId);
  if (!conn.connected) {
    return { connected: false, channelTitle: null, subscribers: null, totalViews: null, videoCount: null };
  }
  const accessToken = await getValidAccessToken(userId) ?? conn.accessToken;
  if (!accessToken) {
    return { connected: false, channelTitle: null, subscribers: null, totalViews: null, videoCount: null };
  }
  try {
    const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) {
      return {
        connected: true,
        channelTitle: conn.channelTitle,
        subscribers: null,
        totalViews: null,
        videoCount: null,
        error: "Unable to fetch live YouTube statistics. Token may need re-authorization."
      };
    }
    const data = await res.json();
    const ch = data.items?.[0];
    return {
      connected: true,
      channelTitle: ch?.snippet?.title ?? conn.channelTitle,
      subscribers: ch?.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : null,
      totalViews: ch?.statistics?.viewCount ? Number(ch.statistics.viewCount) : null,
      videoCount: ch?.statistics?.videoCount ? Number(ch.statistics.videoCount) : null
    };
  } catch (err) {
    return {
      connected: true,
      channelTitle: conn.channelTitle,
      subscribers: null,
      totalViews: null,
      videoCount: null,
      error: err instanceof Error ? err.message : "Failed to connect to YouTube API."
    };
  }
}
async function fetchMyYouTubeVideos(userId) {
  const accessToken = await getValidAccessToken(userId);
  if (!accessToken) {
    throw new Error("YouTube channel is not connected.");
  }
  const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true", {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!chRes.ok) {
    const errText = await chRes.text();
    throw new Error(`Failed to fetch YouTube channel uploads playlist (${chRes.status}): ${errText}`);
  }
  const chData = await chRes.json();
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
  const plData = await plRes.json();
  const videoIds = (plData.items ?? []).map((i) => i.contentDetails?.videoId).filter((v) => Boolean(v));
  if (videoIds.length === 0) {
    return [];
  }
  const vidRes = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,status,statistics&id=${encodeURIComponent(videoIds.join(","))}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!vidRes.ok) {
    const errText = await vidRes.text();
    throw new Error(`Failed to fetch YouTube video details (${vidRes.status}): ${errText}`);
  }
  const vidData = await vidRes.json();
  return (vidData.items ?? []).map((item) => ({
    videoId: item.id,
    title: item.snippet?.title ?? "Untitled Video",
    description: item.snippet?.description ?? "",
    thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || "",
    publishedAt: item.snippet?.publishedAt ?? "",
    url: `https://www.youtube.com/watch?v=${item.id}`,
    privacyStatus: item.status?.privacyStatus ?? "private",
    scheduledPublishAt: item.status?.publishAt ?? null,
    tags: item.snippet?.tags ?? [],
    categoryId: item.snippet?.categoryId ?? "15",
    viewsCount: item.statistics?.viewCount != null ? Number(item.statistics.viewCount) : null,
    likesCount: item.statistics?.likeCount != null ? Number(item.statistics.likeCount) : null,
    commentsCount: item.statistics?.commentCount != null ? Number(item.statistics.commentCount) : null
  }));
}
async function updateMyYouTubeVideo(params) {
  if (!params.userConfirmedUpdate) {
    throw new Error("Explicit user confirmation is required before updating a YouTube video.");
  }
  const accessToken = await getValidAccessToken(params.userId);
  if (!accessToken) {
    throw new Error("YouTube channel is not authorized.");
  }
  const body = {
    id: params.videoId,
    snippet: {
      title: params.title,
      description: params.description,
      tags: params.tags,
      categoryId: params.categoryId || "15"
    },
    status: {
      privacyStatus: params.scheduledPublishAt ? "private" : params.privacyStatus,
      ...params.scheduledPublishAt ? { publishAt: new Date(params.scheduledPublishAt).toISOString() } : {}
    }
  };
  const res = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet,status", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8"
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`YouTube video update failed (${res.status}): ${errText}`);
  }
  const updated = await res.json();
  addNotification(params.userId, "YouTube Video Updated", `Updated metadata for "${updated.snippet?.title ?? params.title}".`, "youtube");
  return {
    videoId: updated.id,
    title: updated.snippet?.title ?? params.title,
    description: updated.snippet?.description ?? params.description,
    thumbnailUrl: updated.snippet?.thumbnails?.high?.url || updated.snippet?.thumbnails?.medium?.url || "",
    publishedAt: updated.snippet?.publishedAt ?? "",
    url: `https://www.youtube.com/watch?v=${updated.id}`,
    privacyStatus: updated.status?.privacyStatus ?? params.privacyStatus,
    scheduledPublishAt: updated.status?.publishAt ?? null,
    tags: updated.snippet?.tags ?? params.tags,
    categoryId: updated.snippet?.categoryId ?? "15",
    viewsCount: null,
    likesCount: null,
    commentsCount: null
  };
}
async function replaceYouTubeThumbnail(params) {
  const accessToken = await getValidAccessToken(params.userId);
  if (!accessToken) {
    throw new Error("YouTube channel is not authorized.");
  }
  const res = await fetch(
    `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(params.videoId)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": params.mimeType || "image/jpeg"
      },
      body: new Uint8Array(params.imageBuffer)
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`YouTube thumbnail upload failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const thumbnailUrl = data.items?.[0]?.high?.url || data.items?.[0]?.default?.url || null;
  return { ok: true, thumbnailUrl };
}
async function uploadVideoToYouTube(params) {
  if (!params.userAuthorizedConfirmation) {
    throw new Error("Explicit user confirmation is required before uploading to YouTube.");
  }
  const conn = getYouTubeConnection(params.userId);
  if (!conn.connected || !conn.accessToken) {
    throw new Error("YouTube channel is not authorized. Please connect your YouTube account via OAuth first.");
  }
  const renderRow = db.prepare("SELECT output_path, status FROM render_jobs WHERE id = ? AND user_id = ?").get(params.renderJobId, params.userId);
  if (!renderRow || renderRow.status !== "completed" || !renderRow.output_path) {
    throw new Error("A completed rendered MP4 export is required before uploading to YouTube.");
  }
  const resolvedVideo = path3.resolve(renderRow.output_path);
  if (!resolvedVideo.startsWith(EXPORTS_DIR + path3.sep) || !fs3.existsSync(resolvedVideo)) {
    throw new Error("Rendered video file not found in exports storage.");
  }
  const uploadId = `ytup-${crypto4.randomUUID().slice(0, 8)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
        categoryId: "15"
        // Pets & Animals
      },
      status: {
        privacyStatus: params.scheduledAt ? "private" : params.privacyStatus,
        ...params.scheduledAt ? { publishAt: new Date(params.scheduledAt).toISOString() } : {}
      }
    };
    const initRes = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${conn.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8"
        },
        body: JSON.stringify(metadata)
      }
    );
    if (!initRes.ok) {
      const errBody = await initRes.text();
      throw new Error(`YouTube upload initialization failed (${initRes.status}): ${errBody}`);
    }
    const uploadUrl = initRes.headers.get("location");
    if (!uploadUrl) {
      throw new Error("YouTube API did not return a resumable upload location.");
    }
    const videoBuffer = fs3.readFileSync(resolvedVideo);
    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(videoBuffer.length)
      },
      body: videoBuffer
    });
    if (!putRes.ok) {
      const errBody = await putRes.text();
      throw new Error(`YouTube video upload failed (${putRes.status}): ${errBody}`);
    }
    const uploadedJson = await putRes.json();
    const finalStatus = params.scheduledAt ? "scheduled" : "published";
    db.prepare("UPDATE youtube_uploads SET youtube_video_id = ?, status = ? WHERE id = ?").run(
      uploadedJson.id ?? null,
      finalStatus,
      uploadId
    );
    addNotification(
      params.userId,
      "YouTube Upload Complete",
      `"${params.title}" uploaded to your YouTube channel.`,
      "youtube"
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "YouTube upload failed.";
    db.prepare("UPDATE youtube_uploads SET status = ?, error_message = ? WHERE id = ?").run("failed", msg, uploadId);
  }
  const row = db.prepare("SELECT * FROM youtube_uploads WHERE id = ?").get(uploadId);
  return mapYouTubeUploadRow(row);
}

// backend/routes.ts
var uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs4.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path4.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10);
    cb(null, `${Date.now()}-${crypto5.randomBytes(6).toString("hex")}${ext}`);
  }
});
var uploadMiddleware = multer({
  storage: uploadStorage,
  limits: { fileSize: 250 * 1024 * 1024 }
  // 250 MB per uploaded asset
});
var thumbnailMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }
  // YouTube thumbnail max 2 MB
});
function probeMediaMetadata(filePath) {
  try {
    const res = spawnSync2(
      "ffprobe",
      ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", filePath],
      { encoding: "utf-8" }
    );
    if (res.status !== 0 || !res.stdout) return { durationSec: 6, width: 1920, height: 1080 };
    const info = JSON.parse(res.stdout);
    const durationSec = info.format?.duration ? Math.max(1, Number(Number(info.format.duration).toFixed(2))) : 6;
    const videoStream = info.streams?.find((s) => s.width && s.height);
    return {
      durationSec,
      width: videoStream?.width ?? 1920,
      height: videoStream?.height ?? 1080
    };
  } catch {
    return { durationSec: 6, width: 1920, height: 1080 };
  }
}
function getDirectorySizeBytes(dirPath) {
  if (!fs4.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs4.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path4.join(dirPath, entry.name);
    if (entry.isDirectory()) total += getDirectorySizeBytes(full);
    else total += fs4.statSync(full).size;
  }
  return total;
}
function createApiRouter() {
  try {
    syncDeliverablesBundle();
  } catch {
  }
  const router = express.Router();
  router.get("/auth/status", (_req, res) => {
    res.json({
      hasUsers: getUserCount() > 0,
      geminiConfigured: isGeminiConfigured(),
      youtubeConfigured: isYouTubeOAuthConfigured()
    });
  });
  router.post("/auth/register", (req, res) => {
    try {
      const { email, name, password } = req.body;
      const result = registerUser({
        email: String(email ?? ""),
        name: String(name ?? ""),
        password: String(password ?? "")
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Registration failed." });
    }
  });
  router.post("/auth/login", (req, res) => {
    try {
      const { email, password } = req.body;
      const result = authenticateUser(String(email ?? ""), String(password ?? ""));
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : "Login failed." });
    }
  });
  router.post("/auth/logout", requireAuth, (req, res) => {
    if (req.sessionTokenHash) deleteSession(req.sessionTokenHash);
    res.json({ ok: true });
  });
  router.get("/auth/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
  });
  router.patch("/auth/profile", requireAuth, (req, res) => {
    const { name, preferredLanguage, defaultAspectRatio } = req.body;
    const userId = req.user.id;
    const cleanName = name?.trim() || req.user.name;
    const lang = preferredLanguage === "hi" ? "hi" : "en";
    const ar = defaultAspectRatio === "16:9" ? "16:9" : "9:16";
    db.prepare(
      "UPDATE users SET name = ?, preferred_language = ?, default_aspect_ratio = ? WHERE id = ?"
    ).run(cleanName, lang, ar, userId);
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    res.json({ user: mapUserRow(row) });
  });
  router.get("/youtube/callback", async (req, res) => {
    const code = String(req.query.code ?? "");
    const stateRaw = String(req.query.state ?? "");
    if (!code || !stateRaw) {
      res.status(400).send("Missing YouTube OAuth code or state.");
      return;
    }
    try {
      const state = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf-8"));
      const origin = `${req.protocol}://${req.get("host")}`;
      await exchangeYouTubeCode(code, state.userId, origin);
      res.redirect("/?youtube=connected");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "OAuth exchange failed";
      res.status(500).send(`YouTube authorization error: ${msg}`);
    }
  });
  router.get("/dashboard/summary", requireAuth, (req, res) => {
    const userId = req.user.id;
    const totalProjects = db.prepare("SELECT COUNT(*) as cnt FROM projects WHERE user_id = ?").get(userId).cnt;
    const videosCreated = db.prepare("SELECT COUNT(*) as cnt FROM projects WHERE user_id = ? AND status IN ('ready','exported')").get(userId).cnt;
    const completedExports = db.prepare("SELECT COUNT(*) as cnt FROM render_jobs WHERE user_id = ? AND status = 'completed'").get(userId).cnt;
    const pendingRenderJobs = db.prepare("SELECT COUNT(*) as cnt FROM render_jobs WHERE user_id = ? AND status IN ('queued','processing')").get(userId).cnt;
    const mediaBytes = db.prepare("SELECT COALESCE(SUM(size_bytes), 0) as total FROM media_assets WHERE user_id = ?").get(userId).total;
    const exportBytes = db.prepare("SELECT COALESCE(SUM(output_size_bytes), 0) as total FROM render_jobs WHERE user_id = ?").get(userId).total;
    const ytConn = getYouTubeConnection(userId);
    const summary = {
      totalProjects,
      videosCreated,
      completedExports,
      pendingRenderJobs,
      storageUsedBytes: mediaBytes + exportBytes,
      storageQuotaBytes: 5 * 1024 * 1024 * 1024,
      // 5 GB local workspace quota
      geminiConfigured: isGeminiConfigured(),
      youtubeConfigured: isYouTubeOAuthConfigured(),
      youtubeConnected: ytConn.connected,
      youtubeChannelTitle: ytConn.channelTitle
    };
    res.json(summary);
  });
  router.get("/ai/status", requireAuth, (_req, res) => {
    res.json({
      geminiConfigured: isGeminiConfigured(),
      model: "gemini-4-hydrogen",
      offlineEngineAvailable: true,
      supportedLanguages: ["en", "hi"]
    });
  });
  router.post("/ai/generate", requireAuth, async (req, res) => {
    try {
      const { species, topic, language, engine, sceneCount, targetDurationSec } = req.body;
      if (!species || !species.trim()) {
        res.status(400).json({ error: "Please select or enter an animal species." });
        return;
      }
      const chosenEngine = engine === "gemini" ? "gemini" : "offline-template";
      if (chosenEngine === "gemini" && !isGeminiConfigured()) {
        res.status(400).json({
          error: "GEMINI_API_KEY is not configured in the server environment. Set it in Settings > Secrets or use the Local Offline Wildlife Engine."
        });
        return;
      }
      const validDur = targetDurationSec === 15 || targetDurationSec === 45 || targetDurationSec === 60 ? targetDurationSec : 30;
      const content = await generateWildlifeStudioContent({
        species: species.trim(),
        topic: (topic ?? "Survival & Habitat Documentary").trim(),
        language: language === "hi" ? "hi" : "en",
        engine: chosenEngine,
        sceneCount,
        targetDurationSec: validDur
      });
      res.json({ content });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI generation failed.";
      res.status(502).json({ error: msg });
    }
  });
  router.get("/projects", requireAuth, (req, res) => {
    const rows = db.prepare("SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC").all(req.user.id);
    res.json({ projects: rows.map(mapProjectRow) });
  });
  router.get("/projects/:id", requireAuth, (req, res) => {
    const row = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!row) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ project: mapProjectRow(row) });
  });
  router.post("/projects", requireAuth, (req, res) => {
    const userId = req.user.id;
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
      thumbnailUrl
    } = req.body;
    const mediaRows = db.prepare("SELECT * FROM media_assets WHERE user_id = ? ORDER BY created_at ASC").all(userId);
    const mediaAssets = mediaRows.map(mapMediaRow);
    const ar = aspectRatio === "16:9" ? "16:9" : aspectRatio === "1:1" ? "1:1" : "9:16";
    const cleanSpecies = species?.trim() || STARTER_SPECIES[0].name;
    const cleanTopic = topic?.trim() || "Wild Documentary";
    let finalTimeline = timeline ?? {
      tracks: [
        { id: "track-v1", name: "V1 Main Video", type: "video", muted: false, locked: false, volume: 1, clips: [] },
        { id: "track-v2", name: "V2 B-Roll / Overlay", type: "overlay", muted: false, locked: false, volume: 1, clips: [] },
        { id: "track-a1", name: "A1 Voiceover", type: "audio", muted: false, locked: false, volume: 1, clips: [] },
        { id: "track-a2", name: "A2 Music & SFX", type: "music", muted: false, locked: false, volume: 0.5, clips: [] },
        { id: "track-t1", name: "T1 Subtitles & Titles", type: "text", muted: false, locked: false, volume: 1, clips: [] }
      ],
      totalDurationSec: 0
    };
    if (!timeline && aiContent) {
      finalTimeline = assembleTimelineFromContent({
        content: aiContent,
        mediaAssets,
        aspectRatio: ar
      });
    }
    const matchedStarter = STARTER_SPECIES.find(
      (s) => cleanSpecies.toLowerCase().includes(s.name.split(" ").pop()?.toLowerCase() ?? "")
    );
    const thumb = thumbnailUrl || finalTimeline.tracks[0]?.clips[0]?.mediaUrl || matchedStarter?.starterImageUrl || STARTER_SPECIES[0].starterImageUrl;
    const id = `proj-${crypto5.randomUUID().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const cleanTitle = title?.trim() || `${cleanSpecies} \u2014 ${cleanTopic}`;
    const validFps = fps === 24 || fps === 60 ? fps : 30;
    const validMode = mode === "auto" || mode === "manual" ? mode : "hybrid";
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
      language === "hi" ? "hi" : "en",
      ar,
      validFps,
      finalTimeline.totalDurationSec,
      thumb,
      finalTimeline.totalDurationSec > 0 ? "ready" : "draft",
      JSON.stringify(finalTimeline),
      aiContent ? JSON.stringify(aiContent) : null,
      JSON.stringify(COLOR_GRADE_PRESETS[0].settings),
      now,
      now
    );
    const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
    res.status(201).json({ project: mapProjectRow(row) });
  });
  router.get("/projects/:id/package", requireAuth, (req, res) => {
    const row = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!row) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const project = mapProjectRow(row);
    const pkg = {
      format: "ANIMAL_BYTE_AI_PROJECT_BUNDLE",
      schemaVersion: 2,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      project
    };
    const safeSlug = project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || project.id;
    res.setHeader("Content-Disposition", `attachment; filename="${safeSlug}.animalbyte.json"`);
    res.json(pkg);
  });
  router.put("/projects/:id", requireAuth, (req, res) => {
    const userId = req.user.id;
    const existing = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(req.params.id, userId);
    if (!existing) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const current = mapProjectRow(existing);
    const body = req.body;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const nextTimeline = body.timeline ?? current.timeline;
    const nextDuration = typeof body.durationSec === "number" ? body.durationSec : nextTimeline.totalDurationSec || current.durationSec;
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
      body.aiContent !== void 0 ? body.aiContent ? JSON.stringify(body.aiContent) : null : current.aiContent ? JSON.stringify(current.aiContent) : null,
      JSON.stringify(body.colorGrade ?? current.colorGrade),
      body.syncOrigin ?? "web",
      now,
      current.id,
      userId
    );
    const updated = db.prepare("SELECT * FROM projects WHERE id = ?").get(current.id);
    res.json({ project: mapProjectRow(updated) });
  });
  router.delete("/projects/:id", requireAuth, (req, res) => {
    const info = db.prepare("DELETE FROM projects WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    if (info.changes === 0) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json({ ok: true });
  });
  router.get("/media", requireAuth, (req, res) => {
    const rows = db.prepare("SELECT * FROM media_assets WHERE user_id = ? ORDER BY created_at DESC").all(req.user.id);
    res.json({ media: rows.map(mapMediaRow) });
  });
  router.post("/media/upload", requireAuth, uploadMiddleware.single("file"), (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "No media file uploaded." });
      return;
    }
    const userId = req.user.id;
    const filePath = path4.resolve(req.file.path);
    if (!filePath.startsWith(UPLOADS_DIR + path4.sep)) {
      res.status(400).json({ error: "Invalid upload destination." });
      return;
    }
    const mime = req.file.mimetype || "application/octet-stream";
    const type = mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "audio" : "image";
    const meta = probeMediaMetadata(filePath);
    const id = `media-${crypto5.randomUUID().slice(0, 8)}`;
    const url = `/storage/uploads/${path4.basename(filePath)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const source = req.body?.source === "recorded" ? "recorded" : "upload";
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
      type === "image" ? 6 : meta.durationSec,
      type === "audio" ? 0 : meta.width,
      type === "audio" ? 0 : meta.height,
      source,
      now
    );
    const row = db.prepare("SELECT * FROM media_assets WHERE id = ?").get(id);
    res.status(201).json({ asset: mapMediaRow(row) });
  });
  router.delete("/media/:id", requireAuth, (req, res) => {
    const row = db.prepare("SELECT * FROM media_assets WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!row) {
      res.status(404).json({ error: "Media asset not found." });
      return;
    }
    if (row.source !== "starter") {
      const resolved = path4.resolve(row.file_path);
      if (resolved.startsWith(UPLOADS_DIR + path4.sep) && fs4.existsSync(resolved)) {
        fs4.unlinkSync(resolved);
      }
    }
    db.prepare("DELETE FROM media_assets WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ ok: true });
  });
  router.get("/renders", requireAuth, (req, res) => {
    const rows = db.prepare("SELECT * FROM render_jobs WHERE user_id = ? ORDER BY created_at DESC").all(req.user.id);
    res.json({ jobs: rows.map(mapRenderJobRow), presets: EXPORT_PRESETS });
  });
  router.post("/renders", requireAuth, (req, res) => {
    const { projectId, presetId, width, height, fps, bitrateKbps, quality } = req.body;
    const projRow = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(String(projectId ?? ""), req.user.id);
    if (!projRow) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const project = mapProjectRow(projRow);
    const preset = EXPORT_PRESETS.find((p) => p.id === presetId) ?? EXPORT_PRESETS[0];
    const job = enqueueRenderJob({
      userId: req.user.id,
      project,
      presetId: preset.id,
      width: Number(width) || preset.width,
      height: Number(height) || preset.height,
      fps: Number(fps) || preset.fps,
      bitrateKbps: Number(bitrateKbps) || preset.bitrateKbps,
      quality: quality || preset.quality
    });
    res.status(201).json({ job });
  });
  router.post("/renders/:id/retry", requireAuth, (req, res) => {
    const row = db.prepare("SELECT * FROM render_jobs WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!row) {
      res.status(404).json({ error: "Render job not found." });
      return;
    }
    db.prepare("UPDATE render_jobs SET status = ?, progress = 0, error_message = NULL, updated_at = ? WHERE id = ?").run(
      "queued",
      (/* @__PURE__ */ new Date()).toISOString(),
      req.params.id
    );
    setImmediate(() => {
      void processRenderJob(req.params.id);
    });
    const updated = db.prepare("SELECT * FROM render_jobs WHERE id = ?").get(req.params.id);
    res.json({ job: mapRenderJobRow(updated) });
  });
  router.delete("/renders/:id", requireAuth, (req, res) => {
    const row = db.prepare("SELECT output_path FROM render_jobs WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!row) {
      res.status(404).json({ error: "Render job not found." });
      return;
    }
    if (row.output_path) {
      const resolved = path4.resolve(row.output_path);
      if (resolved.startsWith(EXPORTS_DIR + path4.sep) && fs4.existsSync(resolved)) {
        fs4.unlinkSync(resolved);
      }
    }
    db.prepare("DELETE FROM render_jobs WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ ok: true });
  });
  router.get("/calendar", requireAuth, (req, res) => {
    const rows = db.prepare("SELECT * FROM calendar_entries WHERE user_id = ? ORDER BY scheduled_date ASC").all(req.user.id);
    res.json({ entries: rows.map(mapCalendarRow) });
  });
  router.post("/calendar", requireAuth, (req, res) => {
    const body = req.body;
    if (!body.title?.trim() || !body.scheduledDate?.trim()) {
      res.status(400).json({ error: "Title and scheduled date are required." });
      return;
    }
    const id = `cal-${crypto5.randomUUID().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare(`
      INSERT INTO calendar_entries (id, user_id, project_id, title, species, scheduled_date, platform, status, seo_title, seo_description, seo_tags_json, hashtags_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user.id,
      body.projectId ?? null,
      body.title.trim(),
      body.species?.trim() || "Wildlife",
      body.scheduledDate.trim(),
      body.platform || "YouTube Shorts",
      body.status || "planned",
      body.seoTitle ?? "",
      body.seoDescription ?? "",
      JSON.stringify(body.seoTags ?? []),
      JSON.stringify(body.hashtags ?? []),
      now
    );
    const row = db.prepare("SELECT * FROM calendar_entries WHERE id = ?").get(id);
    res.status(201).json({ entry: mapCalendarRow(row) });
  });
  router.patch("/calendar/:id", requireAuth, (req, res) => {
    const existing = db.prepare("SELECT * FROM calendar_entries WHERE id = ? AND user_id = ?").get(req.params.id, req.user.id);
    if (!existing) {
      res.status(404).json({ error: "Calendar entry not found." });
      return;
    }
    const cur = mapCalendarRow(existing);
    const body = req.body;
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
      req.user.id
    );
    const row = db.prepare("SELECT * FROM calendar_entries WHERE id = ?").get(cur.id);
    res.json({ entry: mapCalendarRow(row) });
  });
  router.delete("/calendar/:id", requireAuth, (req, res) => {
    db.prepare("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ ok: true });
  });
  router.get("/youtube/status", requireAuth, async (req, res) => {
    const analytics = await fetchAuthorizedChannelAnalytics(req.user.id);
    const uploads = db.prepare("SELECT * FROM youtube_uploads WHERE user_id = ? ORDER BY created_at DESC").all(req.user.id).map(mapYouTubeUploadRow);
    res.json({
      oauthConfigured: isYouTubeOAuthConfigured(),
      analytics,
      uploads
    });
  });
  router.get("/youtube/auth-url", requireAuth, (req, res) => {
    try {
      const origin = `${req.protocol}://${req.get("host")}`;
      const url = buildYouTubeAuthUrl(req.user.id, origin);
      res.json({ url });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "YouTube OAuth not configured." });
    }
  });
  router.post("/youtube/disconnect", requireAuth, (req, res) => {
    db.prepare("DELETE FROM youtube_connections WHERE user_id = ?").run(req.user.id);
    res.json({ ok: true });
  });
  router.post("/youtube/upload", requireAuth, async (req, res) => {
    try {
      const {
        projectId,
        renderJobId,
        title,
        description,
        tags,
        privacyStatus,
        scheduledAt,
        userAuthorizedConfirmation
      } = req.body;
      if (!renderJobId || !title?.trim()) {
        res.status(400).json({ error: "A completed render export and video title are required." });
        return;
      }
      const upload = await uploadVideoToYouTube({
        userId: req.user.id,
        projectId: projectId ?? null,
        renderJobId,
        title: title.trim(),
        description: description ?? "",
        tags: tags ?? [],
        privacyStatus: privacyStatus ?? "private",
        scheduledAt: scheduledAt ?? null,
        userAuthorizedConfirmation: Boolean(userAuthorizedConfirmation)
      });
      res.status(201).json({ upload });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "YouTube upload failed." });
    }
  });
  router.get("/youtube/videos", requireAuth, async (req, res) => {
    try {
      const videos = await fetchMyYouTubeVideos(req.user.id);
      res.json({ videos });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Failed to fetch YouTube videos." });
    }
  });
  router.patch("/youtube/videos/:videoId", requireAuth, async (req, res) => {
    try {
      const { title, description, tags, privacyStatus, scheduledPublishAt, categoryId, userConfirmedUpdate } = req.body;
      if (!title?.trim()) {
        res.status(400).json({ error: "Video title is required." });
        return;
      }
      const video = await updateMyYouTubeVideo({
        userId: req.user.id,
        videoId: req.params.videoId,
        title: title.trim(),
        description: description ?? "",
        tags: Array.isArray(tags) ? tags : [],
        privacyStatus: privacyStatus ?? "private",
        scheduledPublishAt: scheduledPublishAt ?? null,
        categoryId,
        userConfirmedUpdate: Boolean(userConfirmedUpdate)
      });
      res.json({ video });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Failed to update YouTube video." });
    }
  });
  router.post(
    "/youtube/videos/:videoId/thumbnail",
    requireAuth,
    thumbnailMemoryUpload.single("thumbnail"),
    async (req, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: "Thumbnail image file (JPEG/PNG under 2 MB) is required." });
          return;
        }
        const result = await replaceYouTubeThumbnail({
          userId: req.user.id,
          videoId: req.params.videoId,
          imageBuffer: req.file.buffer,
          mimeType: req.file.mimetype
        });
        res.json(result);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : "Failed to replace thumbnail." });
      }
    }
  );
  router.get("/sync/status", requireAuth, (req, res) => {
    const userId = req.user.id;
    const projRow = db.prepare("SELECT COUNT(*) as cnt, MAX(updated_at) as last_updated FROM projects WHERE user_id = ?").get(userId);
    const mutRow = db.prepare("SELECT COUNT(*) as cnt, MAX(processed_at) as last_sync FROM processed_sync_mutations WHERE user_id = ?").get(userId);
    res.json({
      syncState: "synced",
      serverTimestamp: (/* @__PURE__ */ new Date()).toISOString(),
      projectCount: projRow.cnt,
      lastProjectUpdate: projRow.last_updated,
      processedMutations: mutRow.cnt,
      lastMutationSync: mutRow.last_sync
    });
  });
  router.get("/sync/pull", requireAuth, async (req, res) => {
    const userId = req.user.id;
    const since = typeof req.query.since === "string" && req.query.since.trim() ? req.query.since.trim() : null;
    const userRow = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    const projects = since ? db.prepare("SELECT * FROM projects WHERE user_id = ? AND updated_at > ? ORDER BY updated_at DESC").all(userId, since) : db.prepare("SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC").all(userId);
    const media = db.prepare("SELECT * FROM media_assets WHERE user_id = ? ORDER BY created_at DESC").all(userId);
    const renders = db.prepare("SELECT * FROM render_jobs WHERE user_id = ? ORDER BY created_at DESC").all(userId);
    const calendar = db.prepare("SELECT * FROM calendar_entries WHERE user_id = ? ORDER BY scheduled_date ASC").all(userId);
    const ytConn = getYouTubeConnection(userId);
    res.json({
      serverTimestamp: (/* @__PURE__ */ new Date()).toISOString(),
      profile: mapUserRow(userRow),
      projects: projects.map(mapProjectRow),
      mediaAssets: media.map(mapMediaRow),
      renderJobs: renders.map(mapRenderJobRow),
      calendarEntries: calendar.map(mapCalendarRow),
      youtubeConnected: ytConn.connected,
      youtubeChannelTitle: ytConn.channelTitle
    });
  });
  router.post("/sync/push", requireAuth, (req, res) => {
    const userId = req.user.id;
    const { mutations } = req.body;
    if (!Array.isArray(mutations)) {
      res.status(400).json({ error: "mutations array is required." });
      return;
    }
    const applied = [];
    const duplicates = [];
    const conflicts = [];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    for (const mut of mutations) {
      if (!mut?.mutationId || !mut?.entity || !mut?.id) continue;
      const already = db.prepare("SELECT mutation_id FROM processed_sync_mutations WHERE mutation_id = ? AND user_id = ?").get(mut.mutationId, userId);
      if (already) {
        duplicates.push(mut.mutationId);
        continue;
      }
      if (mut.entity === "project") {
        if (mut.action === "delete") {
          db.prepare("DELETE FROM projects WHERE id = ? AND user_id = ?").run(mut.id, userId);
          applied.push(mut.mutationId);
        } else if (mut.action === "upsert" && mut.payload) {
          const existing = db.prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?").get(mut.id, userId);
          if (existing) {
            const serverUpdated = String(existing.updated_at);
            if (mut.clientUpdatedAt && new Date(mut.clientUpdatedAt).getTime() < new Date(serverUpdated).getTime()) {
              conflicts.push({
                id: mut.id,
                entity: "project",
                reason: "Server holds a newer timestamp.",
                serverUpdatedAt: serverUpdated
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
                p.aiContent !== void 0 ? p.aiContent ? JSON.stringify(p.aiContent) : null : cur.aiContent ? JSON.stringify(cur.aiContent) : null,
                JSON.stringify(p.colorGrade ?? cur.colorGrade),
                mut.originDevice ?? "sync",
                mut.clientUpdatedAt || now,
                mut.id,
                userId
              );
              applied.push(mut.mutationId);
            }
          } else {
            const p = mut.payload;
            const defaultTimeline = {
              tracks: [
                { id: "track-v1", name: "V1 Main Video", type: "video", muted: false, locked: false, volume: 1, clips: [] },
                { id: "track-v2", name: "V2 B-Roll / Overlay", type: "overlay", muted: false, locked: false, volume: 1, clips: [] },
                { id: "track-a1", name: "A1 Voiceover", type: "audio", muted: false, locked: false, volume: 1, clips: [] },
                { id: "track-a2", name: "A2 Music & SFX", type: "music", muted: false, locked: false, volume: 0.5, clips: [] },
                { id: "track-t1", name: "T1 Subtitles & Titles", type: "text", muted: false, locked: false, volume: 1, clips: [] }
              ],
              totalDurationSec: Number(p.durationSec ?? 0)
            };
            db.prepare(`
              INSERT INTO projects (id, user_id, title, species, topic, mode, language, aspect_ratio, fps, duration_sec, thumbnail_url, status, timeline_json, ai_content_json, color_grade_json, version, sync_origin, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
            `).run(
              mut.id,
              userId,
              String(p.title ?? "Synced Wildlife Project"),
              String(p.species ?? STARTER_SPECIES[0].name),
              String(p.topic ?? "Wildlife Documentary"),
              String(p.mode ?? "hybrid"),
              String(p.language ?? "en"),
              String(p.aspectRatio ?? "9:16"),
              Number(p.fps ?? 30),
              Number(p.durationSec ?? 0),
              String(p.thumbnailUrl ?? STARTER_SPECIES[0].starterImageUrl),
              String(p.status ?? "draft"),
              JSON.stringify(p.timeline ?? defaultTimeline),
              p.aiContent ? JSON.stringify(p.aiContent) : null,
              JSON.stringify(p.colorGrade ?? COLOR_GRADE_PRESETS[0].settings),
              mut.originDevice ?? "sync",
              String(p.createdAt ?? mut.clientUpdatedAt ?? now),
              mut.clientUpdatedAt || now
            );
            applied.push(mut.mutationId);
          }
        }
      } else if (mut.entity === "calendar") {
        if (mut.action === "delete") {
          db.prepare("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?").run(mut.id, userId);
          applied.push(mut.mutationId);
        } else if (mut.action === "upsert" && mut.payload) {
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
            String(p.title ?? "Scheduled Release"),
            String(p.species ?? "Wildlife"),
            String(p.scheduledDate ?? now.slice(0, 10)),
            String(p.platform ?? "YouTube Shorts"),
            String(p.status ?? "planned"),
            String(p.seoTitle ?? ""),
            String(p.seoDescription ?? ""),
            JSON.stringify(Array.isArray(p.seoTags) ? p.seoTags : []),
            JSON.stringify(Array.isArray(p.hashtags) ? p.hashtags : []),
            mut.clientUpdatedAt || now,
            String(p.createdAt ?? now)
          );
          applied.push(mut.mutationId);
        }
      } else if (mut.entity === "profile" && mut.action === "upsert" && mut.payload) {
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
    const latestProjects = db.prepare("SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC").all(userId).map(mapProjectRow);
    res.json({
      ok: true,
      serverTimestamp: (/* @__PURE__ */ new Date()).toISOString(),
      applied,
      duplicates,
      conflicts,
      projects: latestProjects
    });
  });
  router.get("/notifications", requireAuth, (req, res) => {
    const rows = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30").all(req.user.id);
    res.json({
      notifications: rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        title: String(r.title),
        message: String(r.message),
        category: String(r.category),
        isRead: Number(r.is_read) === 1,
        createdAt: String(r.created_at)
      }))
    });
  });
  router.post("/notifications/read-all", requireAuth, (req, res) => {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(req.user.id);
    res.json({ ok: true });
  });
  router.get("/backup/export", requireAuth, (req, res) => {
    const userId = req.user.id;
    const projects = db.prepare("SELECT * FROM projects WHERE user_id = ?").all(userId).map(mapProjectRow);
    const calendar = db.prepare("SELECT * FROM calendar_entries WHERE user_id = ?").all(userId).map(mapCalendarRow);
    const payload = {
      app: "ANIMAL BYTE AI \u2014 Creator Studio",
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      projects,
      calendar
    };
    res.setHeader("Content-Disposition", `attachment; filename="animal-byte-ai-backup-${Date.now()}.json"`);
    res.json(payload);
  });
  router.post("/backup/restore", requireAuth, (req, res) => {
    const userId = req.user.id;
    const { projects, calendar } = req.body;
    if (!Array.isArray(projects)) {
      res.status(400).json({ error: "Invalid backup payload: projects array missing." });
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
        p.species || "Wildlife",
        p.topic || "Documentary",
        p.mode || "hybrid",
        p.language || "en",
        p.aspectRatio || "9:16",
        p.fps || 30,
        p.durationSec || 24,
        p.thumbnailUrl || STARTER_SPECIES[0].starterImageUrl,
        p.status || "draft",
        JSON.stringify(p.timeline),
        p.aiContent ? JSON.stringify(p.aiContent) : null,
        JSON.stringify(p.colorGrade ?? COLOR_GRADE_PRESETS[0].settings),
        p.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
        (/* @__PURE__ */ new Date()).toISOString()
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
          c.species || "Wildlife",
          c.scheduledDate,
          c.platform || "YouTube Shorts",
          c.status || "planned",
          c.seoTitle || "",
          c.seoDescription || "",
          JSON.stringify(c.seoTags ?? []),
          JSON.stringify(c.hashtags ?? []),
          c.createdAt || (/* @__PURE__ */ new Date()).toISOString()
        );
      }
    }
    addNotification(userId, "Workspace Restored", `Restored ${restoredProjects} project(s) from backup.`, "system");
    res.json({ restoredProjects });
  });
  const COMPLETE_ZIP_FILENAME = "ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip";
  router.get("/deliverables/status", requireAuth, (_req, res) => {
    const bundleRoot = path4.resolve(ROOT_DIR, "ANIMAL_BYTE_AI");
    const rootWorkflowPath = path4.resolve(ROOT_DIR, ".github", "workflows", "build-distributables.yml");
    const bundleWorkflowPath = path4.resolve(bundleRoot, ".github", "workflows", "build-distributables.yml");
    if (fs4.existsSync(rootWorkflowPath) && !fs4.existsSync(bundleWorkflowPath)) {
      try {
        syncDeliverablesBundle();
      } catch {
      }
    }
    const zipPath = path4.resolve(STORAGE_DIR, COMPLETE_ZIP_FILENAME);
    const webDist = path4.resolve(ROOT_DIR, "dist", "index.html");
    const validation = validateZipFile(zipPath);
    const winReleaseDir = path4.resolve(bundleRoot, "windows", "release");
    const winExe = fs4.existsSync(winReleaseDir) ? fs4.readdirSync(winReleaseDir).find((f) => f.toLowerCase().endsWith(".exe")) ?? null : null;
    const apkCandidates = [
      path4.resolve(bundleRoot, "android", "build", "app", "outputs", "flutter-apk", "ANIMAL BYTE AI.apk"),
      path4.resolve(bundleRoot, "android", "build", "app", "outputs", "flutter-apk", "app-release.apk")
    ];
    const foundApkPath = apkCandidates.find((p) => fs4.existsSync(p)) ?? null;
    const apkExists = Boolean(foundApkPath);
    const workflowReady = fs4.existsSync(rootWorkflowPath) && fs4.existsSync(bundleWorkflowPath);
    res.json({
      structurePresent: fs4.existsSync(bundleRoot),
      webProductionBuilt: fs4.existsSync(webDist),
      zipExists: validation.valid,
      zipFileName: COMPLETE_ZIP_FILENAME,
      zipSizeBytes: validation.valid ? validation.sizeBytes : 0,
      zipEntryCount: validation.entryCount,
      zipDownloadUrl: "/api/deliverables/download-zip",
      bundleSizeBytes: getDirectorySizeBytes(bundleRoot),
      githubWorkflowPath: workflowReady ? ".github/workflows/build-distributables.yml" : null,
      githubWorkflowInZip: validation.valid && validation.hasWorkflow,
      cloudLimits: {
        architecture: "Free-first Cross-Network HTTPS (Web + Windows EXE + Android APK)",
        publicCloudUrl: process.env.APP_URL || null,
        freeTierNotes: [
          "Cloud Sync API operates over public HTTPS with zero LAN/localhost dependency across mobile & desktop networks.",
          "Supabase Free Tier limits: 500 MB PostgreSQL metadata storage, 1 GB cloud object storage, 5 GB egress/month.",
          "Heavy MP4 video encoding runs locally on Windows (bundled ffmpeg-static) or Android (FFmpegKit) and optionally on this server."
        ]
      },
      platforms: [
        {
          id: "web",
          name: "Responsive Website & Cloud Sync Backend",
          compiled: fs4.existsSync(webDist),
          artifact: "dist/ (Vite + Express + SQLite/Postgres Schema + FFmpeg)",
          downloadUrl: fs4.existsSync(webDist) ? "/api/deliverables/download-zip" : null,
          note: fs4.existsSync(webDist) ? "Production web & backend build verified and active." : "Development server active; run npm run build to generate dist/."
        },
        {
          id: "windows",
          name: "Windows Desktop App (ANIMAL BYTE AI.exe)",
          compiled: Boolean(winExe),
          artifact: winExe ? `ANIMAL_BYTE_AI/windows/release/${winExe}` : "ANIMAL_BYTE_AI/windows/ (electron/main.ts, electron-builder.yml)",
          downloadUrl: winExe ? "/api/deliverables/artifact/windows" : null,
          note: winExe ? "Compiled Windows NSIS installer EXE verified on disk." : workflowReady ? "Not compiled in this Linux container (no Windows/NSIS/Wine tooling). GitHub Actions workflow (.github/workflows/build-distributables.yml) builds ANIMAL BYTE AI.exe on windows-latest." : "Not compiled in this Linux container and GitHub Actions workflow file is missing."
        },
        {
          id: "android",
          name: "Android Application (ANIMAL BYTE AI.apk)",
          compiled: apkExists,
          artifact: foundApkPath ? path4.relative(ROOT_DIR, foundApkPath) : "ANIMAL_BYTE_AI/android/ (lib/main.dart, AndroidManifest.xml, build.gradle.kts)",
          downloadUrl: apkExists ? "/api/deliverables/artifact/android" : null,
          note: apkExists ? "Compiled Android release APK verified on disk." : workflowReady ? "Not compiled in this Linux container (Flutter SDK and Android SDK are not installed). GitHub Actions workflow (.github/workflows/build-distributables.yml) builds ANIMAL BYTE AI.apk on ubuntu-latest." : "Not compiled in this Linux container and GitHub Actions workflow file is missing."
        }
      ]
    });
  });
  router.get("/deliverables/artifact/:platform", (req, res) => {
    const bundleRoot = path4.resolve(ROOT_DIR, "ANIMAL_BYTE_AI");
    const platform = req.params.platform;
    if (platform === "windows") {
      const winReleaseDir = path4.resolve(bundleRoot, "windows", "release");
      const winExe = fs4.existsSync(winReleaseDir) ? fs4.readdirSync(winReleaseDir).find((f) => f.toLowerCase().endsWith(".exe")) : void 0;
      if (!winExe) {
        res.status(404).json({ error: "Compiled Windows EXE is not present in this environment. Run GitHub Actions windows-latest job." });
        return;
      }
      res.download(path4.resolve(winReleaseDir, winExe), "ANIMAL BYTE AI.exe");
      return;
    }
    if (platform === "android") {
      const apkCandidates = [
        path4.resolve(bundleRoot, "android", "build", "app", "outputs", "flutter-apk", "ANIMAL BYTE AI.apk"),
        path4.resolve(bundleRoot, "android", "build", "app", "outputs", "flutter-apk", "app-release.apk")
      ];
      const apkPath = apkCandidates.find((p) => fs4.existsSync(p));
      if (!apkPath) {
        res.status(404).json({ error: "Compiled Android APK is not present in this environment. Run GitHub Actions ubuntu-latest job." });
        return;
      }
      res.download(apkPath, "ANIMAL BYTE AI.apk");
      return;
    }
    res.status(404).json({ error: "Unknown artifact platform." });
  });
  router.post("/deliverables/build-zip", requireAuth, async (_req, res) => {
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
        zipDownloadUrl: "/api/deliverables/download-zip"
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to package ZIP." });
    }
  });
  const handleDownloadCompleteZip = async (req, res) => {
    try {
      const zipPath = path4.resolve(STORAGE_DIR, COMPLETE_ZIP_FILENAME);
      let validation = validateZipFile(zipPath);
      if (!validation.valid) {
        await createDeliverablesZip();
        validation = validateZipFile(zipPath);
      }
      if (!validation.valid) {
        res.status(500).json({ error: `ZIP archive validation failed: ${validation.reason}` });
        return;
      }
      const stat = fs4.statSync(zipPath);
      res.status(200);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="${COMPLETE_ZIP_FILENAME}"`);
      res.setHeader("Content-Length", String(stat.size));
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      const stream = fs4.createReadStream(zipPath);
      stream.on("error", (streamErr) => {
        if (!res.headersSent) {
          res.status(500).json({ error: streamErr.message || "Failed to read ZIP archive." });
        } else {
          res.destroy(streamErr);
        }
      });
      res.on("close", () => {
        if (!stream.destroyed) {
          stream.destroy();
        }
      });
      stream.pipe(res);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({ error: err instanceof Error ? err.message : "Failed to download ZIP." });
      }
    }
  };
  router.get("/deliverables/download-zip", handleDownloadCompleteZip);
  router.get("/deliverables/download-complete-zip", handleDownloadCompleteZip);
  return router;
}
var MIN_VALID_ZIP_BYTES = 100 * 1024;
var activeZipBuildPromise = null;
var REQUIRED_ZIP_ENTRIES = [
  "ANIMAL_BYTE_AI/.github/workflows/build-distributables.yml",
  "ANIMAL_BYTE_AI/README.md",
  "ANIMAL_BYTE_AI/.gitignore",
  "ANIMAL_BYTE_AI/.env.example",
  "ANIMAL_BYTE_AI/cloud/supabase_schema.sql",
  "ANIMAL_BYTE_AI/documentation/INSTALLATION.md",
  "ANIMAL_BYTE_AI/documentation/DEPLOYMENT.md",
  "ANIMAL_BYTE_AI/documentation/TROUBLESHOOTING.md",
  "ANIMAL_BYTE_AI/documentation/ARCHITECTURE_AND_API.md",
  "ANIMAL_BYTE_AI/windows/electron-builder.yml",
  "ANIMAL_BYTE_AI/windows/package.json",
  "ANIMAL_BYTE_AI/android/pubspec.yaml",
  "ANIMAL_BYTE_AI/android/android/app/build.gradle.kts",
  "ANIMAL_BYTE_AI/build-scripts/build-windows.ps1",
  "ANIMAL_BYTE_AI/build-scripts/build-android.sh"
];
var FORBIDDEN_ZIP_PATTERNS = [
  /(^|\/)\.env$/i,
  /(^|\/)\.env\.(?!example$)[^/]+$/i,
  /\.db(-wal|-shm)?$/i,
  /\.jks$/i,
  /\.keystore$/i,
  /(^|\/)key\.properties$/i,
  /(^|\/)node_modules(\/|$)/i,
  /(^|\/)\.git(\/|$)/i
];
function validateZipFile(zipPath) {
  if (!fs4.existsSync(zipPath)) {
    return { valid: false, sizeBytes: 0, entryCount: 0, hasWorkflow: false, reason: "ZIP file does not exist." };
  }
  const stat = fs4.statSync(zipPath);
  if (!stat.isFile() || stat.size < MIN_VALID_ZIP_BYTES) {
    return {
      valid: false,
      sizeBytes: stat.size,
      entryCount: 0,
      hasWorkflow: false,
      reason: `ZIP file is empty or unexpectedly small (${stat.size} bytes).`
    };
  }
  const rootWorkflowPath = path4.resolve(ROOT_DIR, ".github", "workflows", "build-distributables.yml");
  if (fs4.existsSync(rootWorkflowPath)) {
    const workflowStat = fs4.statSync(rootWorkflowPath);
    if (workflowStat.mtimeMs > stat.mtimeMs + 1e3) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount: 0,
        hasWorkflow: false,
        reason: "Cached ZIP is older than updated .github/workflows/build-distributables.yml."
      };
    }
  }
  const fd = fs4.openSync(zipPath, "r");
  try {
    const header = Buffer.alloc(4);
    fs4.readSync(fd, header, 0, 4, 0);
    if (header[0] !== 80 || header[1] !== 75 || header[2] !== 3 || header[3] !== 4) {
      return { valid: false, sizeBytes: stat.size, entryCount: 0, hasWorkflow: false, reason: "Invalid ZIP header signature." };
    }
    const tailLen = Math.min(stat.size, 65558);
    const tail = Buffer.alloc(tailLen);
    fs4.readSync(fd, tail, 0, tailLen, stat.size - tailLen);
    let eocdOffset = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (tail[i] === 80 && tail[i + 1] === 75 && tail[i + 2] === 5 && tail[i + 3] === 6) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      return { valid: false, sizeBytes: stat.size, entryCount: 0, hasWorkflow: false, reason: "Missing ZIP End of Central Directory." };
    }
    const entryCount = tail.readUInt16LE(eocdOffset + 10);
    if (entryCount < 15) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount,
        hasWorkflow: false,
        reason: `ZIP contains too few entries (${entryCount}).`
      };
    }
    const cdSize = tail.readUInt32LE(eocdOffset + 12);
    const cdOffset = tail.readUInt32LE(eocdOffset + 16);
    const entryNames = /* @__PURE__ */ new Set();
    if (cdSize > 0 && cdOffset + cdSize <= stat.size) {
      const cdBuf = Buffer.alloc(cdSize);
      fs4.readSync(fd, cdBuf, 0, cdSize, cdOffset);
      let cursor = 0;
      while (cursor + 46 <= cdBuf.length) {
        if (cdBuf[cursor] !== 80 || cdBuf[cursor + 1] !== 75 || cdBuf[cursor + 2] !== 1 || cdBuf[cursor + 3] !== 2) {
          break;
        }
        const nameLen = cdBuf.readUInt16LE(cursor + 28);
        const extraLen = cdBuf.readUInt16LE(cursor + 30);
        const commentLen = cdBuf.readUInt16LE(cursor + 32);
        const nameStart = cursor + 46;
        const nameEnd = nameStart + nameLen;
        if (nameEnd > cdBuf.length) break;
        entryNames.add(cdBuf.subarray(nameStart, nameEnd).toString("utf-8"));
        cursor = nameEnd + extraLen + commentLen;
      }
    }
    const sensitiveLeak = Array.from(entryNames).find(
      (entry) => FORBIDDEN_ZIP_PATTERNS.some((pattern) => pattern.test(entry))
    );
    if (sensitiveLeak) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount,
        hasWorkflow: false,
        reason: `ZIP security validation blocked excluded file: ${sensitiveLeak}`
      };
    }
    const hasWorkflow = entryNames.has("ANIMAL_BYTE_AI/.github/workflows/build-distributables.yml");
    const missingRequired = REQUIRED_ZIP_ENTRIES.filter((reqEntry) => !entryNames.has(reqEntry));
    if (missingRequired.length > 0) {
      return {
        valid: false,
        sizeBytes: stat.size,
        entryCount,
        hasWorkflow,
        reason: `ZIP missing required entries: ${missingRequired.join(", ")}`
      };
    }
    return { valid: true, sizeBytes: stat.size, entryCount, hasWorkflow };
  } finally {
    fs4.closeSync(fd);
  }
}
function syncDeliverablesBundle() {
  const bundleRoot = path4.resolve(ROOT_DIR, "ANIMAL_BYTE_AI");
  if (!fs4.existsSync(bundleRoot)) {
    fs4.mkdirSync(bundleRoot, { recursive: true });
  }
  const websiteDir = path4.resolve(bundleRoot, "website");
  fs4.mkdirSync(websiteDir, { recursive: true });
  const srcDir = path4.resolve(ROOT_DIR, "src");
  if (fs4.existsSync(srcDir)) {
    fs4.cpSync(srcDir, path4.resolve(websiteDir, "src"), { recursive: true, force: true });
  }
  const distDir = path4.resolve(ROOT_DIR, "dist");
  if (fs4.existsSync(distDir)) {
    fs4.cpSync(distDir, path4.resolve(websiteDir, "dist"), { recursive: true, force: true });
  }
  for (const file of ["index.html", "package.json", "tsconfig.json", "vite.config.ts", "metadata.json"]) {
    const srcFile = path4.resolve(ROOT_DIR, file);
    if (fs4.existsSync(srcFile)) {
      fs4.copyFileSync(srcFile, path4.resolve(websiteDir, file));
    }
  }
  const backendSrc = path4.resolve(ROOT_DIR, "backend");
  const backendDst = path4.resolve(bundleRoot, "backend");
  if (fs4.existsSync(backendSrc)) {
    fs4.cpSync(backendSrc, backendDst, { recursive: true, force: true });
  }
  const serverEntry = path4.resolve(ROOT_DIR, "server.ts");
  if (fs4.existsSync(serverEntry)) {
    fs4.copyFileSync(serverEntry, path4.resolve(backendDst, "server.ts"));
  }
  const compiledServer = path4.resolve(ROOT_DIR, "dist", "server.js");
  if (fs4.existsSync(compiledServer)) {
    fs4.copyFileSync(compiledServer, path4.resolve(backendDst, "server.js"));
    fs4.copyFileSync(compiledServer, path4.resolve(backendDst, "server.mjs"));
  }
  const sharedSrc = path4.resolve(ROOT_DIR, "shared");
  if (fs4.existsSync(sharedSrc)) {
    fs4.cpSync(sharedSrc, path4.resolve(bundleRoot, "shared"), { recursive: true, force: true });
  }
  const dbDst = path4.resolve(bundleRoot, "database");
  fs4.mkdirSync(dbDst, { recursive: true });
  for (const dbFile of ["schema.sql", "db.ts"]) {
    const srcDbFile = path4.resolve(ROOT_DIR, "database", dbFile);
    if (fs4.existsSync(srcDbFile)) {
      fs4.copyFileSync(srcDbFile, path4.resolve(dbDst, dbFile));
    }
  }
  const assetsSrc = path4.resolve(ROOT_DIR, "src", "assets");
  if (fs4.existsSync(assetsSrc)) {
    fs4.cpSync(assetsSrc, path4.resolve(bundleRoot, "assets"), { recursive: true, force: true });
  }
  const workflowsSrc = path4.resolve(ROOT_DIR, ".github", "workflows");
  if (fs4.existsSync(workflowsSrc)) {
    fs4.cpSync(workflowsSrc, path4.resolve(bundleRoot, ".github", "workflows"), { recursive: true, force: true });
  }
  for (const rootCopyFile of [".env.example", ".gitignore"]) {
    const srcCopy = path4.resolve(ROOT_DIR, rootCopyFile);
    if (fs4.existsSync(srcCopy)) {
      fs4.copyFileSync(srcCopy, path4.resolve(bundleRoot, rootCopyFile));
    }
  }
}
function collectBundleFiles(dirPath, bundleRoot, files) {
  const entries = fs4.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const lower = entry.name.toLowerCase();
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".dart_tool" || entry.name === "release" || entry.name === "dist-electron" || entry.name === "dist-artifacts" || lower.startsWith(".env") && lower !== ".env.example" || lower === "key.properties" || lower.endsWith(".db") || lower.endsWith(".db-wal") || lower.endsWith(".db-shm") || lower.endsWith(".jks") || lower.endsWith(".keystore")) {
      continue;
    }
    const fullPath = path4.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectBundleFiles(fullPath, bundleRoot, files);
    } else if (entry.isFile()) {
      const rel = path4.relative(bundleRoot, fullPath).split(path4.sep).join("/");
      files.push({ fullPath, arcName: `ANIMAL_BYTE_AI/${rel}` });
    }
  }
}
async function createDeliverablesZip() {
  if (activeZipBuildPromise) {
    return activeZipBuildPromise;
  }
  activeZipBuildPromise = (async () => {
    syncDeliverablesBundle();
    const bundleRoot = path4.resolve(ROOT_DIR, "ANIMAL_BYTE_AI");
    const zipPath = path4.resolve(STORAGE_DIR, "ANIMAL_BYTE_AI_COMPLETE_RELEASE.zip");
    const legacyZipPath = path4.resolve(STORAGE_DIR, "ANIMAL_BYTE_AI_Release.zip");
    const tempZipPath = path4.resolve(STORAGE_DIR, `ANIMAL_BYTE_AI_COMPLETE_RELEASE.tmp-${crypto5.randomUUID().slice(0, 8)}.zip`);
    if (!fs4.existsSync(bundleRoot)) {
      throw new Error("ANIMAL_BYTE_AI deliverable directory has not been generated yet.");
    }
    const bundleFiles = [];
    collectBundleFiles(bundleRoot, bundleRoot, bundleFiles);
    if (bundleFiles.length < 15) {
      throw new Error(`Deliverable folder has insufficient files (${bundleFiles.length}).`);
    }
    try {
      await new Promise((resolve, reject) => {
        const output = fs4.createWriteStream(tempZipPath);
        const archive = new ZipArchive({ zlib: { level: 6 } });
        let settled = false;
        const fail = (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        };
        output.on("close", () => {
          if (settled) return;
          settled = true;
          resolve();
        });
        output.on("error", fail);
        archive.on("error", fail);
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
      fs4.renameSync(tempZipPath, zipPath);
      if (fs4.existsSync(legacyZipPath)) {
        try {
          fs4.unlinkSync(legacyZipPath);
        } catch {
        }
      }
      return zipPath;
    } catch (err) {
      if (fs4.existsSync(tempZipPath)) {
        fs4.unlinkSync(tempZipPath);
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

// server.ts
async function startServer() {
  initDatabase();
  const app = express2();
  app.set("trust proxy", true);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const configuredAppUrl = process.env.APP_URL?.trim();
    const isAllowed = !origin || origin === "null" || origin.startsWith("http://127.0.0.1:") || origin.startsWith("http://localhost:") || origin.startsWith("https://ais-") || origin.endsWith(".pages.dev") || origin.endsWith(".run.app") || configuredAppUrl && origin === configuredAppUrl.replace(/\/+$/, "");
    if (origin && isAllowed) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express2.json({ limit: "25mb" }));
  app.use(express2.urlencoded({ extended: true }));
  app.use("/storage", express2.static(STORAGE_DIR));
  app.use("/src/assets", express2.static(path5.resolve(ROOT_DIR, "src/assets")));
  app.use("/api", createApiRouter());
  const isProd = process.env.NODE_ENV === "production" && fs5.existsSync(path5.resolve(ROOT_DIR, "dist/index.html"));
  if (isProd) {
    const distDir = path5.resolve(ROOT_DIR, "dist");
    app.use(express2.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path5.resolve(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true"
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const port = Number(process.env.PORT) || 3e3;
  app.listen(port, "0.0.0.0", () => {
    console.log(`ANIMAL BYTE AI \u2014 Creator Studio running on http://0.0.0.0:${port}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start ANIMAL BYTE AI server:", err);
  process.exit(1);
});
