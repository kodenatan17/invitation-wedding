'use client';

import * as THREE from 'three';

export interface ProceduralTextureBundle {
  teakMap: THREE.CanvasTexture;
  teakBump: THREE.CanvasTexture;
  gebyokMap: THREE.CanvasTexture;
  gebyokBump: THREE.CanvasTexture;
  batikParang: THREE.CanvasTexture;
  batikKawung: THREE.CanvasTexture;
  batikGuest: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  courtyardMedallion: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  welcomeSign: THREE.CanvasTexture;
  portalGaleri: THREE.CanvasTexture;
  portalPendopo: THREE.CanvasTexture;
  portalTaman: THREE.CanvasTexture;
  portalPelataran: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  { repeatX = 1, repeatY = 1, srgb = true }: { repeatX?: number; repeatY?: number; srgb?: boolean } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Seeded deterministic pseudo-random generator for clean, repeatable textures */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createTeakTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rng = mulberry32(101);

  ctx.fillStyle = '#92684B';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const x = rng() * 256;
    const w = 1 + rng() * 3.5;
    const shade = rng();
    ctx.fillStyle =
      shade > 0.55
        ? `rgba(176, 132, 98, ${0.14 + rng() * 0.16})`
        : `rgba(82, 52, 34, ${0.14 + rng() * 0.22})`;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const wave = (rng() - 0.5) * 8;
    ctx.bezierCurveTo(x + wave, 85, x - wave, 170, x, 256);
    ctx.lineWidth = w;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();

    const bv = Math.round(95 + shade * 65);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = w * 0.8;
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.bezierCurveTo(x + wave, 85, x - wave, 170, x, 256);
    bctx.stroke();
  }

  // Subtle soft growth rings / plank joints
  ctx.fillStyle = 'rgba(65, 42, 27, 0.16)';
  ctx.fillRect(127, 0, 2, 256);
  bctx.fillStyle = '#404040';
  bctx.fillRect(127, 0, 2, 256);

  return {
    map: finalizeTexture(c, { repeatX: 2, repeatY: 2 }),
    bump: finalizeTexture(b, { repeatX: 2, repeatY: 2, srgb: false }),
  };
}

/** Carved Javanese Gebyok floral scrollwork relief texture & bump map */
function createGebyokTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 512);
  const [b, bctx] = makeCanvas(256, 512);

  // Recessed warm dark teak interior
  ctx.fillStyle = '#6E4B35';
  ctx.fillRect(0, 0, 256, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 512);

  const drawPanel = (py: number, ph: number) => {
    ctx.strokeStyle = '#C6A16B';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, py, 216, ph);
    ctx.fillStyle = '#855C40';
    ctx.fillRect(28, py + 8, 200, ph - 16);

    bctx.strokeStyle = '#E8E8E8';
    bctx.lineWidth = 8;
    bctx.strokeRect(20, py, 216, ph);

    // Symmetrical Javanese floral medallion (lung-lungan / sulur ukiran)
    const cx = 128;
    const cy = py + ph / 2;
    const rx = 64;
    const ry = ph * 0.34;

    ctx.strokeStyle = '#D7B47B';
    ctx.lineWidth = 4;
    bctx.strokeStyle = '#FFFFFF';
    bctx.lineWidth = 5;

    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const px = cx + Math.cos(ang) * (rx * 0.55);
      const py2 = cy + Math.sin(ang) * (ry * 0.55);
      ctx.beginPath();
      ctx.ellipse(px, py2, 18, 9, ang, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(198, 161, 107, 0.28)';
      ctx.fill();

      bctx.beginPath();
      bctx.ellipse(px, py2, 18, 9, ang, 0, Math.PI * 2);
      bctx.fillStyle = '#D8D8D8';
      bctx.fill();
    }

    // Center lotus rosette
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#C6A16B';
    ctx.fill();
    bctx.beginPath();
    bctx.arc(cx, cy, 16, 0, Math.PI * 2);
    bctx.fillStyle = '#FFFFFF';
    bctx.fill();

    // Corner filigree curls
    const corners: Array<[number, number]> = [
      [42, py + 22],
      [214, py + 22],
      [42, py + ph - 22],
      [214, py + ph - 22],
    ];
    for (const [qx, qy] of corners) {
      ctx.beginPath();
      ctx.arc(qx, qy, 9, 0, Math.PI * 2);
      ctx.strokeStyle = '#C6A16B';
      ctx.lineWidth = 3;
      ctx.stroke();
      bctx.beginPath();
      bctx.arc(qx, qy, 9, 0, Math.PI * 2);
      bctx.fillStyle = '#CCCCCC';
      bctx.fill();
    }
  };

  // Top arched panel, center tall panel, lower panel
  drawPanel(20, 125);
  drawPanel(164, 196);
  drawPanel(378, 114);

  return {
    map: finalizeTexture(c),
    bump: finalizeTexture(b, { srgb: false }),
  };
}

/** Authentic diagonal Javanese Batik Parang pattern for kain jarik */
function createBatikParang(baseBg: string, stripeColor: string, accentGold: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseBg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(-Math.PI / 4);
  ctx.translate(-220, -220);

  const bandH = 38;
  for (let row = 0; row < 12; row++) {
    const y = row * bandH;
    // Soft diagonal cream band
    ctx.fillStyle = stripeColor;
    ctx.fillRect(0, y + 6, 440, 18);

    // Thin gold/sogan edging
    ctx.fillStyle = accentGold;
    ctx.fillRect(0, y + 4, 440, 2.5);
    ctx.fillRect(0, y + 24, 440, 2.5);

    // Classic Parang S-wave scrolls inside band
    ctx.strokeStyle = baseBg;
    ctx.lineWidth = 3.2;
    for (let x = 0; x < 440; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 21);
      ctx.bezierCurveTo(x + 10, y + 8, x + 18, y + 22, x + 26, y + 9);
      ctx.stroke();

      // Mlinjon diamond dots between rows
      ctx.fillStyle = accentGold;
      ctx.beginPath();
      ctx.moveTo(x + 14, y - 4);
      ctx.lineTo(x + 18, y);
      ctx.lineTo(x + 14, y + 4);
      ctx.lineTo(x + 10, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  return finalizeTexture(c, { repeatX: 2, repeatY: 2 });
}

/** Traditional Javanese Batik Kawung intersecting lotus-seed pattern */
function createBatikKawung(bg: string, petal: string, dot: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  for (let y = 0; y <= 256; y += step) {
    for (let x = 0; x <= 256; x += step) {
      for (let k = 0; k < 4; k++) {
        const ang = Math.PI / 4 + (k * Math.PI) / 2;
        const px = x + Math.cos(ang) * 16;
        const py = y + Math.sin(ang) * 16;
        ctx.fillStyle = petal;
        ctx.beginPath();
        ctx.ellipse(px, py, 14, 9, ang, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * 20, y + Math.sin(ang) * 20, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(c, { repeatX: 2, repeatY: 2 });
}

function createSandstoneTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [b, bctx] = makeCanvas(256, 256);
  const rng = mulberry32(404);

  ctx.fillStyle = '#E5D6C0';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Subtle clay/stone speckles
  for (let i = 0; i < 2400; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 0.6 + rng() * 1.9;
    const light = rng() > 0.48;
    ctx.fillStyle = light ? 'rgba(255, 249, 240, 0.25)' : 'rgba(155, 132, 108, 0.16)';
    ctx.fillRect(x, y, r, r);

    const v = light ? 150 : 108;
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, r, r);
  }

  // Soft ashlar stone joints
  ctx.strokeStyle = 'rgba(140, 118, 96, 0.22)';
  ctx.lineWidth = 2;
  bctx.strokeStyle = '#525252';
  bctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(256, y);
    bctx.stroke();

    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = 0; col < 4; col++) {
      const x = (col * 64 + offset) % 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + 64);
      bctx.stroke();
    }
  }

  return {
    map: finalizeTexture(c, { repeatX: 3, repeatY: 3 }),
    bump: finalizeTexture(b, { repeatX: 3, repeatY: 3, srgb: false }),
  };
}

/** Circular inlaid sandstone & gold Kawung motif for the central Pelataran plaza */
function createCourtyardMedallion(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#E6D8C2';
  ctx.fillRect(0, 0, 512, 512);

  // Radial warm gradient
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 250);
  grad.addColorStop(0, '#EFE3CF');
  grad.addColorStop(0.65, '#E3D3BA');
  grad.addColorStop(1, '#CEBC9F');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 252, 0, Math.PI * 2);
  ctx.fill();

  // Concentric stone rings & subtle champagne-gold inlay
  const rings = [
    { r: 238, w: 8, col: '#BFA98B' },
    { r: 224, w: 3, col: '#C6A16B' },
    { r: 174, w: 4, col: '#C4AF92' },
    { r: 164, w: 2.5, col: '#C6A16B' },
    { r: 112, w: 4, col: '#C4AF92' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.col;
    ctx.lineWidth = ring.w;
    ctx.stroke();
  }

  // 16 radial flagstone seams
  ctx.strokeStyle = 'rgba(148, 126, 100, 0.35)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
    ctx.lineTo(cx + Math.cos(a) * 238, cy + Math.sin(a) * 238);
    ctx.stroke();
  }

  // 8 Javanese lotus / Suryo Majapahit stylized petals in stone inlay
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = cx + Math.cos(a) * 138;
    const py = cy + Math.sin(a) * 138;
    ctx.fillStyle = 'rgba(198, 161, 107, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px, py, 20, 10, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B8925C';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Outer ring Kawung dots
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ctx.fillStyle = 'rgba(182, 146, 94, 0.5)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 199, cy + Math.sin(a) * 199, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(c);
}

function createGrassTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rng = mulberry32(777);

  ctx.fillStyle = '#86B152';
  ctx.fillRect(0, 0, 256, 256);

  // Large soft lawn patches (smooth felt / clay-moss feel, low contrast)
  for (let i = 0; i < 46; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 22 + rng() * 40;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = rng() > 0.5;
    g.addColorStop(0, warm ? 'rgba(160, 196, 104, 0.22)' : 'rgba(98, 140, 62, 0.2)');
    g.addColorStop(1, 'rgba(134, 177, 82, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Very fine, faint grain so close-ups do not look plastic
  for (let i = 0; i < 900; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(210, 232, 170, 0.1)' : 'rgba(90, 128, 58, 0.08)';
    ctx.fillRect(x, y, 1.2, 1.2);
  }

  return finalizeTexture(c, { repeatX: 4, repeatY: 4 });
}

function createWelcomeSignTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 640);

  // Warm ivory parchment panel with subtle bevel frame
  const grad = ctx.createLinearGradient(0, 0, 0, 640);
  grad.addColorStop(0, '#FBF3E6');
  grad.addColorStop(1, '#EFE0C9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);

  // Ornamental gold double border
  ctx.strokeStyle = '#C6A16B';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 464, 592);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(38, 38, 436, 564);

  // Top Javanese arch diamond ornament
  ctx.fillStyle = '#C6A16B';
  ctx.beginPath();
  ctx.moveTo(256, 68);
  ctx.lineTo(276, 88);
  ctx.lineTo(256, 108);
  ctx.lineTo(236, 88);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8F6445';
  ctx.font = '600 22px Georgia, serif';
  ctx.fillText('SUGENG RAWUH', 256, 158);

  ctx.fillStyle = '#7A5640';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('The Wedding of', 256, 226);

  ctx.fillStyle = '#4A2F20';
  ctx.font = '700 68px Georgia, serif';
  ctx.fillText('Ferry', 256, 312);

  ctx.fillStyle = '#C6A16B';
  ctx.font = 'italic 46px Georgia, serif';
  ctx.fillText('&', 256, 366);

  ctx.fillStyle = '#4A2F20';
  ctx.font = '700 68px Georgia, serif';
  ctx.fillText('Nurul', 256, 436);

  // Hairline divider
  ctx.strokeStyle = '#C6A16B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(126, 476);
  ctx.lineTo(386, 476);
  ctx.stroke();

  ctx.fillStyle = '#6E4B35';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('PELATARAN PAMBAGYA', 256, 520);

  ctx.fillStyle = '#9C7858';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('14 Februari 2027 · Yogyakarta', 256, 558);

  return finalizeTexture(c);
}

function createPortalPlaqueTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#4E3323';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = '#DFBE86';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 120);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F7E5C0';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText(title, 256, 84);

  ctx.fillStyle = '#DFBE86';
  ctx.font = '500 20px Georgia, serif';
  ctx.fillText(subtitle.toUpperCase(), 256, 120);

  return finalizeTexture(c);
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 246, 214, 1)');
  g.addColorStop(0.28, 'rgba(245, 204, 122, 0.72)');
  g.addColorStop(0.62, 'rgba(239, 199, 121, 0.18)');
  g.addColorStop(1, 'rgba(239, 199, 121, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c);
}

export function createProceduralTextureBundle(): ProceduralTextureBundle {
  const teak = createTeakTextures();
  const gebyok = createGebyokTextures();
  const sandstone = createSandstoneTextures();
  const batikParang = createBatikParang('#5A3A27', '#EBD9BC', '#C6A16B');
  const batikKawung = createBatikKawung('#4C3022', '#E5CFAF', '#C8A064');
  const batikGuest = createBatikParang('#394B43', '#EDE2CE', '#C6A16B');
  const courtyardMedallion = createCourtyardMedallion();
  const grassMap = createGrassTexture();
  const welcomeSign = createWelcomeSignTexture();
  const portalGaleri = createPortalPlaqueTexture('Galeri Tresna', 'Ruang 02 · Kisah & Foto');
  const portalPendopo = createPortalPlaqueTexture('Pendopo Agung', 'Ruang 03 · Joglo Utama');
  const portalTaman = createPortalPlaqueTexture('Taman Rembug', 'Ruang 04 · Taman Santai');
  const portalPelataran = createPortalPlaqueTexture('Pelataran Pambagya', 'Kembali · Ruang 01');
  const glowSprite = createSoftGlowTexture();

  const all: THREE.Texture[] = [
    teak.map,
    teak.bump,
    gebyok.map,
    gebyok.bump,
    batikParang,
    batikKawung,
    batikGuest,
    sandstone.map,
    sandstone.bump,
    courtyardMedallion,
    grassMap,
    welcomeSign,
    portalGaleri,
    portalPendopo,
    portalTaman,
    portalPelataran,
    glowSprite,
  ];

  return {
    teakMap: teak.map,
    teakBump: teak.bump,
    gebyokMap: gebyok.map,
    gebyokBump: gebyok.bump,
    batikParang,
    batikKawung,
    batikGuest,
    sandstoneMap: sandstone.map,
    sandstoneBump: sandstone.bump,
    courtyardMedallion,
    grassMap,
    welcomeSign,
    portalGaleri,
    portalPendopo,
    portalTaman,
    portalPelataran,
    glowSprite,
    dispose: () => {
      for (const tex of all) {
        tex.dispose();
      }
    },
  };
}
