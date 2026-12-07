#!/usr/bin/env node
/**
 * Connected-component sprite isolator for collage PNGs (bunga-bunga, kupu-kupu, kunang-kunang).
 * Removes stray neighboring sprite corners that bleed into rectangular crop boxes
 * while preserving soft anti-aliased edges and firefly glow.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const FFMPEG = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';

const SRC_SIANG = path.join(ROOT, 'assets/assets-2d/asset-2d-siang');
const SRC_MALAM = path.join(ROOT, 'assets/assets-2d/asset-2d-malam');
const OUT_2D = path.join(ROOT, 'apps/wedding/public/images/2d');

function decodeRgba(srcPath) {
  const probe = execFileSync(
    FFMPEG.replace('ffmpeg', 'ffprobe'),
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', srcPath],
    { encoding: 'utf8' },
  ).trim();
  const [width, height] = probe.split('x').map(Number);
  const data = execFileSync(FFMPEG, ['-v', 'error', '-i', srcPath, '-vf', 'format=rgba', '-f', 'rawvideo', '-'], {
    maxBuffer: width * height * 4 + 1024 * 1024,
  });
  return { width, height, data };
}

function isolateAndExport(sheet, box, dstPath, { maxWidth = 360, quality = 84, seedThresh = 72, keepDist = 14, alphaFloor = 6 }) {
  const [bx, by, bw, bh] = box;
  const cx0 = Math.max(0, bx);
  const cy0 = Math.max(0, by);
  const cw = Math.min(sheet.width - cx0, bw);
  const ch = Math.min(sheet.height - cy0, bh);

  // Extract crop RGBA
  const crop = Buffer.allocUnsafe(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const srcOff = ((cy0 + y) * sheet.width + cx0) * 4;
    sheet.data.copy(crop, y * cw * 4, srcOff, srcOff + cw * 4);
  }

  // Find connected components of pixels with alpha >= seedThresh (8-connected)
  // Also bridge tiny 2px gaps by downsampling mask 2x for connectivity
  const mw = Math.ceil(cw / 2);
  const mh = Math.ceil(ch / 2);
  const solid = new Uint8Array(mw * mh);
  for (let y = 0; y < ch; y++) {
    const my = y >> 1;
    for (let x = 0; x < cw; x++) {
      if (crop[(y * cw + x) * 4 + 3] >= seedThresh) {
        solid[my * mw + (x >> 1)] = 1;
      }
    }
  }

  const label = new Int32Array(mw * mh);
  let nextLabel = 1;
  const compInfo = [];
  const queue = new Int32Array(mw * mh);
  const centerX = mw / 2;
  const centerY = mh / 2;

  for (let i = 0; i < mw * mh; i++) {
    if (!solid[i] || label[i]) continue;
    const id = nextLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    label[i] = id;
    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let touchesCorner = 0;
    let touchesEdge = 0;

    while (head < tail) {
      const cur = queue[head++];
      const x = cur % mw;
      const y = (cur / mw) | 0;
      area++;
      sumX += x;
      sumY += y;
      const onX = x === 0 || x === mw - 1;
      const onY = y === 0 || y === mh - 1;
      if (onX || onY) touchesEdge++;
      if (onX && onY) touchesCorner++;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= mh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= mw) continue;
          const ni = ny * mw + nx;
          if (solid[ni] && !label[ni]) {
            label[ni] = id;
            queue[tail++] = ni;
          }
        }
      }
    }
    const avgX = sumX / area;
    const avgY = sumY / area;
    const dist = Math.hypot((avgX - centerX) / mw, (avgY - centerY) / mh);
    compInfo.push({ id, area, dist, touchesEdge, touchesCorner, avgX, avgY });
  }

  if (compInfo.length > 0) {
    // Primary component = largest area biased toward center
    compInfo.sort((a, b) => b.area * (1.25 - b.dist) - a.area * (1.25 - a.dist));
    const main = compInfo[0];
    const keepIds = new Set([main.id]);

    // Also keep genuine small detached parts of the main sprite (antennae, small jasmine buds, detached leaves near center)
    // while strictly rejecting edge-touching neighbor fragments!
    for (let k = 1; k < compInfo.length; k++) {
      const c = compInfo[k];
      const isEdgeNeighbor = c.touchesEdge > 2 && c.dist > 0.28;
      if (!isEdgeNeighbor && c.dist < 0.36 && c.area >= 4) {
        keepIds.add(c.id);
      }
    }

    // Build distance map (multi-source BFS on 2x mask) from kept components to preserve soft glow & AA fringe
    const distMap = new Uint16Array(mw * mh).fill(65535);
    let head = 0;
    let tail = 0;
    for (let i = 0; i < mw * mh; i++) {
      if (keepIds.has(label[i])) {
        distMap[i] = 0;
        queue[tail++] = i;
      }
    }
    const maxR = Math.ceil(keepDist / 2);
    while (head < tail) {
      const cur = queue[head++];
      const d = distMap[cur];
      if (d >= maxR) continue;
      const x = cur % mw;
      const y = (cur / mw) | 0;
      const nd = d + 1;
      if (x > 0 && distMap[cur - 1] > nd) { distMap[cur - 1] = nd; queue[tail++] = cur - 1; }
      if (x + 1 < mw && distMap[cur + 1] > nd) { distMap[cur + 1] = nd; queue[tail++] = cur + 1; }
      if (y > 0 && distMap[cur - mw] > nd) { distMap[cur - mw] = nd; queue[tail++] = cur - mw; }
      if (y + 1 < mh && distMap[cur + mw] > nd) { distMap[cur + mw] = nd; queue[tail++] = cur + mw; }
    }

    // Apply soft feathered mask to alpha channel
    const featherStart = Math.max(1, maxR - 3);
    for (let y = 0; y < ch; y++) {
      const my = y >> 1;
      for (let x = 0; x < cw; x++) {
        const aIdx = (y * cw + x) * 4 + 3;
        let a = crop[aIdx];
        const d = distMap[my * mw + (x >> 1)];
        if (d > maxR) {
          a = 0;
        } else if (d > featherStart) {
          const factor = 1 - (d - featherStart) / (maxR - featherStart + 1);
          a = Math.round(a * factor);
        }
        if (alphaFloor > 0 && a <= alphaFloor) {
          a = 0;
        }
        crop[aIdx] = a;
      }
    }
  }

  // Encode raw RGBA to WebP via ffmpeg
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  execFileSync(
    FFMPEG,
    [
      '-v', 'error', '-y',
      '-f', 'rawvideo',
      '-pix_fmt', 'rgba',
      '-s', `${cw}x${ch}`,
      '-i', 'pipe:0',
      '-vf', `scale='min(${maxWidth},iw)':-2:flags=lanczos`,
      '-c:v', 'libwebp',
      '-quality', String(quality),
      '-alpha_quality', '92',
      '-compression_level', '5',
      '-frames:v', '1',
      dstPath,
    ],
    { input: crop },
  );
}

const creatureCrops = {
  'creature-tl': [12, 20, 610, 412],
  'creature-tr': [826, 20, 610, 412],
  'creature-center': [356, 304, 736, 488],
  'creature-bl': [12, 650, 566, 408],
  'creature-br': [868, 650, 568, 408],
};

const bungaCrops = {
  'floral-corner-tl': [4, 0, 444, 386],
  'floral-crest-top': [512, 0, 420, 158],
  'floral-corner-tr': [1000, 0, 444, 388],
  'floral-garland-lg': [296, 128, 864, 400],
  'floral-cluster-l': [0, 356, 456, 330],
  'floral-garland-sm': [468, 456, 486, 244],
  'floral-cluster-r': [960, 358, 484, 304],
  'floral-payung-l': [308, 578, 212, 332],
  'floral-payung-r': [894, 578, 212, 332],
  'floral-basket': [492, 622, 432, 302],
  'floral-melati-l': [12, 814, 224, 268],
  'floral-melati-r': [1196, 816, 236, 268],
};

for (const theme of ['siang', 'malam']) {
  const srcDir = theme === 'siang' ? SRC_SIANG : SRC_MALAM;
  const outDir = path.join(OUT_2D, theme);
  const creatureFile = theme === 'siang' ? 'asset-2d-siang-kupu-kupu.png' : 'asset-2d-malam-kunang-kunang.png';
  const bungaFile = `asset-2d-${theme}-bunga-bunga.png`;

  const cSheet = decodeRgba(path.join(srcDir, creatureFile));
  for (const [name, box] of Object.entries(creatureCrops)) {
    isolateAndExport(cSheet, box, path.join(outDir, `${name}.webp`), {
      maxWidth: 320,
      quality: 85,
      seedThresh: theme === 'siang' ? 68 : 76,
      keepDist: theme === 'malam' ? 22 : 12,
      alphaFloor: theme === 'malam' ? 0 : 8,
    });
  }

  const bSheet = decodeRgba(path.join(srcDir, bungaFile));
  for (const [name, box] of Object.entries(bungaCrops)) {
    isolateAndExport(bSheet, box, path.join(outDir, `${name}.webp`), {
      maxWidth: name === 'floral-garland-lg' ? 560 : 360,
      quality: 84,
      seedThresh: theme === 'siang' ? 65 : 70,
      keepDist: 10,
      alphaFloor: theme === 'siang' ? 12 : 8,
    });
  }

  const totalKb = fs
    .readdirSync(outDir)
    .filter((f) => f.endsWith('.webp'))
    .reduce((acc, f) => acc + fs.statSync(path.join(outDir, f)).size, 0) / 1024;
  console.log(`[${theme}] cleaned 17 sprites; total theme size = ${totalKb.toFixed(1)} KB (${(totalKb / 1024).toFixed(2)} MB)`);
}
