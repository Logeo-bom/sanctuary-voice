import QRCode from 'qrcode';

/**
 * A printable card for the church's permanent QR: big code, three picture steps, and "scan here"
 * in the languages visitors most often read. Drawn on a canvas so it downloads as one image that
 * prints the same from any phone or laptop. Size = A6 at 300 dpi (fits a bulletin insert or a
 * table stand; scale up for a door poster).
 */
export const QR_CARD_WIDTH = 1240;
export const QR_CARD_HEIGHT = 1748;

export const QR_CARD_STEPS: { emoji: string; text: string }[] = [
  { emoji: '📷', text: 'Point your phone camera at the code' },
  { emoji: '🌐', text: 'Pick your language' },
  { emoji: '🎧', text: 'Put in earphones — or just read the words' },
];

/** "Scan here" in the languages visitors most often need (no app, no account). */
export const QR_CARD_SCAN_HERE = [
  'Scan here',
  'Escanee aquí',
  'I-scan dinhi',
  'I-scan dito',
  '여기를 스캔하세요',
  '扫描这里',
];

export interface QrCardText {
  church: string;
  title: string;
  subtitle: string;
  steps: typeof QR_CARD_STEPS;
  scanHere: string[];
  footer: string;
}

export function qrCardText(churchName: string | null | undefined): QrCardText {
  return {
    church: (churchName || '').trim() || 'Welcome',
    title: 'Live translation of this service',
    subtitle: 'Free · No app needed · Your own language',
    steps: QR_CARD_STEPS,
    scanHere: QR_CARD_SCAN_HERE,
    footer: 'No earphones? Read the words on screen, or ask an usher for help.',
  };
}

export function qrCardFileName(churchName: string | null | undefined): string {
  const slug = (churchName || 'church').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || 'church';
  return `${slug}-translation-card.png`;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans KR", "Noto Sans SC", sans-serif';

// Wraps text to the width and draws it centred; returns the y after the last line.
function drawWrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineHeight;
}

/** Draws the card onto `canvas` and returns a PNG data URL. */
export async function drawQrCard(canvas: HTMLCanvasElement, url: string, churchName: string | null | undefined): Promise<string> {
  const text = qrCardText(churchName);
  canvas.width = QR_CARD_WIDTH;
  canvas.height = QR_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  const W = QR_CARD_WIDTH;
  const cx = W / 2;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, QR_CARD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // Top band (grows with a long church name)
  ctx.font = `800 80px ${FONT}`;
  const nameLines = Math.min(2, Math.ceil(ctx.measureText(text.church).width / (W - 120)));
  const bandH = 150 + nameLines * 92;
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, W, bandH);
  ctx.fillStyle = '#ffffff';
  let y = drawWrapped(ctx, text.church, cx, 44, W - 120, 92);
  ctx.font = `600 52px ${FONT}`;
  ctx.fillStyle = '#bae6fd';
  drawWrapped(ctx, text.title, cx, y + 6, W - 120, 60);

  // Subtitle
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText(text.subtitle, cx, bandH + 32);

  // QR code
  const qrSize = 680;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, { width: qrSize, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } });
  const qrX = cx - qrSize / 2;
  const qrY = bandH + 120;
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = 10;
  ctx.strokeRect(qrX - 22, qrY - 22, qrSize + 44, qrSize + 44);
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // "Scan here" in several languages
  ctx.fillStyle = '#0c4a6e';
  ctx.font = `700 38px ${FONT}`;
  y = drawWrapped(ctx, text.scanHere.join('  ·  '), cx, qrY + qrSize + 50, W - 120, 50);

  // Three steps
  y += 20;
  text.steps.forEach((s, i) => {
    ctx.fillStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.arc(120, y + 30, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 48px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), 120, y + 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `600 42px ${FONT}`;
    const end = drawWrapped(ctx, `${s.emoji}  ${s.text}`, 186, y + 8, W - 250, 52);
    y = Math.max(end, y + 84) + 14;
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = `500 34px ${FONT}`;
  drawWrapped(ctx, text.footer, cx, Math.min(y + 16, QR_CARD_HEIGHT - 100), W - 160, 42);

  return canvas.toDataURL('image/png');
}
