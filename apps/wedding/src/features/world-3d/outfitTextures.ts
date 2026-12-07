import * as THREE from 'three';
import type { BatikMotif } from './outfits';

const SIZE = 256;

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  return [c, c.getContext('2d')!];
}

function drawParang(ctx: CanvasRenderingContext2D, ink: string, accent: string) {
  // Diagonal flowing "S" blade bands (lereng) with mlinjon dots between them
  ctx.save();
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.rotate(-Math.PI / 4);
  ctx.translate(-SIZE, -SIZE);
  for (let band = 0; band < 12; band++) {
    const y0 = band * 48;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= SIZE * 2; x += 8) {
      ctx.lineTo(x, y0 + Math.sin((x / 64) * Math.PI * 2) * 7);
    }
    for (let x = SIZE * 2; x >= 0; x -= 8) {
      ctx.lineTo(x, y0 + 18 + Math.sin((x / 64) * Math.PI * 2 + 0.8) * 7);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    for (let x = 16; x < SIZE * 2; x += 32) {
      ctx.beginPath();
      ctx.ellipse(x, y0 + 33, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawKawung(ctx: CanvasRenderingContext2D, ink: string, accent: string) {
  // Four-petal palm-fruit (kolang-kaling) rosettes on a grid
  const step = 64;
  for (let gx = 0; gx <= SIZE; gx += step) {
    for (let gy = 0; gy <= SIZE; gy += step) {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.ellipse(gx + Math.cos(a) * 15, gy + Math.sin(a) * 15, 15, 9, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(gx + Math.cos(a) * 15, gy + Math.sin(a) * 15, 5, 2.6, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTruntum(ctx: CanvasRenderingContext2D, ink: string, accent: string) {
  // Small eight-dot star blossoms ("bintang tumaruntum") scattered on a dark ground
  const step = 42;
  for (let row = 0; row * step <= SIZE + step; row++) {
    for (let col = 0; col * step <= SIZE + step; col++) {
      const cx = col * step + (row % 2 ? step / 2 : 0);
      const cy = row * step;
      ctx.fillStyle = ink;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSidomukti(ctx: CanvasRenderingContext2D, ink: string, accent: string) {
  // Diamond lattice with a small motif (sayap / bangunan / kupu) in each lozenge
  const step = 64;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  for (let i = -SIZE; i <= SIZE * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + SIZE, SIZE);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, SIZE);
    ctx.lineTo(i + SIZE, 0);
    ctx.stroke();
  }
  for (let gx = 0; gx <= SIZE; gx += step) {
    for (let gy = step / 2; gy <= SIZE; gy += step) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(gx + step / 2, gy - 12);
      ctx.quadraticCurveTo(gx + step / 2 + 12, gy, gx + step / 2, gy + 12);
      ctx.quadraticCurveTo(gx + step / 2 - 12, gy, gx + step / 2, gy - 12);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(gx + step / 2, gy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSekarJagad(ctx: CanvasRenderingContext2D, ink: string, accent: string, base: string) {
  // Patchwork of rounded "islands", each filled with a different fine ornament
  const cells: Array<[number, number, number]> = [
    [40, 40, 44],
    [140, 60, 52],
    [220, 30, 38],
    [70, 150, 50],
    [190, 160, 56],
    [30, 230, 40],
    [130, 230, 42],
    [240, 240, 36],
  ];
  cells.forEach(([x, y, r], i) => {
    ctx.fillStyle = i % 2 ? accent : base;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function drawLurik(ctx: CanvasRenderingContext2D, ink: string, accent: string) {
  // Woven lurik: vertical stripes of varying widths
  const pattern: Array<[number, string]> = [
    [10, ink],
    [4, accent],
    [3, ink],
    [16, ''],
    [6, ink],
    [2, accent],
    [12, ''],
    [3, ink],
    [3, accent],
    [3, ink],
    [20, ''],
  ];
  let x = 0;
  while (x < SIZE) {
    for (const [w, col] of pattern) {
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, 0, w, SIZE);
      }
      x += w;
      if (x >= SIZE) break;
    }
  }
  // Fine weave grain
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < SIZE; y += 3) ctx.fillRect(0, y, SIZE, 1);
}

/**
 * Procedural batik / lurik cloth texture for avatar outfits.
 * The caller owns the texture and must dispose it.
 */
export function createClothTexture(
  motif: BatikMotif,
  base: string,
  ink: string,
  accent: string,
  repeat: [number, number] = [2, 1],
): THREE.CanvasTexture {
  const [c, ctx] = canvas();
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (motif === 'parang') drawParang(ctx, ink, accent);
  else if (motif === 'kawung') drawKawung(ctx, ink, accent);
  else if (motif === 'truntum') drawTruntum(ctx, ink, accent);
  else if (motif === 'sidomukti') drawSidomukti(ctx, ink, accent);
  else if (motif === 'sekar-jagad') drawSekarJagad(ctx, ink, accent, base);
  else drawLurik(ctx, ink, accent);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
