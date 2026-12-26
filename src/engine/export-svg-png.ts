'use client';

const CSS_VAR_NAMES = [
  '--bg-page',
  '--bg-surface',
  '--bg-raised',
  '--border-hairline',
  '--border-strong',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--accent-primary',
  '--accent-soft',
  '--series-secondary',
  '--series-secondary-soft',
  '--semantic-positive',
  '--semantic-positive-soft',
  '--semantic-negative',
  '--semantic-negative-soft',
  '--font-sans',
  '--font-mono',
  '--font-display',
];

function resolveThemeVars(): Record<string, string> {
  const styles = getComputedStyle(document.documentElement);
  const resolved: Record<string, string> = {};
  for (const name of CSS_VAR_NAMES) {
    resolved[name] = styles.getPropertyValue(name).trim();
  }
  return resolved;
}

/** Clones an SVG element and replaces CSS var() tokens with resolved colors for standalone export. */
export function serializeChartSvg(svgElement: SVGSVGElement): string {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  const vars = resolveThemeVars();
  const rect = svgElement.getBoundingClientRect();
  const width = Math.max(640, Math.round(rect.width || 800));
  const height = Math.max(360, Math.round(rect.height || 420));

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  // Insert solid background rect matching current surface theme
  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', '0');
  bgRect.setAttribute('y', '0');
  bgRect.setAttribute('width', String(width));
  bgRect.setAttribute('height', String(height));
  bgRect.setAttribute('fill', vars['--bg-surface'] || '#fdfbf7');
  clone.insertBefore(bgRect, clone.firstChild);

  let markup = new XMLSerializer().serializeToString(clone);
  markup = markup.replace(/var\((--[a-z0-9-]+)(?:,\s*[^)]+)?\)/gi, (_m, varName: string) => {
    return vars[varName] || '#1f1b16';
  });

  return markup;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Renders a chart SVG (or fallback canvas) into a crisp 1200x630 PNG Blob
 * suitable for both local Retina downloads and /api/export OG cards.
 */
export async function renderChartToPngBlob(
  container: HTMLElement | null,
  options: { title: string; subtitle?: string; width?: number; height?: number },
): Promise<Blob | null> {
  if (!container) return null;

  const targetWidth = options.width ?? 1200;
  const targetHeight = options.height ?? 630;
  const vars = resolveThemeVars();
  const bg = vars['--bg-surface'] || '#fdfbf7';
  const ink = vars['--text-primary'] || '#1f1b16';
  const muted = vars['--text-secondary'] || '#5e554a';
  const border = vars['--border-hairline'] || 'rgba(31,27,22,0.1)';

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Frame background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, targetWidth, targetHeight);

  // Subtle top editorial header
  ctx.fillStyle = ink;
  ctx.font = '500 28px Georgia, serif';
  ctx.fillText(options.title, 48, 56);

  if (options.subtitle) {
    ctx.fillStyle = muted;
    ctx.font = '400 15px system-ui, sans-serif';
    ctx.fillText(options.subtitle, 48, 84);
  }

  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 102);
  ctx.lineTo(targetWidth - 48, 102);
  ctx.stroke();

  const plotX = 48;
  const plotY = 120;
  const plotW = targetWidth - 96;
  const plotH = targetHeight - 168;

  const svgEl = container.querySelector('svg[data-export-chart="true"]');
  const canvasEl = container.querySelector('canvas[data-export-chart="true"]') as
    | HTMLCanvasElement
    | null;

  if (canvasEl) {
    try {
      ctx.drawImage(canvasEl, plotX, plotY, plotW, plotH);
    } catch {
      // Ignore WebGL tainted/preserveDrawingBuffer edge cases
    }
  } else if (svgEl instanceof SVGSVGElement) {
    const svgString = serializeChartSvg(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = svgUrl;
      });
      ctx.drawImage(img, plotX, plotY, plotW, plotH);
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }

  // Quiet bottom attribution line
  ctx.fillStyle = muted;
  ctx.font = '400 12px monospace';
  ctx.fillText('CharterPlot — CFA math, made visible · 2027 Level I', 48, targetHeight - 24);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.96);
  });
}

export async function exportContainerAsSvg(
  container: HTMLElement | null,
  filename: string,
): Promise<boolean> {
  if (!container) return false;
  const svgEl = container.querySelector('svg[data-export-chart="true"]');
  if (!(svgEl instanceof SVGSVGElement)) return false;
  const svgString = serializeChartSvg(svgEl);
  downloadBlob(
    new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }),
    filename,
  );
  return true;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const base64 = result.split(',')[1] ?? '';
        resolve(base64);
      } else {
        reject(new Error('Failed to encode blob'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Read error'));
    reader.readAsDataURL(blob);
  });
}
