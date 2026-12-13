import puppeteer, { type PDFOptions } from 'puppeteer';

/** Couleur de marque (corail), identique au site (--color-brand). */
export const BRAND = '#e8532b';

/** Logo BilleTix en HTML et SVG autonome (aucune ressource externe), repris de components/layout/logo.tsx. */
export const LOGO_HTML = `<div class="logo" aria-label="BilleTix">
        <div class="logo-text">
          <div class="logo-word">Bille<span>Tix</span></div>
          <div class="logo-tagline">Simple &amp; sûr !</div>
        </div>
        <svg viewBox="0 0 44 34" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <mask id="logo-back">
              <rect x="-10" y="-10" width="64" height="54" fill="white"/>
              <circle cx="9" cy="12.5" r="3" fill="black"/>
              <circle cx="37" cy="12.5" r="3" fill="black"/>
            </mask>
            <mask id="logo-front">
              <rect x="-10" y="-10" width="64" height="54" fill="white"/>
              <circle cx="5" cy="20" r="3.2" fill="black"/>
              <circle cx="35" cy="20" r="3.2" fill="black"/>
            </mask>
          </defs>
          <g transform="rotate(12 22 14)">
            <rect x="9" y="5" width="28" height="15" rx="2.1" fill="#f4a07f" mask="url(#logo-back)"/>
          </g>
          <g transform="rotate(-10 20 20)">
            <rect x="5" y="12" width="30" height="16" rx="2.2" fill="${BRAND}" mask="url(#logo-front)"/>
            <polygon points="16,16 16.94,18.71 19.8,18.76 17.52,20.49 18.35,23.24 16,21.6 13.65,23.24 14.48,20.49 12.2,18.76 15.06,18.71" fill="white"/>
            <line x1="27" y1="14.9" x2="27" y2="25.1" stroke="white" stroke-width="1.1" stroke-dasharray="1.6 1.45" stroke-linecap="round"/>
          </g>
        </svg>
      </div>`;

export function escapeHtml(value: string | null | undefined): string {
  return value?.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') ?? '';
}

/** Génère un PDF à partir d'HTML autonome via Chromium headless. */
export async function renderHtmlToPdf(html: string, options: PDFOptions): Promise<Buffer> {
  const browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH ?? '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    headless: true,
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const raw = await page.pdf(options);
    return Buffer.from(raw);
  } finally {
    await browser.close();
  }
}
