function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export function downloadSignboardPoster(params: {
  shopName: string;
  locality: string;
  headline: string;
  verifiedPriceText: string;
  approvedDiscount?: string;
  message: string;
}): void {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Cool Ice Slate canvas matching new ShopSense Indigo/Saffron system
  ctx.fillStyle = '#f3f6fc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Indigo card frame
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 14;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  // Midnight Indigo top header banner
  const grad = ctx.createLinearGradient(28, 28, canvas.width - 28, 210);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#2563eb');
  ctx.fillStyle = grad;
  ctx.fillRect(28, 28, canvas.width - 56, 185);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEIGHBORHOOD COUNTER OFFER', canvas.width / 2, 84);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  ctx.fillText(params.shopName.slice(0, 34), canvas.width / 2, 140);

  ctx.fillStyle = '#bfdbfe';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(params.locality.slice(0, 48), canvas.width / 2, 182);

  let y = 276;
  if (params.approvedDiscount?.trim()) {
    ctx.fillStyle = '#e11d48';
    const badgeW = Math.min(620, Math.max(300, params.approvedDiscount.trim().length * 22 + 90));
    const badgeX = (canvas.width - badgeW) / 2;
    ctx.fillRect(badgeX, y - 42, badgeW, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(params.approvedDiscount.trim().toUpperCase().slice(0, 32), canvas.width / 2, y);
    y += 92;
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 40px "Space Grotesk", sans-serif';
  const headlineLines = wrapLines(ctx, params.headline, 780).slice(0, 3);
  for (const line of headlineLines) {
    ctx.fillText(line, canvas.width / 2, y);
    y += 52;
  }

  y += 18;
  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(160, y - 46, canvas.width - 320, 74);
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 3;
  ctx.strokeRect(160, y - 46, canvas.width - 320, 74);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(params.verifiedPriceText.slice(0, 38), canvas.width / 2, y + 4);
  y += 96;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(88, y - 24, canvas.width - 176, 420);
  ctx.strokeStyle = '#e2e8f4';
  ctx.lineWidth = 2;
  ctx.strokeRect(88, y - 24, canvas.width - 176, 420);

  ctx.fillStyle = '#334155';
  ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
  const bodyLines = wrapLines(ctx, params.message, 710).slice(0, 9);
  let bodyY = y + 36;
  for (const line of bodyLines) {
    ctx.fillText(line, canvas.width / 2, bodyY);
    bodyY += 42;
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Ask at the store counter today • Verified prices by ShopSense', canvas.width / 2, 1128);

  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `shopsense-poster-${Date.now()}.png`;
  link.click();
}
