import { colors } from '@/theme/tokens';
import { LEGAL_DOCS, type LegalDoc } from './docs';

/** Full HTML page for the web view, styled from the theme tokens (no colours of its own). */
export function legalPage(doc: LegalDoc): string {
  const { title, body } = LEGAL_DOCS[doc];
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  body { margin: 0; padding: 4px 20px 48px; background: ${colors.bg}; color: ${colors.text};
         font: 16px/1.55 -apple-system, system-ui, sans-serif; -webkit-text-size-adjust: 100%; }
  h1 { font-size: 26px; line-height: 1.2; margin: 8px 0 12px; }
  h2 { font-size: 17px; margin: 24px 0 6px; }
  p, li { color: ${colors.textMuted}; }
  b, i { color: ${colors.text}; }
  ul { padding-left: 20px; }
  .draft { color: ${colors.accent}; font-weight: 600; }
</style></head><body><h1>${title}</h1>${body}</body></html>`;
}

export const isLegalDoc = (s: string | undefined): s is LegalDoc => !!s && s in LEGAL_DOCS;
