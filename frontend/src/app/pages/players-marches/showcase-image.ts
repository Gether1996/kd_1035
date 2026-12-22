import { GEAR_SLOTS, ArmoryItem, Gear, GearSlot, INSCRIPTION_RARITIES, roman } from '../../core/armory';
import { StatRow } from '../../shared/stat-label';

/** One march of the picture, everything already in the language of the page */
export interface ShowcaseMarch {
  commanders: { name: string; skills: string; src: string | undefined }[];
  gear: Gear;
  crit: string;
  formation: { name: string; icon: string } | null;
  inscriptions: { name: string; rarity: (typeof INSCRIPTION_RARITIES)[number] }[];
  stats: StatRow[];
}

export interface Showcase {
  name: string;
  second: string;
  vip: string;
  avatar: string;
  stats: { label: string; value: string }[];
  marches: ShowcaseMarch[];
  items: ReadonlyMap<string, ArmoryItem>;
  /** the last line: the website */
  footer: string;
}

const PAD = 48;
const CARD = 340;
const GAP = 20;
const HEAD = 260;
const FOOT = 64;
/** four cards: the banner needs it for the name beside the three numbers, also with a single march */
const MIN_WIDTH = 2 * PAD + 4 * CARD + 3 * GAP;
/** a picture that does not come (Discord's avatar) is left out */
const PATIENCE_MS = 8000;
const GEAR = 236;
/** the lattice of shared/gear-grid.scss: the middle of every diamond in halves of a diamond */
const AT: Record<GearSlot, [number, number]> = {
  helmet: [2, 1],
  chest: [2, 3],
  weapon: [1, 4],
  gloves: [3, 4],
  legs: [2, 5],
  accessory1: [1, 6],
  accessory2: [3, 6],
  boots: [2, 7],
};

/**
 * "Prehľad účtu" as a picture to show off with on Discord (Gether 22. 12. 2026: "ten, čím sa má človek pýšiť"): the
 * banner with the player's numbers, then every march – up to five in a row. Drawn in the visitor's browser in the
 * colours, fonts and frames of the design on; nothing is sent anywhere.
 */
export async function showcaseImage(data: Showcase): Promise<Blob> {
  const count = data.marches.length;
  const cols = count <= 5 ? Math.max(1, count) : Math.ceil(count / 2);
  const width = Math.max(MIN_WIDTH, 2 * PAD + cols * CARD + (cols - 1) * GAP);
  const look = readLook();
  await loadFonts(look, data);
  const picture = await loadPictures(data);

  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d')!;
  const rows: { marches: ShowcaseMarch[]; heights: Heights }[] = [];
  for (let i = 0; i < count; i += cols) {
    const marches = data.marches.slice(i, i + cols);
    rows.push({ marches, heights: measure(c, look, marches) });
  }
  const height = PAD + HEAD + rows.reduce((sum, row) => sum + GAP + total(row.heights), 0) + FOOT;
  canvas.width = width;
  canvas.height = height; // resets the context, so nothing is set before

  c.fillStyle = look.bg;
  c.fillRect(0, 0, width, height);
  await art(look.art('--art-map'), width, height).then((map) => map && c.drawImage(map, 0, 0, width, height));

  await banner(c, look, data, picture, width - 2 * PAD);
  let y = PAD + HEAD + GAP;
  for (const { marches, heights } of rows) {
    let x = (width - marches.length * CARD - (marches.length - 1) * GAP) / 2;
    for (const march of marches) {
      card(c, look, march, heights, data.items, picture, x, y);
      x += CARD + GAP;
    }
    y += total(heights) + GAP;
  }
  c.textAlign = 'center';
  c.font = `600 20px ${look.body}`;
  c.fillStyle = look.dim;
  c.fillText(data.footer, width / 2, height - 24);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('the picture could not be made'))), 'image/png'),
  );
}

// ---------------------------------------------------------------- the design

interface Look {
  display: string;
  body: string;
  bg: string;
  text: string;
  dim: string;
  line: string;
  lineStrong: string;
  gold100: string;
  gold300: string;
  gold400: string;
  gold600: string;
  tone: (name: string) => string;
  shape: string;
  castleX: string;
  art: (name: string) => string;
}

function readLook(): Look {
  const root = getComputedStyle(document.documentElement);
  // colours through an element: the browser resolves color-mix() and var() to what a canvas understands
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.append(probe);
  const color = (value: string): string => {
    probe.style.color = '';
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const names = ['--rarity-legendary', '--rarity-epic', '--rarity-elite', '--rarity-advanced', '--rarity-common', '--insc-gold', '--insc-blue', '--insc-white'];
  const tones = new Map(names.map((name) => [name, color(`var(${name})`)]));
  const look: Look = {
    display: root.getPropertyValue('--font-display').trim() || 'serif',
    body: root.getPropertyValue('--font-body').trim() || 'sans-serif',
    bg: color('var(--bg)'),
    text: color('var(--text)'),
    dim: color('var(--text-dim)'),
    line: color('var(--line)'),
    lineStrong: color('var(--line-strong)'),
    gold100: color('var(--gold-100)'),
    gold300: color('var(--gold-300)'),
    gold400: color('var(--gold-400)'),
    gold600: color('var(--gold-600)'),
    tone: (name) => tones.get(name) ?? '#888',
    shape: root.getPropertyValue('--portrait-shape').trim(),
    castleX: root.getPropertyValue('--art-castle-x'),
    art: (name) => /url\((["']?)(.*?)\1\)/.exec(root.getPropertyValue(name))?.[2] ?? '',
  };
  probe.remove();
  return look;
}

async function loadFonts(look: Look, data: Showcase): Promise<void> {
  const names = data.name + data.marches.flatMap((m) => m.commanders.map((c) => c.name)).join('');
  await Promise.all([
    document.fonts.load(`700 26px ${look.display}`, names),
    document.fonts.load(`600 20px ${look.body}`, names),
    document.fonts.load(`700 20px ${look.body}`, '0123456789%'),
    document.fonts.load(`400 20px ${look.body}`, names),
  ]).catch(() => []); // a system font then
}

// ---------------------------------------------------------------- pictures

type Pictures = (src: string | undefined) => HTMLImageElement | undefined;

function load(src: string, anonymous = false): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    // Discord's avatars allow it; without it the canvas could not be read back
    if (anonymous) image.crossOrigin = 'anonymous';
    setTimeout(() => resolve(undefined), PATIENCE_MS);
    image.onload = () => resolve(image);
    image.onerror = () => resolve(undefined);
    image.src = src;
  });
}

async function loadPictures(data: Showcase): Promise<Pictures> {
  const all = new Set<string>();
  const add = (src: string | undefined) => src && all.add(src);
  add(data.avatar);
  for (const march of data.marches) {
    march.commanders.forEach((c) => add(c.src));
    add(march.formation?.icon);
    march.stats.forEach((s) => add(s.icon));
    for (const slot of GEAR_SLOTS) {
      const piece = march.gear[slot];
      add(piece && data.items.get(piece.item)?.icon);
      if (piece?.crit) add(march.crit);
    }
  }
  const loaded = new Map<string, HTMLImageElement | undefined>();
  await Promise.all([...all].map(async (src) => loaded.set(src, await load(src, /^https?:/.test(src)))));
  return (src) => (src ? loaded.get(src) : undefined);
}

/** A landscape of the design. They have only a viewBox: Firefox draws such an SVG only once it has a size. */
async function art(src: string, width: number, height: number): Promise<HTMLImageElement | undefined> {
  if (!src) return undefined;
  try {
    const response = await fetch(src);
    if (!response.ok) return undefined;
    const svg = (await response.text()).replace('<svg ', `<svg width="${Math.round(width)}" height="${Math.round(height)}" `);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = await load(url);
    URL.revokeObjectURL(url);
    return image;
  } catch {
    return undefined; // the picture goes without it
  }
}

// ---------------------------------------------------------------- the banner

async function banner(c: CanvasRenderingContext2D, look: Look, data: Showcase, picture: Pictures, width: number): Promise<void> {
  const artHeight = (width * 9) / 16;
  const [sky, far, mid, castle] = await Promise.all([
    ...['--art-page-sky', '--art-far', '--art-mid'].map((name) => art(look.art(name), width, artHeight)),
    art(look.art('--art-castle'), 900, 506),
  ]);
  c.save();
  c.translate(PAD, PAD);
  c.beginPath();
  c.roundRect(0, 0, width, HEAD, 14);
  c.save();
  c.clip();
  for (const layer of [sky, far, mid]) if (layer) c.drawImage(layer, 0, (HEAD - artHeight) * 0.62, width, artHeight);
  if (castle) {
    // the landmark in the middle (--art-castle-x is for the page's 800 px), dissolving to the sides
    const shift = Number(/([+-])\s*(\d+)px/.exec(look.castleX)?.slice(1).join('') ?? 0) * (900 / 800);
    const soft = document.createElement('canvas');
    soft.width = 900;
    soft.height = 506;
    const s = soft.getContext('2d')!;
    s.drawImage(castle, shift, 0, 900, 506);
    s.globalCompositeOperation = 'destination-in';
    s.fillStyle = gradient(s, 0, 0, 900, 0, [[0.3, 'transparent'], [0.42, '#000'], [0.58, '#000'], [0.7, 'transparent']]);
    s.fillRect(0, 0, 900, 506);
    c.drawImage(soft, (width - 900) / 2, (HEAD - 506) * 0.52);
  }
  // darker where the text is
  c.globalAlpha = 0.8;
  c.fillStyle = gradient(c, 0, 0, width, 0, [[0, look.bg], [0.5, 'transparent'], [1, look.bg]]);
  c.fillRect(0, 0, width, HEAD);
  c.fillStyle = gradient(c, 0, 0, 0, HEAD, [[0.35, 'transparent'], [1, look.bg]]);
  c.fillRect(0, 0, width, HEAD);
  c.restore();
  c.strokeStyle = look.lineStrong;
  c.lineWidth = 1.5;
  c.stroke();

  portrait(c, look, picture(data.avatar), initials(data.name), 36, 56, 148, 5);

  // the numbers on the right first: the name gets the room left
  c.textBaseline = 'alphabetic';
  let right = width - 36;
  for (const stat of [...data.stats].reverse()) {
    c.font = `700 52px ${look.display}`;
    const value = c.measureText(stat.value).width;
    c.font = `600 17px ${look.body}`;
    const label = stat.label.toLocaleUpperCase();
    const block = Math.max(value, c.measureText(label).width);
    c.textAlign = 'left';
    c.fillStyle = look.dim;
    c.fillText(label, right - block, 104);
    c.font = `700 52px ${look.display}`;
    c.fillStyle = look.gold300;
    c.fillText(stat.value, right - block, 158);
    right -= block + 40;
  }

  const left = 212;
  const room = right - left;
  c.textAlign = 'left';
  const size = fit(c, data.name, room, 58, 26, (px) => `700 ${px}px ${look.display}`);
  const name = clip(c, data.name, room);
  const end = left + c.measureText(name).width;
  if (end > width * 0.36) {
    // a long name reaches over the landmark: the night goes with it
    c.save();
    c.beginPath();
    c.roundRect(1, 1, width - 2, HEAD - 2, 13);
    c.clip();
    c.globalAlpha = 0.78;
    c.fillStyle = gradient(c, left, 0, end + 240, 0, [[0, 'transparent'], [0.25, look.bg], [(end - left) / (end + 240 - left), look.bg], [1, 'transparent']]);
    c.fillRect(left, 0, end + 240 - left, HEAD);
    c.restore();
  }
  c.fillStyle = look.gold100;
  c.fillText(name, left, 124);
  let x = left;
  if (data.vip) {
    c.font = `700 20px ${look.body}`;
    const pill = c.measureText(data.vip).width + 32;
    c.beginPath();
    c.roundRect(x, 146, pill, 36, 18);
    c.fillStyle = gilt(c, look, 146, 182);
    c.fill();
    c.fillStyle = look.bg;
    c.fillText(data.vip, x + 16, 171);
    x += pill + 16;
  }
  if (data.second && size) {
    c.font = `400 22px ${look.body}`;
    c.fillStyle = look.dim;
    c.fillText(clip(c, data.second, right - x), x, 172);
  }
  c.restore();
}

// ---------------------------------------------------------------- a march

/** the parts of a card: the same height in every card of a row, so they line up like on the page */
interface Heights {
  names: number;
  chips: number;
  formation: number;
  stats: number;
}
const FACES = 160;
const PRIMARY = 28;
const SECOND = 24;
const CHIP = 30;
const STAT = 42;

function total(h: Heights): number {
  return FACES + h.names + 18 + GEAR * 2 + 22 + h.chips + h.formation + h.stats + 24;
}

function measure(c: CanvasRenderingContext2D, look: Look, marches: ShowcaseMarch[]): Heights {
  const most = (value: (m: ShowcaseMarch) => number) => Math.max(0, ...marches.map(value));
  return {
    names: most((m) => names(c, look, m).reduce((sum, line) => sum + (line.primary ? PRIMARY : SECOND), 0)),
    chips: most((m) => chips(c, look, m).length * CHIP) + 14,
    formation: most((m) => (m.formation ? 52 : 0)),
    stats: most((m) => m.stats.length * STAT),
  };
}

function names(c: CanvasRenderingContext2D, look: Look, march: ShowcaseMarch): { text: string; primary: boolean; end: string }[] {
  return march.commanders.flatMap((commander, i) => {
    c.font = i ? `400 18px ${look.body}` : `700 23px ${look.display}`;
    const lines = wrap(c, commander.name, CARD - 70);
    return lines.map((text, n) => ({ text, primary: !i, end: n === lines.length - 1 ? commander.skills : '' }));
  });
}

function chips(c: CanvasRenderingContext2D, look: Look, march: ShowcaseMarch): { name: string; rarity: string; width: number }[][] {
  c.font = `600 15px ${look.body}`;
  const rows: { name: string; rarity: string; width: number }[][] = [];
  let free = 0;
  for (const { name, rarity } of march.inscriptions) {
    const width = c.measureText(name).width + 22;
    if (free < width) {
      rows.push([]);
      free = CARD - 28 + 6;
    }
    rows.at(-1)!.push({ name, rarity, width });
    free -= width + 6;
  }
  return rows;
}

function card(
  c: CanvasRenderingContext2D,
  look: Look,
  march: ShowcaseMarch,
  heights: Heights,
  items: ReadonlyMap<string, ArmoryItem>,
  picture: Pictures,
  x: number,
  y: number,
): void {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.roundRect(0, 0, CARD, total(heights), 12);
  c.globalAlpha = 0.72; // Discord shows the picture small: the map only hints behind the text
  c.fillStyle = look.bg;
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = look.line;
  c.lineWidth = 1.5;
  c.stroke();

  const [primary, secondary] = march.commanders;
  const middle = CARD / 2;
  if (primary) portrait(c, look, picture(primary.src), initials(primary.name), secondary ? middle - 80 : middle - 58, 28, 116, 4);
  if (secondary) portrait(c, look, picture(secondary.src), initials(secondary.name), middle + 12, 78, 70, 3);

  let top = FACES;
  c.textBaseline = 'alphabetic';
  let line = top;
  for (const { text, primary: first, end } of names(c, look, march)) {
    c.font = first ? `700 23px ${look.display}` : `400 18px ${look.body}`;
    const crown = end === '5555';
    const width = c.measureText(text).width;
    const tail = crown ? 24 : end ? 46 : 0;
    const start = middle - (width + tail) / 2;
    c.textAlign = 'left';
    c.fillStyle = first ? look.gold100 : look.dim;
    c.fillText(text, start, line + 24);
    if (crown) drawCrown(c, look.gold300, start + width + 8, line + 10, 16);
    else if (end) {
      c.font = `400 15px ${look.body}`;
      c.fillStyle = look.dim;
      c.fillText(end, start + width + 8, line + 24);
    }
    line += first ? PRIMARY : SECOND;
  }
  top += heights.names + 18;

  for (const slot of GEAR_SLOTS) item(c, look, march, slot, items, picture, middle - GEAR / 2, top);
  top += GEAR * 2 + 22;

  let chipTop = top;
  for (const row of chips(c, look, march)) {
    let left = middle - (row.reduce((sum, chip) => sum + chip.width, 0) + (row.length - 1) * 6) / 2;
    for (const chip of row) {
      const tone = look.tone(chip.rarity === 'special' ? '--insc-gold' : chip.rarity === 'rare' ? '--insc-blue' : '--insc-white');
      c.beginPath();
      c.roundRect(left, chipTop, chip.width, 25, 12.5);
      c.globalAlpha = 0.16;
      c.fillStyle = tone;
      c.fill();
      c.globalAlpha = 0.6;
      c.strokeStyle = tone;
      c.lineWidth = 1;
      c.stroke();
      c.globalAlpha = 1;
      c.font = `600 15px ${look.body}`;
      c.textAlign = 'left';
      c.fillStyle = tone;
      c.fillText(chip.name, left + 11, chipTop + 18);
      left += chip.width + 6;
    }
    chipTop += CHIP;
  }
  top += heights.chips;

  if (march.formation) {
    c.font = `600 20px ${look.body}`;
    const width = c.measureText(march.formation.name).width;
    const left = middle - (width + 48) / 2;
    contain(c, picture(march.formation.icon), left, top, 38);
    c.textAlign = 'left';
    c.fillStyle = look.text;
    c.fillText(march.formation.name, left + 48, top + 27);
  }
  top += heights.formation;

  for (const stat of march.stats) {
    contain(c, picture(stat.icon), 20, top + 2, 20);
    c.font = `400 18px ${look.body}`;
    c.textAlign = 'left';
    c.fillStyle = look.dim;
    c.fillText(stat.label, 48, top + 19);
    c.font = `700 18px ${look.body}`;
    c.textAlign = 'right';
    c.fillStyle = stat.max ? look.gold300 : look.text;
    c.fillText(stat.value, CARD - 20, top + 19);
    const full = CARD - 40;
    c.fillStyle = look.dim;
    c.globalAlpha = 0.2;
    bar(c, 20, top + 27, full);
    c.globalAlpha = stat.max ? 1 : 0.75;
    c.fillStyle = stat.max ? gilt(c, look, top + 27, top + 33) : look.dim;
    if (stat.fill > 0) bar(c, 20, top + 27, full * stat.fill);
    c.globalAlpha = 1;
    top += STAT;
  }
  c.restore();
}

function bar(c: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  c.beginPath();
  c.roundRect(x, y, Math.max(width, 6), 6, 3);
  c.fill();
}

function item(
  c: CanvasRenderingContext2D,
  look: Look,
  march: ShowcaseMarch,
  slot: GearSlot,
  items: ReadonlyMap<string, ArmoryItem>,
  picture: Pictures,
  left: number,
  top: number,
): void {
  const unit = GEAR / 4;
  const x = left + AT[slot][0] * unit;
  const y = top + AT[slot][1] * unit;
  const radius = unit * 0.94;
  const piece = march.gear[slot];
  const found = piece && items.get(piece.item);
  diamond(c, x, y, radius);
  c.fillStyle = found ? look.tone(`--rarity-${found.rarity}`) : look.lineStrong;
  c.globalAlpha = found ? 0.8 : 0.5;
  c.fill();
  c.globalAlpha = 1;
  diamond(c, x, y, radius - 4);
  c.fillStyle = look.bg;
  c.fill();
  if (!piece || !found) return;
  const size = unit * 1.05;
  contain(c, picture(found.icon), x - size / 2, y - size / 2, size);
  if (piece.crit) contain(c, picture(march.crit), x + unit * 0.16, y + unit * 0.16, unit * 0.38);
  if (piece.iconic) {
    diamond(c, x, y + radius * 0.96, unit * 0.23);
    c.fillStyle = look.gold300;
    c.fill();
    c.strokeStyle = look.gold600;
    c.lineWidth = 1;
    c.stroke();
    c.font = `700 11px ${look.display}`;
    c.textAlign = 'center';
    c.fillStyle = look.bg;
    c.fillText(roman(piece.iconic), x, y + radius * 0.96 + 4);
  }
}

// ---------------------------------------------------------------- drawing

function diamond(c: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  c.beginPath();
  c.moveTo(x, y - radius);
  c.lineTo(x + radius, y);
  c.lineTo(x, y + radius);
  c.lineTo(x - radius, y);
  c.closePath();
}

function gradient(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

/** the metal of the frames on the page (--gilt in account-overview.scss) */
function gilt(c: CanvasRenderingContext2D, look: Look, top: number, bottom: number): CanvasGradient {
  return gradient(c, 0, top, 0, bottom, [[0, look.gold100], [0.55, look.gold400], [1, look.gold600]]);
}

function portrait(
  c: CanvasRenderingContext2D,
  look: Look,
  image: HTMLImageElement | undefined,
  letters: string,
  x: number,
  y: number,
  size: number,
  frame: number,
): void {
  c.save();
  shape(c, look.shape, x, y, size);
  c.fillStyle = gilt(c, look, y, y + size);
  c.fill();
  shape(c, look.shape, x + frame, y + frame, size - 2 * frame);
  c.clip();
  c.fillStyle = look.bg;
  c.fillRect(x, y, size, size);
  if (image) c.drawImage(image, x + frame, y + frame, size - 2 * frame, size - 2 * frame);
  else {
    c.font = `700 ${Math.round(size * 0.34)}px ${look.display}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = look.gold300;
    c.fillText(letters, x + size / 2, y + size / 2);
  }
  c.restore();
}

/** --portrait-shape of the design as a path: polygon(…), circle(…) or inset(0 round …) */
function shape(c: CanvasRenderingContext2D, css: string, x: number, y: number, size: number): void {
  c.beginPath();
  const polygon = /^polygon\((.*)\)$/.exec(css);
  if (polygon) {
    for (const point of polygon[1].split(',')) {
      const [px, py] = point.trim().split(/\s+/).map((part) => (parseFloat(part) / 100) * size);
      c.lineTo(x + px, y + py);
    }
    c.closePath();
  } else if (css.startsWith('circle')) {
    c.arc(x + size / 2, y + size / 2, size / 2, 0, 2 * Math.PI);
  } else {
    const length = (part: string) => (part.endsWith('%') ? (parseFloat(part) / 100) * size : parseFloat(part));
    const [across, down] = (/round (.*)\)$/.exec(css)?.[1] ?? '20%').split('/').map((side) => side.trim().split(/\s+/).map(length));
    c.roundRect(x, y, size, size, across.map((radius, i) => ({ x: radius, y: down?.[i] ?? radius })));
  }
}

/** the crown of the expertise (the icon of the page) */
function drawCrown(c: CanvasRenderingContext2D, color: string, x: number, y: number, size: number): void {
  c.save();
  c.translate(x, y);
  c.scale(size / 24, size / 24);
  c.strokeStyle = color;
  c.lineWidth = 2.4;
  c.lineJoin = 'round';
  c.stroke(new Path2D('M2 7 L6.5 12 L12 4 L17.5 12 L22 7 L19.5 17 H4.5 Z M5 21 H19'));
  c.restore();
}

function contain(c: CanvasRenderingContext2D, image: HTMLImageElement | undefined, x: number, y: number, size: number): void {
  if (!image) return;
  const [w, h] = [image.naturalWidth || size, image.naturalHeight || size];
  const scale = size / Math.max(w, h);
  c.drawImage(image, x + (size - w * scale) / 2, y + (size - h * scale) / 2, w * scale, h * scale);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function wrap(c: CanvasRenderingContext2D, text: string, room: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && c.measureText(longer).width <= room) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** the biggest size the text fits in; it stays set as the font */
function fit(c: CanvasRenderingContext2D, text: string, room: number, from: number, to: number, font: (px: number) => string): number {
  let px = from;
  do c.font = font(px);
  while (c.measureText(text).width > room && (px -= 2) >= to);
  return px;
}

function clip(c: CanvasRenderingContext2D, text: string, room: number): string {
  if (c.measureText(text).width <= room) return text;
  let end = text.length;
  while (end > 1 && c.measureText(`${text.slice(0, end)}…`).width > room) end--;
  return `${text.slice(0, end)}…`;
}
