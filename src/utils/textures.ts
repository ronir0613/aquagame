import * as THREE from 'three';
import { SUBSTRATE_MAP } from '../data/decorations';
import { FISH_SPECIES_MAP } from '../data/fish';
import type { FishSpeciesId, SubstrateId } from '../types/game';

const substrateTexCache = new Map<SubstrateId, THREE.CanvasTexture>();
const fishTexCache = new Map<FishSpeciesId, THREE.CanvasTexture>();
let oakWoodTex: THREE.CanvasTexture | null = null;
let rockTex: THREE.CanvasTexture | null = null;
let barkTex: THREE.CanvasTexture | null = null;

function makeNoiseRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getSubstrateTexture(id: SubstrateId): THREE.CanvasTexture {
  const existing = substrateTexCache.get(id);
  if (existing) return existing;

  const def = SUBSTRATE_MAP[id];
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeNoiseRand(id.length * 1337 + 42);

  ctx.fillStyle = def.baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic ripple bands
  for (let y = 0; y < size; y += 6) {
    const wave = Math.sin((y / size) * Math.PI * 6) * 0.06;
    ctx.fillStyle = wave > 0 ? `rgba(255,250,235,${wave})` : `rgba(30,22,15,${-wave})`;
    ctx.fillRect(0, y, size, 4);
  }

  // Fine mineral grain speckles
  const grainCount = id === 'basalt_gravel' || id === 'terracotta_soil' ? 2800 : 4200;
  const minR = id === 'basalt_gravel' ? 1.4 : 0.8;
  const maxR = id === 'basalt_gravel' ? 3.8 : 2.1;

  for (let i = 0; i < grainCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = minR + rand() * (maxR - minR);
    ctx.fillStyle = rand() > 0.45 ? def.grainColorA : def.grainColorB;
    ctx.globalAlpha = 0.25 + rand() * 0.45;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 1.8);
  tex.needsUpdate = true;
  substrateTexCache.set(id, tex);
  return tex;
}

export function getOakWoodTexture(): THREE.CanvasTexture {
  if (oakWoodTex) return oakWoodTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = makeNoiseRand(919);

  ctx.fillStyle = '#8b6a4a';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const shade = (Math.sin(y * 0.11) + Math.sin(y * 0.37)) * 8 + (rand() - 0.5) * 10;
    const r = Math.min(255, Math.max(0, 134 + shade));
    const g = Math.min(255, Math.max(0, 102 + shade * 0.8));
    const b = Math.min(255, Math.max(0, 72 + shade * 0.6));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, 256, 2);
  }

  // Soft plank grain streaks
  ctx.strokeStyle = 'rgba(58,38,20,0.2)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 32; i++) {
    const y0 = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(80, y0 + (rand() - 0.5) * 14, 175, y0 + (rand() - 0.5) * 14, 256, y0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.needsUpdate = true;
  oakWoodTex = tex;
  return tex;
}

export function getRockTexture(): THREE.CanvasTexture {
  if (rockTex) return rockTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const rand = makeNoiseRand(404);

  ctx.fillStyle = '#8b8f8c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 1 + rand() * 4;
    const lum = 100 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgba(${lum},${lum + 2},${lum - 1},0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  rockTex = tex;
  return tex;
}

export function getBarkTexture(): THREE.CanvasTexture {
  if (barkTex) return barkTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const rand = makeNoiseRand(777);
  ctx.fillStyle = '#6f5137';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 3) {
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? 'rgba(48,32,18,0.28)' : 'rgba(155,118,82,0.22)';
    ctx.fillRect(x, 0, 2 + rand() * 2, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  barkTex = tex;
  return tex;
}

/**
 * Generates crisp species-specific markings onto a body UV canvas.
 * LatheGeometry UVs map u around the body and v along the nose-to-tail axis (0=tail, 1=nose).
 */
export function getFishBodyTexture(speciesId: FishSpeciesId): THREE.CanvasTexture {
  const cached = fishTexCache.get(speciesId);
  if (cached) return cached;

  const s = FISH_SPECIES_MAP[speciesId];
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Smooth base body gradient (y: 0=top dorsal, h=belly; x: 0=tail, w=head)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, s.secondaryColor);
  bg.addColorStop(0.45, s.primaryColor);
  bg.addColorStop(1, '#e8e4da');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  switch (s.stripeStyle) {
    case 'neon': {
      // Iconic Neon Tetra electric cyan stripe + crimson lower tail band
      ctx.fillStyle = '#dce8ea';
      ctx.fillRect(0, 0, w, h);
      const dorsal = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      dorsal.addColorStop(0, '#4f6d78');
      dorsal.addColorStop(1, 'rgba(79,109,120,0)');
      ctx.fillStyle = dorsal;
      ctx.fillRect(0, 0, w, h * 0.36);

      ctx.fillStyle = '#18b6d9';
      ctx.fillRect(w * 0.14, h * 0.31, w * 0.78, h * 0.16);
      ctx.fillStyle = '#d93d3d';
      ctx.fillRect(0, h * 0.49, w * 0.56, h * 0.34);
      break;
    }
    case 'wedge': {
      // Harlequin Rasbora copper rose + sharp ink-black wedge
      const rose = ctx.createLinearGradient(0, 0, 0, h);
      rose.addColorStop(0, '#c27154');
      rose.addColorStop(0.55, '#e2a37f');
      rose.addColorStop(1, '#f0d8c8');
      ctx.fillStyle = rose;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#202428';
      ctx.beginPath();
      ctx.moveTo(w * 0.05, h * 0.5);
      ctx.lineTo(w * 0.52, h * 0.22);
      ctx.lineTo(w * 0.48, h * 0.78);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'bars': {
      // Angelfish pearl silver with crisp charcoal tiger bars
      const pearl = ctx.createLinearGradient(0, 0, 0, h);
      pearl.addColorStop(0, '#c2c5bd');
      pearl.addColorStop(0.5, '#eae8de');
      pearl.addColorStop(1, '#d2d4cc');
      ctx.fillStyle = pearl;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(34,40,40,0.82)';
      const bars = [0.16, 0.42, 0.66, 0.85];
      bars.forEach((bx, idx) => {
        ctx.fillRect(w * bx, 0, w * (idx === 1 ? 0.075 : 0.05), h);
      });
      break;
    }
    case 'striped': {
      // Dwarf Gourami alternating turquoise & warm coral diagonal stripes
      ctx.fillStyle = '#33889a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#dc6b4b';
      ctx.lineWidth = 10;
      for (let x = -40; x < w + 40; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 28, h);
        ctx.stroke();
      }
      break;
    }
    case 'calico': {
      // Goldfish rich mandarin orange with dappled warm cream/amber patches
      const gold = ctx.createLinearGradient(0, 0, 0, h);
      gold.addColorStop(0, '#d9691e');
      gold.addColorStop(0.6, '#f09438');
      gold.addColorStop(1, '#fae3be');
      ctx.fillStyle = gold;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,244,224,0.55)';
      ctx.beginPath();
      ctx.ellipse(w * 0.4, h * 0.6, 36, 18, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(180,62,20,0.55)';
      ctx.beginPath();
      ctx.ellipse(w * 0.68, h * 0.34, 24, 15, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'speckled': {
      // Corydoras olive-tan speckled saddles
      const sand = ctx.createLinearGradient(0, 0, 0, h);
      sand.addColorStop(0, '#6a604c');
      sand.addColorStop(0.55, '#b0a285');
      sand.addColorStop(1, '#ddd4c0');
      ctx.fillStyle = sand;
      ctx.fillRect(0, 0, w, h);
      const rand = makeNoiseRand(505);
      ctx.fillStyle = 'rgba(54,46,35,0.65)';
      for (let i = 0; i < 65; i++) {
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h * 0.72, 2.5 + rand() * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'fan': {
      // Guppy iridescent teal-silver flank fading to warm apricot tail
      const guppyGrad = ctx.createLinearGradient(0, 0, w, 0);
      guppyGrad.addColorStop(0, '#287e84');
      guppyGrad.addColorStop(0.45, '#e8984c');
      guppyGrad.addColorStop(1, '#c9b8a0');
      ctx.fillStyle = guppyGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(28,48,48,0.45)';
      ctx.beginPath();
      ctx.arc(w * 0.42, h * 0.46, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'solid': {
      // Betta rich velvet crimson-to-indigo sheen
      const bettaGrad = ctx.createLinearGradient(0, 0, w, h);
      bettaGrad.addColorStop(0, '#254266');
      bettaGrad.addColorStop(0.45, '#9e263c');
      bettaGrad.addColorStop(1, '#781f32');
      ctx.fillStyle = bettaGrad;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'cardinal': {
      // Cardinal Tetra: bold electric cyan upper stripe + full-length crimson belly
      ctx.fillStyle = '#d8e6ea';
      ctx.fillRect(0, 0, w, h);
      const dorsal = ctx.createLinearGradient(0, 0, 0, h * 0.3);
      dorsal.addColorStop(0, '#2f4d5e');
      dorsal.addColorStop(1, 'rgba(47,77,94,0)');
      ctx.fillStyle = dorsal;
      ctx.fillRect(0, 0, w, h * 0.3);
      ctx.fillStyle = '#14c2e6';
      ctx.fillRect(w * 0.04, h * 0.28, w * 0.92, h * 0.18);
      ctx.fillStyle = '#d92f3b';
      ctx.fillRect(w * 0.02, h * 0.46, w * 0.92, h * 0.38);
      break;
    }
    case 'moor': {
      // Black Moor: velvety obsidian bronze-black with subtle warm charcoal sheen
      const moorGrad = ctx.createLinearGradient(0, 0, 0, h);
      moorGrad.addColorStop(0, '#14171a');
      moorGrad.addColorStop(0.5, '#25292e');
      moorGrad.addColorStop(1, '#423930');
      ctx.fillStyle = moorGrad;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'pearl': {
      // Pearl Danio: soft champagne pearl with shimmering lavender-blue & peach lateral bands
      const pearlGrad = ctx.createLinearGradient(0, 0, w, h);
      pearlGrad.addColorStop(0, '#8ba7b8');
      pearlGrad.addColorStop(0.45, '#e8d7ce');
      pearlGrad.addColorStop(0.75, '#f2c1b0');
      pearlGrad.addColorStop(1, '#f4ebe3');
      ctx.fillStyle = pearlGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(130,178,204,0.45)';
      ctx.fillRect(w * 0.06, h * 0.38, w * 0.84, h * 0.1);
      ctx.fillStyle = 'rgba(229,144,116,0.42)';
      ctx.fillRect(w * 0.06, h * 0.48, w * 0.72, h * 0.12);
      break;
    }
    case 'loach': {
      // Kuhli Loach: warm apricot-tan body with bold dark espresso vertical saddles
      const loachGrad = ctx.createLinearGradient(0, 0, 0, h);
      loachGrad.addColorStop(0, '#8a5a3a');
      loachGrad.addColorStop(0.6, '#d99a6c');
      loachGrad.addColorStop(1, '#f0ccb0');
      ctx.fillStyle = loachGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2c221d';
      for (let x = 14; x < w - 12; x += 26) {
        ctx.beginPath();
        ctx.roundRect(x, 0, 12, h * 0.76, 5);
        ctx.fill();
      }
      break;
    }
    case 'ram': {
      // German Blue Ram: warm ochre-gold flank speckled with iridescent sky-blue dots + dark eye bar
      const ramGrad = ctx.createLinearGradient(0, 0, 0, h);
      ramGrad.addColorStop(0, '#5a6e7a');
      ramGrad.addColorStop(0.35, '#89b7c9');
      ramGrad.addColorStop(0.65, '#e2be73');
      ramGrad.addColorStop(1, '#f0deb0');
      ctx.fillStyle = ramGrad;
      ctx.fillRect(0, 0, w, h);
      // Dark signature mid-body spot & vertical eye bar
      ctx.fillStyle = 'rgba(30,36,44,0.82)';
      ctx.beginPath();
      ctx.ellipse(w * 0.48, h * 0.46, 12, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(w * 0.79, h * 0.1, w * 0.045, h * 0.68);
      // Iridescent turquoise speckles
      const rand = makeNoiseRand(616);
      ctx.fillStyle = 'rgba(92,222,245,0.85)';
      for (let i = 0; i < 42; i++) {
        ctx.beginPath();
        ctx.arc(rand() * w * 0.85, rand() * h * 0.72, 2 + rand() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'discus': {
      // Turquoise Discus: regal terracotta-amber disc laced with wavy electric turquoise ribbons
      const discusGrad = ctx.createLinearGradient(0, 0, 0, h);
      discusGrad.addColorStop(0, '#1e5c70');
      discusGrad.addColorStop(0.5, '#c46c44');
      discusGrad.addColorStop(1, '#266d7e');
      ctx.fillStyle = discusGrad;
      ctx.fillRect(0, 0, w, h);
      // Subtle vertical stress bars
      ctx.fillStyle = 'rgba(20,32,36,0.28)';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(w * (0.14 + i * 0.13), 0, 8, h);
      }
      // Wavy turquoise striations
      ctx.strokeStyle = 'rgba(72,216,232,0.78)';
      ctx.lineWidth = 4;
      for (let y = 10; y < h; y += 13) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const wy = y + Math.sin(x * 0.06 + y * 0.2) * 4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      break;
    }
  }

  // Subtle pearlescent scale shimmer overlay
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let x = 8; x < w; x += 14) {
    for (let y = 10; y < h; y += 14) {
      ctx.beginPath();
      ctx.arc(x, y, 6, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  fishTexCache.set(speciesId, tex);
  return tex;
}

export function disposeCachedTextures(): void {
  substrateTexCache.forEach((t) => t.dispose());
  substrateTexCache.clear();
  fishTexCache.forEach((t) => t.dispose());
  fishTexCache.clear();
  oakWoodTex?.dispose();
  oakWoodTex = null;
  rockTex?.dispose();
  rockTex = null;
  barkTex?.dispose();
  barkTex = null;
}
