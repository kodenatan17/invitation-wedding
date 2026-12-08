/**
 * Photo Booth composition: one 4:5 portrait image (Instagram feed friendly).
 * - Camera: the guest's selfie, a Javanese floral frame for the Siang/Malam theme and, with the
 *   couple, a small 2D Ferry & Nurul on the right side only.
 * - Studio (no camera): a themed arch backdrop, the 3D studio render (guest avatar, companion and
 *   the standing 3D couple in the centre), name tags over the guests' heads and, with the couple,
 *   a tiny 2D Ferry & Nurul in the bottom-right corner as a frame ornament.
 * Layout math is pure (tested); drawing needs a browser canvas.
 */

export const PHOTO_WIDTH = 1080;
export const PHOTO_HEIGHT = 1350;

export type PhotoPose = 'couple' | 'frame';
export type PhotoSource = 'camera' | 'studio';
export type PhotoTheme = 'siang' | 'malam';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StudioNameTag {
  text: string;
  /** Pixel position of the tag's bottom point (just above the head) */
  x: number;
  y: number;
}

export interface PhotoLayout {
  /** Where the 2D couple illustration goes; null for "frame only" */
  couple: Rect | null;
  /**
   * Horizontal focal point of the camera photo inside the output (0..1). With the couple on the
   * right, the guest is moved left so the two never overlap.
   */
  photoFocusX: number;
  cornerSize: number;
  crest: Rect;
  /** Top of the text band at the bottom */
  textBandTop: number;
  /** Widest a line of the bottom text may be (narrower when the corner couple is drawn) */
  textMaxWidth: number;
}

/** Aspect (w/h) of /images/2d/<theme>/calon-pengantin.webp (676×1382) */
export const COUPLE_ASPECT = 676 / 1382;
const CREST_ASPECT = 360 / 136;
const TEXT_BAND_HEIGHT = 300;
const SIDE_MARGIN = 44;
/** Camera mode: the 2D couple stays small so the guest keeps most of the frame */
export const CAMERA_COUPLE_WIDTH_RATIO = 0.26;
/** Studio mode: the 2D couple is only a tiny corner ornament */
export const STUDIO_COUPLE_WIDTH_RATIO = 0.1;
const FRAME_INSET = 58;

export function computePhotoLayout(
  pose: PhotoPose,
  source: PhotoSource,
  width = PHOTO_WIDTH,
  height = PHOTO_HEIGHT,
): PhotoLayout {
  const textBandTop = height - TEXT_BAND_HEIGHT;
  const crestW = Math.round(width * 0.3);
  const crest: Rect = {
    x: Math.round((width - crestW) / 2),
    y: 26,
    w: crestW,
    h: Math.round(crestW / CREST_ASPECT),
  };
  const cornerSize = Math.round(width * 0.3);
  const base = { cornerSize, crest, textBandTop, textMaxWidth: width - 140 };

  if (pose === 'frame') {
    return { ...base, couple: null, photoFocusX: 0.5 };
  }

  if (source === 'studio') {
    const w = Math.round(width * STUDIO_COUPLE_WIDTH_RATIO);
    const h = Math.round(w / COUPLE_ASPECT);
    const couple: Rect = { x: width - FRAME_INSET - w, y: height - FRAME_INSET - h, w, h };
    // Keep the centred text clear of the ornament on both sides
    return { ...base, couple, photoFocusX: 0.5, textMaxWidth: width - 2 * (FRAME_INSET + w + 12) };
  }

  const coupleW = Math.round(width * CAMERA_COUPLE_WIDTH_RATIO);
  const coupleH = Math.round(coupleW / COUPLE_ASPECT);
  const bottom = textBandTop + 40; // feet slightly overlap the text band, like standing on it
  const couple: Rect = {
    x: width - SIDE_MARGIN - coupleW,
    y: bottom - coupleH,
    w: coupleW,
    h: coupleH,
  };
  // Centre the guest in the free area left of the couple
  const freeCentre = (couple.x - SIDE_MARGIN) / 2 + SIDE_MARGIN;
  return { ...base, couple, photoFocusX: freeCentre / width };
}

/**
 * Source crop for drawing an image of size (sw, sh) to cover (dw, dh), keeping the source's
 * horizontal centre at `focusX` (0..1) of the destination when there is room to shift.
 */
export function coverCrop(
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  focusX = 0.5,
): Rect {
  const scale = Math.max(dw / sw, dh / sh);
  const cw = dw / scale;
  const ch = dh / scale;
  // Source x that should land on destination x = focusX * dw is the source centre
  const idealX = sw / 2 - focusX * cw;
  return {
    x: Math.min(Math.max(0, idealX), sw - cw),
    y: (sh - ch) / 2,
    w: cw,
    h: ch,
  };
}

/** Studio backdrop geometry (arch + ground), shared by the drawing code and tests */
export const STUDIO_BACKDROP = {
  groundY: 1010,
  archRadius: 400,
  archCenterY: 600,
} as const;

export interface PhotoText {
  coupleNames: string;
  dateLabel: string;
  guestName: string;
  hashtag: string;
}

export interface ComposeInput {
  pose: PhotoPose;
  source: PhotoSource;
  theme: PhotoTheme;
  /** Camera frame, or the transparent studio render (exactly PHOTO_WIDTH × PHOTO_HEIGHT) */
  photo: CanvasImageSource;
  photoSize: { width: number; height: number };
  /** Mirror the selfie so the result matches the preview the guest saw */
  mirror: boolean;
  text: PhotoText;
  nameTags?: StudioNameTag[];
}

const THEME_COLORS: Record<
  PhotoTheme,
  { sky: string; band: string; ink: string; gold: string; muted: string; studioBg: string; studioDisc: string; ground: string; tagBg: string }
> = {
  siang: {
    sky: '#C8DFEC',
    band: '#FAF2E6',
    ink: '#3E281C',
    gold: '#B8893C',
    muted: '#7E573B',
    studioBg: '#F6EFE3',
    studioDisc: '#E9E4D3',
    ground: '#D9D3BC',
    tagBg: '#FFFAF2',
  },
  malam: {
    sky: '#0D1529',
    band: '#0D1529',
    ink: '#F6EAD5',
    gold: '#EFC779',
    muted: '#D9C9A8',
    studioBg: '#0F1830',
    studioDisc: '#1A2646',
    ground: '#23304F',
    tagBg: '#1A2646',
  },
};

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    img.src = src;
  });
}

function cssFont(variable: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.body).getPropertyValue(variable).trim();
  return value ? `${value}, ${fallback}` : fallback;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: (px: number) => string,
  startPx: number,
): void {
  let px = startPx;
  ctx.font = font(px);
  while (px > 14 && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = font(px);
  }
}

type ThemeColors = (typeof THEME_COLORS)[PhotoTheme];

function drawStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  colors: ThemeColors,
  garland: HTMLImageElement,
  clusterL: HTMLImageElement,
  clusterR: HTMLImageElement,
): void {
  const W = PHOTO_WIDTH;
  const { groundY, archRadius, archCenterY } = STUDIO_BACKDROP;
  const cx = W / 2;
  ctx.fillStyle = colors.studioBg;
  ctx.fillRect(0, 0, W, PHOTO_HEIGHT);

  // Soft disc behind the group
  ctx.fillStyle = colors.studioDisc;
  ctx.beginPath();
  ctx.arc(cx, archCenterY + 90, archRadius + 40, 0, Math.PI * 2);
  ctx.fill();

  // Gold arch (gapura) standing on the ground line
  ctx.strokeStyle = colors.gold;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx - archRadius, groundY);
  ctx.lineTo(cx - archRadius, archCenterY);
  ctx.arc(cx, archCenterY, archRadius, Math.PI, 0);
  ctx.lineTo(cx + archRadius, groundY);
  ctx.stroke();

  // Ground
  ctx.fillStyle = colors.ground;
  ctx.beginPath();
  ctx.ellipse(cx, groundY, archRadius + 70, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Florals: garland crowning the arch, clusters climbing its feet
  const gw = 440;
  ctx.drawImage(garland, cx - gw / 2, archCenterY - archRadius - 70, gw, gw * (garland.height / garland.width));
  const cw = 250;
  ctx.drawImage(clusterL, cx - archRadius - cw / 2 - 20, groundY - 250, cw, cw * (clusterL.height / clusterL.width));
  ctx.drawImage(clusterR, cx + archRadius - cw / 2 + 20, groundY - 250, cw, cw * (clusterR.height / clusterR.width));
}

function drawNameTag(ctx: CanvasRenderingContext2D, tag: StudioNameTag, colors: ThemeColors, font: string): void {
  const text = tag.text.slice(0, 26);
  ctx.font = `700 30px ${font}`;
  const padX = 20;
  const h = 50;
  const w = Math.min(420, ctx.measureText(text).width + padX * 2);
  const x = Math.min(Math.max(tag.x - w / 2, FRAME_INSET), PHOTO_WIDTH - FRAME_INSET - w);
  const y = tag.y - h - 14;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.18)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = colors.tagBg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  // Little pointer toward the head
  ctx.moveTo(tag.x - 10, y + h);
  ctx.lineTo(tag.x, y + h + 12);
  ctx.lineTo(tag.x + 10, y + h);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = colors.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.stroke();
  ctx.fillStyle = colors.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1, w - padX);
}

/** Draws the final photo and returns it as a JPEG blob */
export async function composePhoto(input: ComposeInput): Promise<Blob> {
  const W = PHOTO_WIDTH;
  const H = PHOTO_HEIGHT;
  const colors = THEME_COLORS[input.theme];
  const layout = computePhotoLayout(input.pose, input.source, W, H);
  const dir = `/images/2d/${input.theme}`;
  const studio = input.source === 'studio';

  const [cornerL, cornerR, crest, couple, garland, clusterL, clusterR] = await Promise.all([
    loadImage(`${dir}/floral-corner-tl.webp`),
    loadImage(`${dir}/floral-corner-tr.webp`),
    loadImage(`${dir}/floral-crest-top.webp`),
    layout.couple ? loadImage(`${dir}/calon-pengantin.webp`) : Promise.resolve(null),
    studio ? loadImage(`${dir}/floral-garland-lg.webp`) : Promise.resolve(null),
    studio ? loadImage(`${dir}/floral-cluster-l.webp`) : Promise.resolve(null),
    studio ? loadImage(`${dir}/floral-cluster-r.webp`) : Promise.resolve(null),
  ]);

  const serif = cssFont('--font-cormorant', 'Georgia, serif');
  const script = cssFont('--font-great-vibes', 'cursive');
  const sans = cssFont('--font-jakarta', 'system-ui, sans-serif');
  // Web fonts only download once used; load the ones the canvas needs before drawing text
  if (typeof document !== 'undefined' && document.fonts) {
    await Promise.all([
      document.fonts.load(`italic 500 34px ${serif}`),
      document.fonts.load(`400 92px ${script}`),
      document.fonts.load(`600 24px ${sans}`),
      document.fonts.load(`700 30px ${sans}`),
    ]).catch(() => undefined);
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');

  if (studio && garland && clusterL && clusterR) {
    // 1a. Themed arch backdrop, then the transparent 3D studio render on top
    drawStudioBackdrop(ctx, colors, garland, clusterL, clusterR);
    ctx.drawImage(input.photo, 0, 0, W, H);
    for (const tag of input.nameTags ?? []) drawNameTag(ctx, tag, colors, sans);
  } else {
    // 1b. Camera photo covering the frame
    ctx.fillStyle = colors.sky;
    ctx.fillRect(0, 0, W, H);
    const focus = input.mirror ? 1 - layout.photoFocusX : layout.photoFocusX;
    const crop = coverCrop(input.photoSize.width, input.photoSize.height, W, H, focus);
    ctx.save();
    if (input.mirror) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(input.photo, crop.x, crop.y, crop.w, crop.h, 0, 0, W, H);
    ctx.restore();
  }

  // 2. Text band fading up from the bottom
  const fadeTop = layout.textBandTop - (studio ? 60 : 160);
  const grad = ctx.createLinearGradient(0, fadeTop, 0, H);
  grad.addColorStop(0, `${colors.band}00`);
  grad.addColorStop(studio ? 0.3 : 0.45, `${colors.band}E6`);
  grad.addColorStop(1, colors.band);
  ctx.fillStyle = grad;
  ctx.fillRect(0, fadeTop, W, H - fadeTop);

  // 3. 2D couple: small on the right (camera) or a tiny corner ornament (studio)
  if (couple && layout.couple) {
    const c = layout.couple;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = studio ? 8 : 20;
    ctx.shadowOffsetY = studio ? 3 : 6;
    ctx.drawImage(couple, c.x, c.y, c.w, c.h);
    ctx.restore();
  }

  // 4. Frame: double gold border, floral corners and crest
  ctx.strokeStyle = colors.gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  const cs = layout.cornerSize;
  ctx.drawImage(cornerL, 0, 0, cs, cs * (cornerL.height / cornerL.width));
  ctx.drawImage(cornerR, W - cs, 0, cs, cs * (cornerR.height / cornerR.width));
  if (!studio) ctx.drawImage(crest, layout.crest.x, layout.crest.y, layout.crest.w, layout.crest.h);

  // 5. Invitation text
  const maxTextW = layout.textMaxWidth;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = colors.muted;
  ctx.font = `italic 500 34px ${serif}`;
  ctx.fillText('The Wedding of', W / 2, H - 220);

  ctx.fillStyle = colors.ink;
  fitText(ctx, input.text.coupleNames, maxTextW, (px) => `400 ${px}px ${script}`, 92);
  ctx.fillText(input.text.coupleNames, W / 2, H - 142);

  ctx.fillStyle = colors.muted;
  fitText(ctx, input.text.dateLabel.toUpperCase(), maxTextW, (px) => `600 ${px}px ${sans}`, 24);
  ctx.fillText(input.text.dateLabel.toUpperCase(), W / 2, H - 98);

  const footer = `bersama ${input.text.guestName}  ·  ${input.text.hashtag}`;
  ctx.fillStyle = colors.ink;
  fitText(ctx, footer, maxTextW, (px) => `italic 500 ${px}px ${serif}`, 28);
  ctx.fillText(footer, W / 2, H - 62);

  return canvasToJpeg(canvas, 0.92);
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat foto'))),
      'image/jpeg',
      quality,
    );
  });
}

/** Mid-quality copy for the Papan Kenangan board (≈720×900, JPEG 0.72) */
export const BOARD_PHOTO = { width: 720, height: 900, quality: 0.72 } as const;
/** Small copy shown as a texture on the 3D board (240×300, JPEG 0.7) */
export const BOARD_THUMB = { width: 240, height: 300, quality: 0.7 } as const;

/** Re-encodes the composed photo at a smaller size for upload */
export async function downscalePhoto(
  source: Blob,
  target: { width: number; height: number; quality: number },
): Promise<Blob> {
  const url = URL.createObjectURL(source);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, target.width, target.height);
    return await canvasToJpeg(canvas, target.quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
