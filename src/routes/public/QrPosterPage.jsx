import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { ArrowLeft, Check, Copy, Download, ExternalLink, FileCode2 } from 'lucide-react';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { PageMeta } from '@/components/ui/PageMeta';
import { BRAND } from '@/utils/constants';

const TARGET_URL = 'https://healthy-bites-5zkq.onrender.com';
const DISPLAY_URL = 'healthy-bites-5zkq.onrender.com';

function isInFinderPattern(row, col, size) {
  return (
    (row < 7 && col < 7) ||
    (row < 7 && col >= size - 7) ||
    (row >= size - 7 && col < 7)
  );
}

function isInCenterBadge(row, col, size) {
  const center = (size - 1) / 2;
  return Math.abs(row - center) <= 3.1 && Math.abs(col - center) <= 3.1;
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws a TRUE 3D puffy claymorphic pill/card on HTML Canvas:
 *   1. Ambient soft colored drop shadow + contact shadow
 *   2. Vertical molded body gradient
 *   3. Clipped upper glossy pillow highlight (inner top specular)
 *   4. Clipped lower shaded rim bevel (inner bottom shadow)
 */
function drawClayShape(
  ctx,
  { x, y, w, h, r, topColor, bottomColor, shadowColor, innerLight = 0.52, innerDark = 0.16, strokeColor }
) {
  // 1. Broad ambient clay shadow
  ctx.save();
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = Math.min(46, Math.max(18, h * 0.42));
  ctx.shadowOffsetX = Math.max(4, h * 0.04);
  ctx.shadowOffsetY = Math.max(8, h * 0.14);
  ctx.fillStyle = bottomColor;
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();

  // 2. Crisp contact shadow for tactile lift
  ctx.save();
  ctx.shadowColor = 'rgba(6, 44, 30, 0.12)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = bottomColor;
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();

  // 3. Main vertical clay gradient fill
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, r);
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
  bodyGrad.addColorStop(0, topColor);
  bodyGrad.addColorStop(1, bottomColor);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip inner highlights & shadows cleanly inside the puffy silhouette
  ctx.clip();

  // 4. Inner top pillow specular highlight
  const topHighlight = ctx.createLinearGradient(x, y, x, y + h * 0.55);
  topHighlight.addColorStop(0, `rgba(255, 255, 255, ${innerLight})`);
  topHighlight.addColorStop(0.55, `rgba(255, 255, 255, ${innerLight * 0.25})`);
  topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topHighlight;
  drawRoundRect(ctx, x + 2, y + 2, w - 4, h * 0.52, Math.max(4, r - 2));
  ctx.fill();

  // 5. Crisp curved top specular sheen stroke
  ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.85, innerLight + 0.15)})`;
  ctx.lineWidth = Math.max(2, Math.min(5, h * 0.055));
  drawRoundRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(4, r - 2));
  ctx.stroke();

  // 6. Inner bottom clay bevel shadow
  const bottomShade = ctx.createLinearGradient(x, y + h * 0.62, x, y + h);
  bottomShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomShade.addColorStop(1, `rgba(0, 0, 0, ${innerDark})`);
  ctx.fillStyle = bottomShade;
  drawRoundRect(ctx, x, y + h * 0.58, w, h * 0.44, r);
  ctx.fill();

  ctx.restore();

  if (strokeColor) {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    drawRoundRect(ctx, x, y, w, h, r);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws a recessed inset clay well (used for the QR bezel tray).
 */
function drawInsetWell(ctx, { x, y, w, h, r, bg = '#EAF5EE' }) {
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();

  // Inner top-left dark bevel shadow
  ctx.shadowColor = 'rgba(6, 44, 30, 0.14)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 8;
  ctx.strokeStyle = 'rgba(6, 44, 30, 0.12)';
  ctx.lineWidth = 10;
  drawRoundRect(ctx, x - 4, y - 4, w + 8, h + 8, r + 2);
  ctx.stroke();

  // Inner bottom-right bright highlight
  ctx.shadowColor = 'rgba(255, 255, 255, 0.95)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = -6;
  ctx.shadowOffsetY = -6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 8;
  drawRoundRect(ctx, x - 4, y - 4, w + 8, h + 8, r + 2);
  ctx.stroke();
  ctx.restore();
}

function drawClaySphere(ctx, cx, cy, r, lightColor, darkColor, shadowColor) {
  ctx.save();
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = r * 0.9;
  ctx.shadowOffsetY = r * 0.35;
  const g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.35, r * 0.12, cx, cy, r);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.28, lightColor);
  g.addColorStop(1, darkColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStickerPill(ctx, { cx, cy, angleDeg, w, h, topColor, bottomColor, shadowColor, label, textColor, fontSize = 24 }) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);

  drawClayShape(ctx, {
    x: -w / 2,
    y: -h / 2,
    w,
    h,
    r: h / 2,
    topColor,
    bottomColor,
    shadowColor,
    innerLight: 0.62,
    innerDark: 0.18,
  });

  // Subtle glossy white pill sheen dot at top-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  drawRoundRect(ctx, -w / 2 + h * 0.36, -h / 2 + 8, w * 0.24, h * 0.18, h * 0.09);
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", Inter, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 2);
  ctx.restore();
}

function buildQrSvgString(qrData, pxSize = 640) {
  const size = qrData.modules.size;
  const quiet = 4;
  const total = size + quiet * 2;
  const eyeAccents = [
    { row: 0, col: 0, color: '#FF551A' },
    { row: 0, col: size - 7, color: '#00A859' },
    { row: size - 7, col: 0, color: '#FF4066' },
  ];

  const dots = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (!qrData.modules.get(r, c)) continue;
      if (isInFinderPattern(r, c, size) || isInCenterBadge(r, c, size)) continue;
      dots.push(
        `<rect x="${c + quiet + 0.07}" y="${r + quiet + 0.07}" width="0.86" height="0.86" rx="0.3" fill="#062C1E"/>`
      );
    }
  }

  const eyes = eyeAccents
    .map(({ row, col, color }) => {
      const x = col + quiet;
      const y = row + quiet;
      return [
        `<rect x="${x}" y="${y}" width="7" height="7" rx="1.9" fill="#062C1E"/>`,
        `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="1.3" fill="#FFFFFF"/>`,
        `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.95" fill="${color}"/>`,
      ].join('');
    })
    .join('');

  const mid = total / 2;
  const emblem = [
    `<circle cx="${mid}" cy="${mid}" r="4.2" fill="#FFFFFF"/>`,
    `<circle cx="${mid}" cy="${mid}" r="3.55" fill="#062C1E"/>`,
    `<text x="${mid}" y="${mid + 1.08}" text-anchor="middle" font-family="Bricolage Grotesque, Inter, sans-serif" font-weight="800" font-size="3.0" fill="#FFC700">HB</text>`,
    `<circle cx="${mid + 2.35}" cy="${mid - 1.95}" r="0.68" fill="#FF551A"/>`,
  ].join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pxSize}" height="${pxSize}" role="img" aria-label="Healthy Bites QR code">
  <rect width="${total}" height="${total}" rx="2.8" fill="#FFFFFF"/>
  ${dots.join('')}
  ${eyes}
  ${emblem}
</svg>`;
}

/**
 * Generates a print-ready 1200x1540 TRUE 3D Claymorphism QR poster PNG.
 */
function renderPosterCanvas(qrData) {
  const W = 1200;
  const H = 1540;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Soft Mint-White Canvas
  ctx.fillStyle = '#EEF8F2';
  ctx.fillRect(0, 0, W, H);

  // Lush diffused ambient blobs (Mint, Mango, Peach, Berry tint)
  const blobs = [
    { x: 140, y: 180, r: 460, c: 'rgba(168, 240, 200, 0.58)' },
    { x: 1080, y: 200, r: 420, c: 'rgba(255, 224, 102, 0.45)' },
    { x: 1040, y: 1320, r: 460, c: 'rgba(255, 196, 168, 0.46)' },
    { x: 180, y: 1340, r: 420, c: 'rgba(255, 190, 205, 0.28)' },
  ];
  blobs.forEach(({ x, y, r, c }) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'rgba(238, 248, 242, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Floating decorative 3D clay spheres around edges (playful food confetti depth!)
  drawClaySphere(ctx, 74, 340, 28, '#FF8DA6', '#FF3B66', 'rgba(255,59,102,0.32)');
  drawClaySphere(ctx, 1134, 430, 32, '#FFE066', '#F0B400', 'rgba(240,180,0,0.34)');
  drawClaySphere(ctx, 68, 1150, 24, '#5EE69D', '#009E56', 'rgba(0,158,86,0.3)');
  drawClaySphere(ctx, 1128, 1040, 22, '#FF8F66', '#EE4510', 'rgba(238,69,16,0.3)');

  // Tilted playful mint-emerald backing card peeking behind main poster
  ctx.save();
  ctx.translate(W / 2, H / 2 + 8);
  ctx.rotate((-2.6 * Math.PI) / 180);
  drawClayShape(ctx, {
    x: -485,
    y: -650,
    w: 970,
    h: 1300,
    r: 68,
    topColor: '#0E513A',
    bottomColor: '#062C1E',
    shadowColor: 'rgba(6, 44, 30, 0.24)',
    innerLight: 0.22,
    innerDark: 0.28,
  });
  ctx.restore();

  // Main Puffy White 3D Clay Poster Card
  const cx = 112;
  const cy = 108;
  const cw = W - 224;
  const ch = H - 216;
  drawClayShape(ctx, {
    x: cx,
    y: cy,
    w: cw,
    h: ch,
    r: 68,
    topColor: '#FFFFFF',
    bottomColor: '#F3FAF6',
    shadowColor: 'rgba(6, 44, 30, 0.16)',
    innerLight: 0.9,
    innerDark: 0.05,
    strokeColor: 'rgba(255, 255, 255, 0.95)',
  });

  // Floating Puffy 3D Clay Stickers
  drawStickerPill(ctx, {
    cx: 248,
    cy: 112,
    angleDeg: -6,
    w: 226,
    h: 68,
    topColor: '#FF6B8A',
    bottomColor: '#EE2D55',
    shadowColor: 'rgba(238, 45, 85, 0.42)',
    label: 'SCAN ME',
    textColor: '#FFFFFF',
    fontSize: 25,
  });

  drawStickerPill(ctx, {
    cx: 944,
    cy: 118,
    angleDeg: 5,
    w: 256,
    h: 68,
    topColor: '#FFE04D',
    bottomColor: '#F2B600',
    shadowColor: 'rgba(242, 182, 0, 0.44)',
    label: 'FRESH DAILY',
    textColor: '#062C1E',
    fontSize: 23,
  });

  // Wordmark: HEALTHY BITES + glossy orange clay sphere dot
  ctx.fillStyle = '#062C1E';
  ctx.font = '800 40px "Bricolage Grotesque", Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const wm = 'HEALTHY BITES';
  const wmW = ctx.measureText(wm).width;
  ctx.fillText(wm, W / 2 - 14, 232);
  drawClaySphere(ctx, W / 2 + wmW / 2 + 4, 222, 10, '#FF8C61', '#EC420E', 'rgba(236,66,14,0.45)');

  // Bold Editorial Heading
  ctx.fillStyle = '#062C1E';
  ctx.font = '800 84px "Bricolage Grotesque", Inter, Arial, sans-serif';
  ctx.fillText('REAL FOOD.', W / 2, 338);

  ctx.fillStyle = '#FF551A';
  ctx.font = 'italic 400 94px "Instrument Serif", Georgia, serif';
  ctx.fillText('Zero Prep.', W / 2, 424);

  // Subcopy
  ctx.fillStyle = '#3F5C50';
  ctx.font = '500 25px Inter, Arial, sans-serif';
  ctx.fillText('Point your camera to explore 26-day plans', W / 2, 474);

  // Recessed Mint Clay QR Well + Elevated White Inner Plate
  const qBoxSize = 592;
  const qBoxX = (W - qBoxSize) / 2;
  const qBoxY = 514;
  drawInsetWell(ctx, { x: qBoxX, y: qBoxY, w: qBoxSize, h: qBoxSize, r: 54, bg: '#E7F4EC' });

  const trayPad = 24;
  const traySize = qBoxSize - trayPad * 2;
  const trayX = qBoxX + trayPad;
  const trayY = qBoxY + trayPad;
  drawClayShape(ctx, {
    x: trayX,
    y: trayY,
    w: traySize,
    h: traySize,
    r: 40,
    topColor: '#FFFFFF',
    bottomColor: '#FAFDFB',
    shadowColor: 'rgba(6, 44, 30, 0.14)',
    innerLight: 0.9,
    innerDark: 0.03,
  });

  // Draw crisp custom rounded QR code matrix
  const size = qrData.modules.size;
  const quiet = 4;
  const total = size + quiet * 2;
  const cell = traySize / total;

  ctx.fillStyle = '#062C1E';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (!qrData.modules.get(r, c)) continue;
      if (isInFinderPattern(r, c, size) || isInCenterBadge(r, c, size)) continue;
      const mx = trayX + (c + quiet + 0.07) * cell;
      const my = trayY + (r + quiet + 0.07) * cell;
      drawRoundRect(ctx, mx, my, cell * 0.86, cell * 0.86, cell * 0.3);
      ctx.fill();
    }
  }

  // Colored rounded finder eyes with glossy centers
  const eyeDefs = [
    { row: 0, col: 0, top: '#FF7547', bot: '#EE4410' },
    { row: 0, col: size - 7, top: '#2BD481', bot: '#009E56' },
    { row: size - 7, col: 0, top: '#FF6B8A', bot: '#EC2B53' },
  ];
  eyeDefs.forEach(({ row, col, top, bot }) => {
    const x = trayX + (col + quiet) * cell;
    const y = trayY + (row + quiet) * cell;
    ctx.fillStyle = '#062C1E';
    drawRoundRect(ctx, x, y, 7 * cell, 7 * cell, 1.9 * cell);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, x + cell, y + cell, 5 * cell, 5 * cell, 1.3 * cell);
    ctx.fill();
    const g = ctx.createLinearGradient(x, y + 2 * cell, x, y + 5 * cell);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    drawRoundRect(ctx, x + 2 * cell, y + 2 * cell, 3 * cell, 3 * cell, 0.95 * cell);
    ctx.fill();
  });

  // Glossy Center HB Clay Medallion
  const midX = trayX + traySize / 2;
  const midY = trayY + traySize / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(midX, midY, 4.25 * cell, 0, Math.PI * 2);
  ctx.fill();
  drawClaySphere(ctx, midX, midY, 3.6 * cell, '#0E523A', '#042117', 'rgba(6,44,30,0.28)');
  ctx.fillStyle = '#FFC700';
  ctx.font = `800 ${Math.round(3.0 * cell)}px "Bricolage Grotesque", Inter, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HB', midX, midY + cell * 0.14);
  drawClaySphere(ctx, midX + 2.35 * cell, midY - 1.9 * cell, 0.72 * cell, '#FF8A5C', '#EC420E', 'rgba(236,66,14,0.4)');

  // Floating mini puffy badge right corner of QR tray
  drawStickerPill(ctx, {
    cx: 882,
    cy: 1094,
    angleDeg: -4,
    w: 204,
    h: 54,
    topColor: '#FF7342',
    bottomColor: '#ED430E',
    shadowColor: 'rgba(237, 67, 14, 0.38)',
    label: '26-DAY PLANS',
    textColor: '#FFFFFF',
    fontSize: 19,
  });

  // 3 Mini Coordinated Clay Category Pills
  const chips = [
    { label: 'Chicken Bowls', top: '#2BD481', bot: '#009E56', sh: 'rgba(0,158,86,0.3)', fg: '#FFFFFF', w: 222 },
    { label: 'Fresh Juices', top: '#FF7547', bot: '#ED430E', sh: 'rgba(237,67,14,0.3)', fg: '#FFFFFF', w: 204 },
    { label: 'Fruit Boxes', top: '#FF6B8A', bot: '#EC2B53', sh: 'rgba(236,43,83,0.3)', fg: '#FFFFFF', w: 202 },
  ];
  const gap = 18;
  const totalChipsW = chips.reduce((acc, ch) => acc + ch.w, 0) + gap * 2;
  let chipX = (W - totalChipsW) / 2;
  chips.forEach((chip) => {
    drawStickerPill(ctx, {
      cx: chipX + chip.w / 2,
      cy: 1180,
      angleDeg: 0,
      w: chip.w,
      h: 52,
      topColor: chip.top,
      bottomColor: chip.bot,
      shadowColor: chip.sh,
      label: chip.label,
      textColor: chip.fg,
      fontSize: 20,
    });
    chipX += chip.w + gap;
  });

  // Glossy Deep Forest Clay URL Pill with tiny live green dot
  const pillW = 688;
  const pillH = 78;
  const pillX = (W - pillW) / 2;
  const pillY = 1244;
  drawClayShape(ctx, {
    x: pillX,
    y: pillY,
    w: pillW,
    h: pillH,
    r: 39,
    topColor: '#0E4E38',
    bottomColor: '#05251A',
    shadowColor: 'rgba(6, 44, 30, 0.36)',
    innerLight: 0.25,
    innerDark: 0.28,
  });
  drawClaySphere(ctx, pillX + 46, pillY + pillH / 2, 10, '#6BFFB0', '#00C46A', 'rgba(0,196,106,0.5)');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(DISPLAY_URL, W / 2 + 12, pillY + pillH / 2 + 1);

  // Subtle footer credit
  ctx.fillStyle = '#567367';
  ctx.font = '600 22px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Developed & published by ${BRAND.publisher}`, W / 2, 1372);

  return canvas;
}

export function QrPosterPage() {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const qrData = useMemo(
    () => QRCode.create(TARGET_URL, { errorCorrectionLevel: 'H' }),
    []
  );
  const qrSvg = useMemo(() => buildQrSvgString(qrData, 640), [qrData]);

  useEffect(() => {
    if (document.fonts?.ready) {
      document.fonts.ready.catch(() => {});
    }
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(TARGET_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const canvas = renderPosterCanvas(qrData);
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'healthy-bites-qr-poster.png';
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'healthy-bites-qr.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="clay-canvas relative min-h-dvh overflow-x-clip px-4 py-6 text-[#062C1E] sm:px-6 dark:text-white">
      <PageMeta title="QR Poster" description="Scan to visit Healthy Bites." />

      {/* Minimal Top Bar */}
      <div className="mx-auto flex max-w-[960px] items-center justify-between gap-3">
        <Link to="/" className="clay-btn-secondary inline-flex h-9 items-center gap-1.5 px-4 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Home</span>
        </Link>
        <ThemeToggle className="h-9 w-9" />
      </div>

      {/* Centered Poster Preview + Download Actions */}
      <div className="mx-auto mt-8 flex max-w-[500px] flex-col items-center">
        {/* Tilted Deep Forest 3D Backing Sheet */}
        <div className="relative w-full">
          <div
            aria-hidden="true"
            className="clay-card-dark absolute inset-0 -rotate-[2.6deg] rounded-[36px] opacity-95"
          />

          {/* Decorative Floating Clay Spheres */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-24 -left-4 hidden h-8 w-8 rounded-full bg-[radial-gradient(circle_at_30%_30%,#FFFFFF,#FF8DA6_30%,#FF3B66)] shadow-[0_10px_18px_rgba(255,59,102,0.35)] sm:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-36 -right-5 hidden h-9 w-9 rounded-full bg-[radial-gradient(circle_at_30%_30%,#FFFFFF,#FFE066_30%,#F0B400)] shadow-[0_10px_18px_rgba(240,180,0,0.38)] sm:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-28 -left-4 hidden h-7 w-7 rounded-full bg-[radial-gradient(circle_at_30%_30%,#FFFFFF,#5EE69D_30%,#009E56)] shadow-[0_8px_16px_rgba(0,158,86,0.35)] sm:block"
          />

          {/* Main Puffy White 3D Clay Poster Card */}
          <div className="relative w-full rounded-[36px] bg-gradient-to-b from-white to-[#F3FAF6] p-7 text-center shadow-[16px_24px_48px_rgba(6,44,30,0.16),inset_0_4px_8px_rgba(255,255,255,1),inset_0_-6px_12px_rgba(6,44,30,0.05)] sm:p-9">
            {/* Puffy 3D Clay Stickers */}
            <span className="pointer-events-none absolute -top-4 left-5 -rotate-[6deg] rounded-full bg-gradient-to-b from-[#FF6B8A] to-[#EE2D55] px-4 py-1.5 font-display text-[11px] font-extrabold tracking-[0.08em] text-white uppercase shadow-[0_12px_22px_-4px_rgba(238,45,85,0.48),inset_0_2.5px_4px_rgba(255,255,255,0.6),inset_0_-3px_5px_rgba(140,10,40,0.22)]">
              Scan Me
            </span>
            <span className="pointer-events-none absolute -top-4 right-5 rotate-[5deg] rounded-full bg-gradient-to-b from-[#FFE04D] to-[#F2B600] px-4 py-1.5 font-display text-[11px] font-extrabold tracking-[0.08em] text-[#062C1E] uppercase shadow-[0_12px_22px_-4px_rgba(242,182,0,0.48),inset_0_2.5px_4px_rgba(255,255,255,0.7),inset_0_-3px_5px_rgba(160,105,0,0.18)]">
              Fresh Daily
            </span>

            {/* Wordmark (always dark-on-white for print consistency) */}
            <div className="flex justify-center">
              <span className="inline-flex items-baseline select-none">
                <span className="font-display text-[1.2rem] leading-none font-extrabold tracking-[-0.04em] text-[#062C1E] uppercase">
                  HEALTHY BITES
                </span>
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-[9px] w-[9px] rounded-full bg-[radial-gradient(circle_at_30%_30%,#FFFFFF,#FF8C61_30%,#EC420E)] shadow-[0_3px_6px_rgba(236,66,14,0.45)]"
                />
              </span>
            </div>

            <h1 className="mt-3.5 font-display text-[2.25rem] leading-[0.94] font-extrabold tracking-[-0.04em] text-[#062C1E] sm:text-[2.6rem]">
              REAL FOOD.{' '}
              <span className="hb-italic-accent block font-normal text-[#FF551A]">Zero Prep.</span>
            </h1>

            <p className="mx-auto mt-2 text-[12.5px] font-medium text-[#3F5C50]">
              Point your camera to explore 26-day plans
            </p>

            {/* Recessed Mint Clay QR Well + Floating 26-Day Sticker */}
            <div className="relative mx-auto mt-5 max-w-[300px] rounded-[28px] bg-[#E7F4EC] p-3.5 shadow-[inset_4px_5px_12px_rgba(6,44,30,0.11),inset_-4px_-4px_10px_rgba(255,255,255,0.95)]">
              <div
                className="overflow-hidden rounded-[22px] bg-white shadow-[0_12px_26px_-8px_rgba(6,44,30,0.16),inset_0_2px_4px_rgba(255,255,255,1)] [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <span className="pointer-events-none absolute -right-3 -bottom-2.5 -rotate-[4deg] rounded-full bg-gradient-to-b from-[#FF7342] to-[#ED430E] px-3 py-1 font-display text-[10px] font-extrabold tracking-[0.06em] text-white uppercase shadow-[0_10px_18px_-4px_rgba(237,67,14,0.45),inset_0_2px_3px_rgba(255,255,255,0.55),inset_0_-2.5px_4px_rgba(140,30,0,0.2)]">
                26-Day Plans
              </span>
            </div>

            {/* 3 Coordinated Puffy Clay Category Capsules */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full bg-gradient-to-b from-[#2BD481] to-[#009E56] px-3 py-1 font-display text-[10.5px] font-bold text-white shadow-[0_8px_16px_-4px_rgba(0,158,86,0.38),inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-2px_4px_rgba(0,80,40,0.2)]">
                Chicken Bowls
              </span>
              <span className="rounded-full bg-gradient-to-b from-[#FF7547] to-[#ED430E] px-3 py-1 font-display text-[10.5px] font-bold text-white shadow-[0_8px_16px_-4px_rgba(237,67,14,0.38),inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-2px_4px_rgba(140,30,0,0.2)]">
                Fresh Juices
              </span>
              <span className="rounded-full bg-gradient-to-b from-[#FF6B8A] to-[#EC2B53] px-3 py-1 font-display text-[10.5px] font-bold text-white shadow-[0_8px_16px_-4px_rgba(236,43,83,0.38),inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-2px_4px_rgba(140,10,40,0.2)]">
                Fruit Boxes
              </span>
            </div>

            {/* Glossy Deep Forest Clay URL Pill */}
            <a
              href={TARGET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full bg-gradient-to-b from-[#0E4E38] to-[#05251A] px-5 py-2.5 text-xs font-bold text-white shadow-[0_12px_24px_-6px_rgba(6,44,30,0.42),inset_0_2px_3px_rgba(255,255,255,0.22),inset_0_-3px_5px_rgba(0,0,0,0.28)] transition hover:-translate-y-0.5"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[radial-gradient(circle_at_30%_30%,#FFFFFF,#6BFFB0_35%,#00C46A)] shadow-[0_0_8px_rgba(0,196,106,0.7)]"
              />
              <span className="truncate">{DISPLAY_URL}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
            </a>

            <p className="mt-4 text-[11px] font-semibold text-[#567367]">
              Developed &amp; published by {BRAND.publisher}
            </p>
          </div>
        </div>

        {/* Download & Share Controls */}
        <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPng}
            className="clay-btn-primary inline-flex h-12 cursor-pointer items-center justify-center gap-2 px-5 font-display text-sm disabled:opacity-60"
          >
            <Download className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            <span>{downloading ? 'Rendering HD PNG...' : 'Download Poster PNG'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="clay-btn-secondary inline-flex h-12 cursor-pointer items-center justify-center gap-2 px-5 font-display text-sm"
          >
            <FileCode2 className="h-4 w-4" aria-hidden="true" />
            <span>Download QR SVG</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-xs font-semibold text-[#062C1E] shadow-[6px_8px_16px_rgba(6,44,30,0.08),inset_2px_2px_4px_rgba(255,255,255,0.95)] transition hover:-translate-y-0.5 dark:bg-[#103828] dark:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#00A859]" aria-hidden="true" />
              <span>Copied URL</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy link: {TARGET_URL}</span>
            </>
          )}
        </button>

        <p className="mt-4 text-center text-[11px] text-[#567367] dark:text-[#8ab09d]">
          Temporary <code>/qr</code> page — ready to remove once downloaded.
        </p>
      </div>
    </div>
  );
}
