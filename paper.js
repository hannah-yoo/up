/**
 * paper.js — Rice Paper Cloth Simulation & Stacking Karma Sticker Game
 *
 * Layers:
 *   SVG layer 1:    '業' title — solid black, transitions to 3D engraved inner shadow on game start.
 *   Assets layer 2: decorative assets (flowers, paper strips) — always visible; acts as palette.
 *   Canvas layer 3: Jibang cloth columns — burn away on click; then becomes the stacking surface.
 */

'use strict';

// ─────────────────────────────────────────────
//  Canvas setup — responsive full-bleed design space
//  The design height stays 982 (the original Figma frame height); the design
//  width follows the viewport aspect ratio (W = 982 × vw / vh). The stage is
//  then scaled to cover the viewport exactly, so the cream poster sheet fills
//  100vw × 100dvh with no letterbox bars on any screen.
// ─────────────────────────────────────────────
const paperCanvas = document.getElementById('paperCanvas');
const ctx         = paperCanvas.getContext('2d', { willReadFrequently: true });
const posterStage = document.getElementById('posterStage');
const rootEl      = document.documentElement;

const BASE_W = 1512;
const H = 982;
let W = BASE_W;
let RS = 1; // canvas backing-store scale (keeps the canvas crisp on high-DPR screens)

// Layout values (recomputed by computeLayout for every viewport)
let compactLayout = false;
let COL_W = 283;
let COL_H = 554;
const COL_GAP = 12;
let LEFT_X = 467, RIGHT_X = 762, LEFT_Y = 79, RIGHT_Y = 79;
let titleW = 700, titleLeft = 406, titleTop = -108, titleCx = 756, titleBaselineY = 542;
let titleScale = 1;
let textStyle = null;
let assetRects = {};

const ASSET_BASE = {
  strip1: { x: 84,  y: 722, w: 277, h: 183 },
  red:    { x: 361, y: 737, w: 251, h: 165 },
  yellow: { x: 635, y: 750, w: 230, h: 152 },
  blue:   { x: 865, y: 722, w: 302, h: 199 },
  strip2: { x: 1094, y: 712, w: 382, h: 252 }
};
const ASSET_CLASSES = {
  strip1: 'paper-strip-1',
  red: 'flower-red',
  yellow: 'flower-yellow',
  blue: 'flower-blue',
  strip2: 'paper-strip-2'
};
const ASSET_ORDER = ['strip1', 'red', 'yellow', 'blue', 'strip2'];

function makeTextStyle(font) {
  return {
    font: font,
    lineH: font * 1.6,
    padX: Math.max(12, font * 1.1),
    padTop: Math.max(24, font * 2.0),
    padBottom: Math.max(20, font * 1.8),
    cut: font * 2.2
  };
}

// Compute every design-unit position for the current viewport.
function computeLayout() {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);

  W = Math.round((vw / vh) * H * 100) / 100;
  compactLayout = W < 800;
  const cx = W / 2;

  // ── Decorative asset palette along the bottom ──
  const assetScale = W >= BASE_W ? 1 : W / BASE_W;
  const bottomMargin = Math.max(14 / (vh / H), 18 * assetScale);
  const paletteBottom = H - bottomMargin;
  const spread = W >= BASE_W
    ? Math.max(1, (W - 36 - ASSET_BASE.strip2.w - 84) / (ASSET_BASE.strip2.x - 84))
    : 1;

  assetRects = {};
  for (const key of ASSET_ORDER) {
    const b = ASSET_BASE[key];
    const w = b.w * assetScale;
    const h = b.h * assetScale;
    const x = W >= BASE_W ? 84 + (b.x - 84) * spread : b.x * assetScale;
    const bottomNew = paletteBottom - (964 - (b.y + b.h)) * assetScale;
    assetRects[key] = { x: x, y: bottomNew - h, w: w, h: h };
  }
  const paletteTop = Math.min(...ASSET_ORDER.map(key => assetRects[key].y));

  // ── Title 業 ──
  titleW = compactLayout ? Math.min(700, W - 24) : 700;
  titleScale = titleW / 700;
  titleLeft = cx - titleW / 2;
  titleCx = cx;

  // ── Jibang text columns ──
  COL_W = Math.min(283, compactLayout ? (W - 32 - COL_GAP) / 2 : 283);

  if (compactLayout) {
    const availH = paletteTop - 20 - LEFT_Y;
    let chosen = null;
    // Pick the largest type size that still fits between the top and the palette.
    for (let f = 22; f >= 11.5; f -= 0.5) {
      const st = makeTextStyle(f);
      const hL = measureTextHeight(TEXT_LEFT, COL_W, st);
      const hR = measureTextHeight(TEXT_RIGHT, COL_W, st);
      const colH = Math.ceil(Math.max(hL, hR)) + st.padTop + st.padBottom;
      if (LEFT_Y + colH <= availH) { chosen = { st: st, colH: colH }; break; }
    }
    if (!chosen) {
      const st = makeTextStyle(11.5);
      const hL = measureTextHeight(TEXT_LEFT, COL_W, st);
      const hR = measureTextHeight(TEXT_RIGHT, COL_W, st);
      chosen = { st: st, colH: Math.ceil(Math.max(hL, hR)) + st.padTop + st.padBottom };
    }
    textStyle = chosen.st;
    COL_H = Math.max(120, chosen.colH);
  } else {
    textStyle = makeTextStyle(16);
    textStyle.padX = 30;
    textStyle.padTop = 45;
    textStyle.padBottom = 67;
    textStyle.cut = 35;
    const hL = measureTextHeight(TEXT_LEFT, COL_W, textStyle);
    const hR = measureTextHeight(TEXT_RIGHT, COL_W, textStyle);
    COL_H = Math.max(554, Math.ceil(Math.max(hL, hR)) + textStyle.padBottom);
  }

  LEFT_X = cx - COL_W - COL_GAP / 2;
  RIGHT_X = cx + COL_GAP / 2;
  LEFT_Y = 79;
  RIGHT_Y = 79;

  // ── Title vertical position ──
  if (compactLayout) {
    // Sit slightly above the middle of the columns block.
    const glyphCenter = LEFT_Y + COL_H * 0.44;
    titleTop = glyphCenter - 388.5 * titleScale;
  } else {
    titleTop = -108;
  }
  titleBaselineY = titleTop + 650 * titleScale;

  rootEl.style.setProperty('--vw', vw + 'px');
  rootEl.style.setProperty('--vh', vh + 'px');
  rootEl.style.setProperty('--scale', String(vh / H));
  // A4 landscape with 10mm margins: 277mm × 190mm at 96dpi
  rootEl.style.setProperty('--print-scale', String(Math.min(1046.93 / W, 718.11 / H)));
}

// Apply the layout: stage geometry, layers, canvas backing store and simulation.
function applyLayout() {
  computeLayout();

  const dpr = window.devicePixelRatio || 1;
  // Crisp on Retina/high-DPR screens, capped so the cloth simulation stays fast.
  RS = Math.max(1, Math.min(dpr, 2, Math.sqrt(4.5e6 / (W * H))));

  posterStage.style.width = W + 'px';
  posterStage.style.height = H + 'px';

  const svg = document.getElementById('bgTitleSvg');
  if (svg) {
    svg.style.left = titleLeft + 'px';
    svg.style.top = titleTop + 'px';
    svg.style.width = titleW + 'px';
    svg.style.height = (titleW * 840 / 700) + 'px';
  }

  for (const key of ASSET_ORDER) {
    const el = document.querySelector('.asset.' + ASSET_CLASSES[key]);
    const r = assetRects[key];
    if (!el) continue;
    el.style.left = r.x + 'px';
    el.style.top = r.y + 'px';
    el.style.width = r.w + 'px';
    el.style.height = r.h + 'px';
  }

  paperCanvas.width = Math.max(1, Math.round(W * RS));
  paperCanvas.height = Math.max(1, Math.round(H * RS));
  ctx.setTransform(RS, 0, 0, RS, 0, 0);

  buildCloths();
  buildMaskPoints();
}

let resizeTimer = 0;
function handleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    rootEl.style.setProperty('--vw', vw + 'px');
    rootEl.style.setProperty('--vh', vh + 'px');

    const inPlay = gameStarted || isCollapsing || stickers.length > 0 ||
      (clothLeft && !clothLeft.isFullyBurned && clothLeft.isBurning) ||
      (clothRight && !clothRight.isFullyBurned && clothRight.isBurning);

    if (inPlay) {
      // Keep the game state intact — just rescale the stage to cover the viewport.
      rootEl.style.setProperty('--scale', String(Math.max(vw / W, vh / H)));
    } else {
      applyLayout();
    }
  }, 120);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);

// ─────────────────────────────────────────────
//  Game state variables
// ─────────────────────────────────────────────
let gameStarted       = false;
let isCollapsing      = false;
let gameOverResetReady = false;
let hasPrinted        = false;
let collapseTimer     = 0;
let stickers          = [];
let activeDragSticker = null;
let lastSproutTime    = 0;

let containerAngle         = 0;
let containerY             = 0;
let containerVy            = 0;
let containerAngleVelocity = 0;

// ─────────────────────────────────────────────
//  Preloaded Sticker Images
// ─────────────────────────────────────────────
const stickerImages = {
  strip1: new Image(),
  red: new Image(),
  yellow: new Image(),
  blue: new Image(),
  strip2: new Image()
};
stickerImages.strip1.src = 'assets/paper strip 1.webp';
stickerImages.red.src    = 'assets/flower_red.webp';
stickerImages.yellow.src = 'assets/flower_yellow.webp';
stickerImages.blue.src   = 'assets/flower_blue.webp';
stickerImages.strip2.src = 'assets/paper strip 2.webp';

// 70% scale size based on Figma widths (multiplied by titleScale at draw time)
const stickerBaseWidths = {
  strip1: 277 * 0.7,
  red: 251 * 0.7,
  yellow: 230 * 0.7,
  blue: 302 * 0.7,
  strip2: 382 * 0.7
};

// ─────────────────────────────────────────────
//  Character Mask for Snapping
// ─────────────────────────────────────────────
let maskPoints = [];

function buildMaskPoints() {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mctx = maskCanvas.getContext('2d');

  mctx.fillStyle = '#000000';
  mctx.font = `${(700 * titleScale).toFixed(2)}px 'Dela Gothic One'`;
  mctx.textAlign = 'center';
  mctx.textBaseline = 'alphabetic';

  // Render '業' at the same absolute position as the SVG title
  // (SVG box: text-anchor=middle at x=350, y=650 in a 700×840 viewBox;
  //  on the 1512×982 design that is x=756, y=542).
  mctx.fillText('業', titleCx, titleBaselineY);

  maskPoints = [];
  const imgData = mctx.getImageData(0, 0, W, H);
  const data = imgData.data;
  const step = 4; // Check every 4th pixel for speed and precision

  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const idx = (y * W + x) * 4;
      if (data[idx + 3] > 100) { // Solid stroke pixel
        maskPoints.push({ x, y });
      }
    }
  }
}

// ─────────────────────────────────────────────
//  Noise helper (mulberry32)
// ─────────────────────────────────────────────
function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─────────────────────────────────────────────
//  Text texture content
// ─────────────────────────────────────────────
const TEXT_LEFT = `한국의 오래된 괴담처럼 전해지는 고려장 설화에서는 집안에서 부양하기 힘든 어른을 지게에 태워 산속으로 보내 버렸다고 한다. 지금으로서는 듣기만 해도 천인공노할 일이지만 만약 그 어른들이 처단당해 마땅할 업보를 쌓았다고 상상해 보면 이야기는 조금 달라질 수도 있다. 살아생전에 나쁜 업을 그득그득 쌓았더라도 어른은 어른이라고 정성스레 지게에 태워 고즈넉한 산속까지 모셨다고 생각해 보면 고려장 지게는 마지막 가시는 길에 효를 다하는 꽃상여 같다는 생각도 든다.`;

const TEXT_RIGHT = `이승을 떠난 사후세계에서부터는 진정한 업보의 되갚음이 시작될지도 모른다. 망자가 살아생전 타고 온 지게에 염라대왕이 지난 업보의 무게를 그득그득 쌓아놓고서는 업고 가라 명할 수도 있고, 황천길을 건너는 도중에는 갈 곳 없는 영혼들이 지게에 들러붙어 영영 놓아주지 않을 수도 있다. 이처럼 업업 에서는 한국의 장례와 사후세계에 관련된 시각적 요소들을 차용해 업을 쌓은 이가 업고 가는 무언가를 관객들과 상상해 보고자 한다. 이제 지방 종이는 클릭해서 태워버리고, 상여 장식들로 業을 쌓아보자.`;

// Korean word-break: keep-all rule (breaks at spaces first, fallback to character if single word is too long)
function drawParagraph(octx, text, x, y, maxWidth, lineHeight) {
  const paragraphs = text.split('\n');
  let curY = y;

  for (const paragraph of paragraphs) {
    const words = paragraph.split(' ');
    let line = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const testLine = line ? (line + ' ' + word) : word;
      const metrics = octx.measureText(testLine);

      if (metrics.width > maxWidth) {
        if (line) {
          octx.fillText(line, x, curY);
          curY += lineHeight;
          line = word;
        } else {
          // Word itself is wider than maxWidth; split character-by-character
          let charLine = '';
          for (let j = 0; j < word.length; j++) {
            const testCharLine = charLine + word[j];
            if (octx.measureText(testCharLine).width > maxWidth && charLine.length > 0) {
              octx.fillText(charLine, x, curY);
              curY += lineHeight;
              charLine = word[j];
            } else {
              charLine = testCharLine;
            }
          }
          line = charLine;
        }
      } else {
        line = testLine;
      }
    }
    if (line) {
      octx.fillText(line, x, curY);
      curY += lineHeight;
    }
  }
  return curY;
}

function measureTextHeight(text, colW, st) {
  const style = st || makeTextStyle(16);
  const oc = document.createElement('canvas');
  const octx = oc.getContext('2d');
  const px = style.padX, fontSize = style.font, lineH = style.lineH;
  octx.font = `400 ${fontSize}px 'Noto Sans KR', sans-serif`;
  const maxW = colW - px * 2;
  
  const paragraphs = text.split('\n');
  let totalLines = 0;

  for (const paragraph of paragraphs) {
    const words = paragraph.split(' ');
    let line = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const testLine = line ? (line + ' ' + word) : word;
      const metrics = octx.measureText(testLine);

      if (metrics.width > maxW) {
        if (line) {
          totalLines++;
          line = word;
        } else {
          let charLine = '';
          for (let j = 0; j < word.length; j++) {
            const testCharLine = charLine + word[j];
            if (octx.measureText(testCharLine).width > maxW && charLine.length > 0) {
              totalLines++;
              charLine = word[j];
            } else {
              charLine = testCharLine;
            }
          }
          line = charLine;
        }
      } else {
        line = testLine;
      }
    }
    if (line) totalLines++;
  }
  return totalLines * lineH;
}

function buildTextTexture(text, colW, colH, st) {
  const style = st || makeTextStyle(16);
  const oc   = document.createElement('canvas');
  oc.width   = Math.max(1, Math.round(colW * RS));
  oc.height  = Math.max(1, Math.round(colH * RS));
  const octx = oc.getContext('2d');
  octx.scale(RS, RS);

  const cut = style.cut; // Size of the top corner chamfer

  // Path for traditional Jibang paper shape (chamfered top corners)
  octx.beginPath();
  octx.moveTo(0, cut);
  octx.lineTo(cut, 0);
  octx.lineTo(colW - cut, 0);
  octx.lineTo(colW, cut);
  octx.lineTo(colW, colH);
  octx.lineTo(0, colH);
  octx.closePath();

  // Rice paper fill — white at 0.7 opacity
  octx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  octx.fill();

  // Clip the canvas to the Jibang paper shape so fibers/text do not bleed out
  octx.save();
  octx.beginPath();
  octx.moveTo(0, cut);
  octx.lineTo(cut, 0);
  octx.lineTo(colW - cut, 0);
  octx.lineTo(colW, cut);
  octx.lineTo(colW, colH);
  octx.lineTo(0, colH);
  octx.closePath();
  octx.clip();

  // Subtle fibre texture
  const rng = mulberry32(0xdeadbeef);
  for (let i = 0; i < 200; i++) {
    const x = rng() * colW;
    const y = rng() * colH;
    const l = rng() * 28 + 8;
    const a = (rng() * 0.5 - 0.25) * Math.PI / 5;
    octx.beginPath();
    octx.moveTo(x, y);
    octx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    octx.strokeStyle = `rgba(0,0,0,${rng() * 0.04 + 0.01})`;
    octx.lineWidth   = rng() * 0.5 + 0.2;
    octx.stroke();
  }

  // Text: Noto Sans KR, top-padding clears the cut corners
  const px = style.padX, py = style.padTop, fontSize = style.font, lineH = style.lineH;
  octx.font         = `400 ${fontSize}px 'Noto Sans KR', sans-serif`;
  octx.textBaseline = 'top';
  const maxW = colW - px * 2;
  octx.fillStyle = '#000000';
  drawParagraph(octx, text, px, py, maxW, lineH);

  // Creases & Fold wrinkles to add realistic paper texture and thickness
  const rngFold = mulberry32(0x1234567);
  for (let i = 0; i < 7; i++) {
    const x1 = rngFold() * colW;
    const y1 = 0;
    const x2 = x1 + (rngFold() * 120 - 60);
    const y2 = colH;
    
    // Shadow line
    octx.beginPath();
    octx.moveTo(x1, y1);
    octx.lineTo(x2, y2);
    octx.strokeStyle = `rgba(0,0,0,${rngFold() * 0.03 + 0.01})`;
    octx.lineWidth = rngFold() * 3 + 1;
    octx.stroke();
    
    // Highlight line
    octx.beginPath();
    octx.moveTo(x1 + 1.5, y1);
    octx.lineTo(x2 + 1.5, y2);
    octx.strokeStyle = `rgba(255,255,255,${rngFold() * 0.12 + 0.04})`;
    octx.lineWidth = rngFold() * 2 + 1;
    octx.stroke();
  }

  // Outer paper edge boundary stroke for thickness/presence
  octx.beginPath();
  octx.moveTo(0, cut);
  octx.lineTo(cut, 0);
  octx.lineTo(colW - cut, 0);
  octx.lineTo(colW, cut);
  octx.lineTo(colW, colH);
  octx.lineTo(0, colH);
  octx.closePath();
  octx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  octx.lineWidth = 2.5;
  octx.stroke();

  octx.restore();

  return oc;
}

let offLeft  = null;
let offRight = null;

// ─────────────────────────────────────────────
//  Cloth simulation (Verlet integration)
// ─────────────────────────────────────────────
const COLS_PER_CLOTH  = 16;
const ROWS_PER_CLOTH  = 24;
const CONSTRAINT_ITER = 10;

class Particle {
  constructor(x, y, pinned) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.pinned = pinned;
  }
  update(grav, damp, dt) {
    if (this.pinned) return;
    const vx = (this.x - this.px) * damp;
    const vy = (this.y - this.py) * damp;
    this.px = this.x; this.py = this.y;
    this.x += vx + grav.x * dt * dt;
    this.y += vy + grav.y * dt * dt;
  }
}

class Constraint {
  constructor(p1, p2) {
    this.p1 = p1; this.p2 = p2;
    const dx = p1.x - p2.x, dy = p1.y - p2.y;
    this.rest = Math.sqrt(dx * dx + dy * dy);
  }
  resolve() {
    const dx = this.p1.x - this.p2.x;
    const dy = this.p1.y - this.p2.y;
    const d  = Math.sqrt(dx * dx + dy * dy) || 0.001;
    const diff = (this.rest - d) / d * 0.5;
    const fx = dx * diff, fy = dy * diff;
    if (!this.p1.pinned) { this.p1.x += fx; this.p1.y += fy; }
    if (!this.p2.pinned) { this.p2.x -= fx; this.p2.y -= fy; }
  }
}

function drawJaggedCircle(ctx, cx, cy, baseR, noiseSeed) {
  ctx.beginPath();
  const numPoints = 100;
  for (let i = 0; i <= numPoints; i++) {
    const theta = (i / numPoints) * Math.PI * 2;
    const n = Math.sin(theta * 6 + noiseSeed) * 12 +
              Math.sin(theta * 13 - noiseSeed * 1.7) * 6 +
              Math.cos(theta * 25 + noiseSeed * 0.9) * 3;
    const r = Math.max(0, baseR + n);
    const x = cx + Math.cos(theta) * r;
    const y = cy + Math.sin(theta) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

class Cloth {
  constructor(x, y, width, height, cols, rows) {
    this.ox = x; this.oy = y;
    this.width = width; this.height = height;
    this.cols = cols; this.rows = rows;
    const cw = width / (cols - 1);
    const ch = height / (rows - 1);

    this.particles   = [];
    this.constraints = [];

    // click-to-burn states
    this.isBurning = false;
    this.burnProgress = 0;
    this.burnStartPoint = null;
    this.isFullyBurned = false;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pinned = (r === 0);
        const p = new Particle(x + c * cw, y + r * ch, pinned);
        if (!pinned) p.x += (Math.random() - 0.5) * 0.2;
        this.particles.push(p);
      }
    }

    // Structural
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1) this.constraints.push(new Constraint(this.particles[i], this.particles[i + 1]));
        if (r < rows - 1) this.constraints.push(new Constraint(this.particles[i], this.particles[i + cols]));
      }
    }
    // Shear
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const i = r * cols + c;
        this.constraints.push(new Constraint(this.particles[i],     this.particles[i + cols + 1]));
        this.constraints.push(new Constraint(this.particles[i + 1], this.particles[i + cols]));
      }
    }
    // Bend
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols - 2; c++) {
        const i = r * cols + c;
        this.constraints.push(new Constraint(this.particles[i], this.particles[i + 2]));
      }
    }
    for (let r = 0; r < rows - 2; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        this.constraints.push(new Constraint(this.particles[i], this.particles[i + cols * 2]));
      }
    }
  }

  update(grav, damp, dt) {
    for (const p of this.particles) p.update(grav, damp, dt);
    for (let i = 0; i < CONSTRAINT_ITER; i++) {
      for (const c of this.constraints) c.resolve();
    }
  }

  applyWind(wx, wy, strength) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.pinned) continue;
      const row = Math.floor(i / this.cols);
      const rf  = (row / this.rows) ** 2;
      const tx  = (Math.random() - 0.5) * strength * 0.1;
      const ty  = (Math.random() - 0.5) * strength * 0.05;
      p.x += (wx * strength + tx) * rf;
      p.y += (wy * strength + ty) * rf;
    }
  }

  draw(ctx, texture, offCanvas, offCtx) {
    if (!texture || this.isFullyBurned) return;

    // Clear offscreen canvas
    offCtx.clearRect(0, 0, W, H);

    const cols = this.cols, rows = this.rows;
    const tw = texture.width, th = texture.height;
    const pw = tw / (cols - 1), ph = th / (rows - 1);

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const p00 = this.particles[r * cols + c];
        const p10 = this.particles[r * cols + c + 1];
        const p01 = this.particles[(r + 1) * cols + c];
        const p11 = this.particles[(r + 1) * cols + c + 1];
        drawTexturedQuad(offCtx, texture,
          p00.x, p00.y, p10.x, p10.y, p01.x, p01.y, p11.x, p11.y,
          c * pw, r * ph, pw, ph, tw, th
        );
      }
    }

    if (this.isBurning && this.burnStartPoint) {
      const cx = this.burnStartPoint.x;
      const cy = this.burnStartPoint.y;
      const maxRadius = Math.max(1200, Math.hypot(W, H)); // Large enough to cover the whole canvas
      const R = this.burnProgress * maxRadius;
      const noiseSeed = this.burnProgress * 15;

      offCtx.save();

      // 1. Charred edge
      offCtx.globalCompositeOperation = 'source-atop';
      offCtx.fillStyle = 'rgba(25, 12, 5, 0.9)';
      drawJaggedCircle(offCtx, cx, cy, R + 26, noiseSeed);
      offCtx.fill();

      // 2. Fire glow
      offCtx.fillStyle = 'rgba(235, 75, 10, 0.95)';
      drawJaggedCircle(offCtx, cx, cy, R + 9, noiseSeed);
      offCtx.fill();

      // 3. Hot core
      offCtx.fillStyle = 'rgba(255, 230, 140, 1.0)';
      drawJaggedCircle(offCtx, cx, cy, R + 2, noiseSeed);
      offCtx.fill();

      // 4. Erase
      offCtx.globalCompositeOperation = 'destination-out';
      offCtx.fillStyle = 'rgba(0,0,0,1)';
      drawJaggedCircle(offCtx, cx, cy, R, noiseSeed);
      offCtx.fill();

      offCtx.restore();
    }

    // Render columns with a 3D drop shadow onto background
    // (canvas shadows ignore the CTM, so scale them with the backing store)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 18 * RS;
    ctx.shadowOffsetX = 3 * RS;
    ctx.shadowOffsetY = 8 * RS;
    ctx.drawImage(offCanvas, 0, 0, W, H);
    ctx.restore();
  }
}

function drawTexturedQuad(ctx, img, x0,y0,x1,y1,x2,y2,x3,y3, su,sv,sw,sh,iw,ih) {
  drawTexturedTriangle(ctx, img, x0,y0,su,sv,       x1,y1,su+sw,sv,     x2,y2,su,sv+sh,     iw,ih);
  drawTexturedTriangle(ctx, img, x1,y1,su+sw,sv,    x3,y3,su+sw,sv+sh,  x2,y2,su,sv+sh,     iw,ih);
}

function drawTexturedTriangle(ctx, img, x0,y0,u0,v0, x1,y1,u1,v1, x2,y2,u2,v2, imgW,imgH) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.lineTo(x2,y2);
  ctx.closePath();
  ctx.clip();

  const denom = (u0*(v1-v2) + u1*(v2-v0) + u2*(v0-v1));
  if (Math.abs(denom) < 1e-6) { ctx.restore(); return; }

  const a = (x0*(v1-v2) + x1*(v2-v0) + x2*(v0-v1)) / denom;
  const b = (x0*(u2-u1) + x1*(u0-u2) + x2*(u1-u0)) / denom;
  const c = (x0*(u1*v2-u2*v1) + x1*(u2*v0-u0*v2) + x2*(u0*v1-u1*v0)) / denom;
  const d = (y0*(v1-v2) + y1*(v2-v0) + y2*(v0-v1)) / denom;
  const e = (y0*(u2-u1) + y1*(u0-u2) + y2*(u1-u0)) / denom;
  const f = (y0*(u1*v2-u2*v1) + y1*(u2*v0-u0*v2) + y2*(u0*v1-u1*v0)) / denom;

  ctx.transform(a,d,b,e,c,f);
  ctx.globalAlpha = 0.95;
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

// ─────────────────────────────────────────────
//  Global cloth instances
// ─────────────────────────────────────────────
let clothLeft  = null;
let clothRight = null;

let offLeftCanvas  = null;
let offLeftCtx     = null;
let offRightCanvas = null;
let offRightCtx    = null;

// Column geometry (COL_W, COL_H, LEFT_X, RIGHT_X, LEFT_Y, RIGHT_Y) is computed
// in computeLayout() so the two columns always sit centered in the stage.

function buildCloths() {
  clothLeft  = new Cloth(LEFT_X,  LEFT_Y,  COL_W, COL_H, COLS_PER_CLOTH, ROWS_PER_CLOTH);
  clothRight = new Cloth(RIGHT_X, RIGHT_Y, COL_W, COL_H, COLS_PER_CLOTH, ROWS_PER_CLOTH);

  offLeft  = buildTextTexture(TEXT_LEFT,  COL_W, COL_H, textStyle);
  offRight = buildTextTexture(TEXT_RIGHT, COL_W, COL_H, textStyle);

  offLeftCanvas = document.createElement('canvas');
  offLeftCanvas.width = Math.max(1, Math.round(W * RS));
  offLeftCanvas.height = Math.max(1, Math.round(H * RS));
  offLeftCtx = offLeftCanvas.getContext('2d');
  offLeftCtx.setTransform(RS, 0, 0, RS, 0, 0);

  offRightCanvas = document.createElement('canvas');
  offRightCanvas.width = Math.max(1, Math.round(W * RS));
  offRightCanvas.height = Math.max(1, Math.round(H * RS));
  offRightCtx = offRightCanvas.getContext('2d');
  offRightCtx.setTransform(RS, 0, 0, RS, 0, 0);
}

// ─────────────────────────────────────────────
//  Physics
// ─────────────────────────────────────────────
const gravity = { x: 0, y: 220 };
const damping = 0.95; // Stiffer cloth to reduce excessive fluttering
let idleTime  = 0;

// ─────────────────────────────────────────────
//  Mouse / touch mapping & Asset palette bounds
// ─────────────────────────────────────────────
let mouse = { x: W / 2, y: H / 2, down: false };

function updateMousePos(cx, cy) {
  const rect = paperCanvas.getBoundingClientRect();
  if (rect.width > 0) {
    mouse.x = ((cx - rect.left) / rect.width)  * W;
    mouse.y = ((cy - rect.top)  / rect.height) * H;
  }
}

// Detect which decorative asset is dragged from Layer 2 (Infinite source piles)
// Uses the current (responsive) palette rectangles computed in computeLayout().
function getAssetTypeAt(mx, my) {
  for (const key of ASSET_ORDER) {
    const r = assetRects[key];
    if (!r) continue;
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return key;
  }
  return null;
}

function paletteTopY() {
  let top = H;
  for (const key of ASSET_ORDER) {
    if (assetRects[key]) top = Math.min(top, assetRects[key].y);
  }
  return top;
}

// Title-relative anchor points (identical to the original 1512×982 values at titleScale = 1):
//   focus  (756, 420) and pivot (756, 312)
function titleFocusY() { return titleTop + 528 * titleScale; }
function titlePivotY() { return titleTop + 420 * titleScale; }

function handleColumnClick(mx, my) {
  if (gameStarted) return;

  let clicked = false;
  // Left column bounds check
  if (mx >= LEFT_X && mx <= LEFT_X + COL_W && my >= LEFT_Y && my <= LEFT_Y + COL_H) {
    if (!clothLeft.isBurning && !clothLeft.isFullyBurned) {
      clothLeft.isBurning = true;
      clothLeft.burnStartPoint = { x: mx, y: my };
      clothLeft.burnProgress = 0;
      clicked = true;
    }
  }

  // Right column bounds check
  if (mx >= RIGHT_X && mx <= RIGHT_X + COL_W && my >= RIGHT_Y && my <= RIGHT_Y + COL_H) {
    if (!clothRight.isBurning && !clothRight.isFullyBurned) {
      clothRight.isBurning = true;
      clothRight.burnStartPoint = { x: mx, y: my };
      clothRight.burnProgress = 0;
      clicked = true;
    }
  }

  // Instant Game Start when both are burning
  if (clothLeft.isBurning && clothRight.isBurning && !gameStarted) {
    gameStarted = true;
    // Delay engraving fade slightly (600ms) to prevent visual clutter at start
    setTimeout(() => {
      const bgTitleSvg = document.getElementById('bgTitleSvg');
      if (bgTitleSvg) {
        bgTitleSvg.classList.remove('solid');
        bgTitleSvg.classList.add('engraved');
      }
    }, 600);
  }
}

// ─────────────────────────────────────────────
//  Sticker Drag and Drop & watering can sprout
// ─────────────────────────────────────────────
function startDragging(type, clientX, clientY) {
  if (!gameStarted || isCollapsing) return;
  updateMousePos(clientX, clientY);
  activeDragSticker = {
    type: type,
    x: mouse.x,
    y: mouse.y
  };
  lastSproutTime = performance.now();
}

function sproutSticker(type, mx, my) {
  if (isCollapsing) return;
  if (my > paletteTopY() - 12) return; // Ignore sprouts in the bottom tray region to avoid premature collapse

  // Find nearest stroke point
  let minDist = Infinity;
  let nearestPoint = null;

  for (let i = 0; i < maskPoints.length; i++) {
    const pt = maskPoints[i];
    const dx = mx - pt.x;
    const dy = my - pt.y;
    const dist = dx * dx + dy * dy;
    if (dist < minDist) {
      minDist = dist;
      nearestPoint = pt;
    }
  }

  minDist = Math.sqrt(minDist);

  // Snapping tolerance (120px on the 1512-wide design)
  if (minDist <= 120 * titleScale && nearestPoint) {
    const distToCenter = Math.hypot(nearestPoint.x - titleCx, nearestPoint.y - titleFocusY());
    let targetScale = 0.7 - (distToCenter / (800 * titleScale)) * 0.25;
    targetScale = Math.max(0.4, Math.min(0.7, targetScale));

    stickers.push({
      type: type,
      x: mx, 
      y: my,
      targetX: nearestPoint.x,
      targetY: nearestPoint.y,
      scale: targetScale,
      rotation: (Math.random() - 0.5) * 0.4,
      vx: 0, vy: 0, vr: 0
    });

    updateBalance();
  } else {
    // Sprouted out of bounds -> collapse trigger
    stickers.push({
      type: type,
      x: mx,
      y: my,
      targetX: mx,
      targetY: my,
      scale: 0.6,
      rotation: (Math.random() - 0.5) * 0.4,
      vx: 0, vy: 0, vr: 0
    });
    triggerCollapse();
  }
}

function updateBalance() {
  if (stickers.length === 0) return;

  let sumX = 0;
  for (const s of stickers) {
    sumX += s.targetX;
  }
  const avgX = sumX / stickers.length;
  const diffX = avgX - titleCx;
  const maxDev = 120 * titleScale; // Safe threshold

  if (!isCollapsing) {
    containerAngle = (diffX / maxDev) * 15; // Max tilt 15 degrees before collapse
  }

  // Balance collapse trigger
  if (Math.abs(diffX) > maxDev) {
    triggerCollapse(diffX);
  }
}

function triggerCollapse(diffX) {
  if (isCollapsing) return;
  isCollapsing = true;
  activeDragSticker = null;

  containerVy = -100; // Small jump
  containerAngleVelocity = diffX > 0 ? 120 : -120; // Spin velocity

  const originX = titleCx;
  const originY = titlePivotY();
  const angleRad = containerAngle * Math.PI / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  for (const s of stickers) {
    // Convert to world coordinates so they don't teleport when container detaches
    const dx = s.x - originX;
    const dy = s.y - originY;
    s.x = originX + dx * cosA - dy * sinA;
    s.y = originY + containerY + dx * sinA + dy * cosA;
    s.rotation += angleRad;

    s.vx = (Math.random() - 0.5) * 400 + (diffX > 0 ? 200 : -200);
    s.vy = -150 - Math.random() * 200; // Initial bounce
    s.vr = (Math.random() - 0.5) * 6;  // Spin speed
  }

  collapseTimer = 0;
}

// ─────────────────────────────────────────────
//  Mouse/Touch Canvas interactions
// ─────────────────────────────────────────────
paperCanvas.addEventListener('mousemove', e => {
  updateMousePos(e.clientX, e.clientY);
  updateCursorAffordance();
});

paperCanvas.addEventListener('mousedown', e => {
  mouse.down = true;
  updateMousePos(e.clientX, e.clientY);
  
  if (!gameStarted) {
    handleColumnClick(mouse.x, mouse.y);
  } else if (gameOverResetReady) {
    resetGame();
  } else if (!isCollapsing) {
    const type = getAssetTypeAt(mouse.x, mouse.y);
    if (type) {
      startDragging(type, e.clientX, e.clientY);
    }
  }
  updateCursorAffordance();
});

paperCanvas.addEventListener('mouseup', () => {
  mouse.down = false;
  activeDragSticker = null;
  updateCursorAffordance();
});

paperCanvas.addEventListener('touchmove', e => {
  updateMousePos(e.touches[0].clientX, e.touches[0].clientY);
  if (activeDragSticker) {
    activeDragSticker.x = mouse.x;
    activeDragSticker.y = mouse.y;
  }
  updateCursorAffordance();
  e.preventDefault();
}, { passive: false });

paperCanvas.addEventListener('touchstart', e => {
  mouse.down = true;
  updateMousePos(e.touches[0].clientX, e.touches[0].clientY);
  
  if (!gameStarted) {
    handleColumnClick(mouse.x, mouse.y);
  } else if (gameOverResetReady) {
    resetGame();
  } else if (!isCollapsing) {
    const type = getAssetTypeAt(mouse.x, mouse.y);
    if (type) {
      startDragging(type, e.touches[0].clientX, e.touches[0].clientY);
    }
  }
  updateCursorAffordance();
  e.preventDefault();
}, { passive: false });

paperCanvas.addEventListener('touchend', () => {
  mouse.down = false;
  activeDragSticker = null;
  updateCursorAffordance();
});

// Window-level events to handle dragging smoothly beyond canvas bounds
window.addEventListener('mousemove', (e) => {
  if (activeDragSticker) {
    updateMousePos(e.clientX, e.clientY);
    activeDragSticker.x = mouse.x;
    activeDragSticker.y = mouse.y;
  }
});
window.addEventListener('mouseup', () => {
  activeDragSticker = null;
});

// Update canvas cursor based on drag state and hovering targets
function updateCursorAffordance() {
  if (!gameStarted) {
    paperCanvas.style.cursor = 'default';
    return;
  }
  if (gameOverResetReady) {
    paperCanvas.style.cursor = 'pointer';
    return;
  }
  if (isCollapsing) {
    paperCanvas.style.cursor = 'default';
    return;
  }
  
  if (activeDragSticker) {
    paperCanvas.style.cursor = 'grabbing';
  } else {
    const type = getAssetTypeAt(mouse.x, mouse.y);
    if (type) {
      paperCanvas.style.cursor = 'grab';
    } else {
      paperCanvas.style.cursor = 'default';
    }
  }
}

// ─────────────────────────────────────────────
//  Render loop
// ─────────────────────────────────────────────
let lastTime = 0;

function animate(ts) {
  requestAnimationFrame(animate);

  const dt = Math.min((ts - lastTime) / 1000, 0.033);
  lastTime = ts;
  if (dt <= 0 || !clothLeft) return;

  // Gentle Idle Sway (random wind simulation)
  idleTime += dt;
  const swL = Math.sin(idleTime * 0.15 * Math.PI * 2) * 0.08;
  const swR = Math.sin(idleTime * 0.15 * Math.PI * 2 + Math.PI * 0.3) * 0.08;

  if (!clothLeft.isFullyBurned) {
    clothLeft.applyWind(swL, 0, 0.4);
    clothLeft.update(gravity, damping, dt);
  }
  if (!clothRight.isFullyBurned) {
    clothRight.applyWind(swR, 0, 0.4);
    clothRight.update(gravity, damping, dt);
  }

  // Update burn transitions
  if (clothLeft.isBurning && !clothLeft.isFullyBurned) {
    clothLeft.burnProgress += dt * 0.65;
    if (clothLeft.burnProgress >= 1.0) {
      clothLeft.isFullyBurned = true;
    }
  }
  if (clothRight.isBurning && !clothRight.isFullyBurned) {
    clothRight.burnProgress += dt * 0.65;
    if (clothRight.burnProgress >= 1.0) {
      clothRight.isFullyBurned = true;
    }
  }

  // Check Game Start state (both columns burned)
  if (clothLeft.isFullyBurned && clothRight.isFullyBurned && !gameStarted) {
    gameStarted = true;
    // Delay engraving fade slightly (600ms) to prevent visual clutter at start
    setTimeout(() => {
      const bgTitleSvg = document.getElementById('bgTitleSvg');
      if (bgTitleSvg) {
        bgTitleSvg.classList.remove('solid');
        bgTitleSvg.classList.add('engraved');
      }
    }, 600);
  }

  // Watering can (물조리개) sprout logic while holding mouse
  if (activeDragSticker && mouse.down && gameStarted && !isCollapsing) {
    const now = performance.now();
    if (now - lastSproutTime > 150) { // sprout every 150ms
      sproutSticker(activeDragSticker.type, activeDragSticker.x, activeDragSticker.y);
      lastSproutTime = now;
    }
  }

  // Physics update for collapse animation
  if (isCollapsing) {
    collapseTimer += dt;
    
    // Container Physics
    containerVy += 650 * dt; // gravity
    containerY += containerVy * dt;
    containerAngle += containerAngleVelocity * dt;

    const floorContainer = 350; // Floor level for the container
    if (containerY > floorContainer) {
      containerY = floorContainer;
      containerVy = -containerVy * 0.25; // damp
      containerAngleVelocity *= 0.6;
    }

    for (const s of stickers) {
      s.vy += 650 * dt; // gravity
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rotation += s.vr * dt;

      // Bounce off bottom floor boundary
      const floor = H * 0.916; // 900 on the 982-high design
      if (s.y > floor) {
        s.y = floor;
        s.vy = -s.vy * 0.35; // damp
        s.vx *= 0.6;         // friction
        s.vr *= 0.6;
      }
      // Bounce off side walls
      if (s.x < 50) { s.x = 50; s.vx = -s.vx * 0.5; }
      if (s.x > W - 50) { s.x = W - 50; s.vx = -s.vx * 0.5; }
    }

    // Trigger Print mid-collapse (0.8 seconds) to capture dynamic splash action
    if (collapseTimer > 0.8 && !hasPrinted) {
      hasPrinted = true;
      const qrContainer = document.getElementById('qrContainer');
      if (qrContainer && typeof QRCode !== 'undefined' && !qrContainer.hasChildNodes()) {
        new QRCode(qrContainer, {
          text: "https://hannah-yoo.github.io/up/",
          width: 250,
          height: 250,
          colorDark: "#000000",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.L
        });
      }
      window.print();
    }

    // Set Game Over / reset ready state after collapse fully settles (2.2 seconds)
    if (collapseTimer > 2.2 && !gameOverResetReady) {
      gameOverResetReady = true;
    }
  }

  // Apply tilt transform to the SVG container
  const bgTitleSvg = document.getElementById('bgTitleSvg');
  if (bgTitleSvg) {
    bgTitleSvg.style.transform = `translateY(${containerY}px) rotate(${containerAngle}deg)`;
    bgTitleSvg.style.transformOrigin = `center center`;
  }

  // Clear Canvas
  ctx.clearRect(0, 0, W, H);

  // Draw active columns if not fully burned
  if (!clothLeft.isFullyBurned) {
    clothLeft.draw(ctx, offLeft, offLeftCanvas, offLeftCtx);
  }
  if (!clothRight.isFullyBurned) {
    clothRight.draw(ctx, offRight, offRightCanvas, offRightCtx);
  }

  // Draw stickers in stacking mode
  if (gameStarted) {
    for (const s of stickers) {
      // Smooth slide animation on drop
      if (!isCollapsing) {
        s.x += (s.targetX - s.x) * 0.15;
        s.y += (s.targetY - s.y) * 0.15;
      }

      ctx.save();
      // Apply container tilt if not collapsed
      if (!isCollapsing) {
        const originX = titleCx;
        const originY = titlePivotY();
        ctx.translate(originX, originY + containerY);
        ctx.rotate(containerAngle * Math.PI / 180);
        ctx.translate(-originX, -originY);
      }

      ctx.translate(s.x, s.y);
      ctx.rotate(s.rotation);
      const img = stickerImages[s.type];
      if (img && img.complete) {
        const baseW = stickerBaseWidths[s.type] * titleScale;
        const aspect = img.height / img.width;
        const w = baseW * s.scale;
        const h = baseW * aspect * s.scale;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }

    // Draw active dragging sticker
    if (activeDragSticker) {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.translate(activeDragSticker.x, activeDragSticker.y);
      const img = stickerImages[activeDragSticker.type];
      if (img && img.complete) {
        const baseW = stickerBaseWidths[activeDragSticker.type] * titleScale;
        const aspect = img.height / img.width;
        const w = baseW * 0.6;
        const h = baseW * aspect * 0.6;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
  }
}

// ─────────────────────────────────────────────
//  Game Controls & Setup
// ─────────────────────────────────────────────
function resetGame() {
  stickers = [];
  activeDragSticker = null;
  isCollapsing = false;
  gameOverResetReady = false;
  hasPrinted = false;
  gameStarted = false;
  containerAngle = 0;
  containerY = 0;
  containerVy = 0;
  containerAngleVelocity = 0;

  const qrContainer = document.getElementById('qrContainer');
  if (qrContainer) qrContainer.innerHTML = '';

  const bgTitleSvg = document.getElementById('bgTitleSvg');
  if (bgTitleSvg) {
    bgTitleSvg.classList.remove('engraved');
    bgTitleSvg.classList.add('solid');
    bgTitleSvg.style.transform = `translateY(0px) rotate(0deg)`;
  }

  applyLayout();
}

// ─────────────────────────────────────────────
//  Boot
// ─────────────────────────────────────────────
function boot() {
  applyLayout();
  requestAnimationFrame(animate);
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(boot);
} else {
  boot();
}
