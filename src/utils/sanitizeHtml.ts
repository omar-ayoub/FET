/**
 * Sanitize HTML from the receipt extraction API.
 * Only allows a strict set of safe tags (no attributes, no scripts).
 * Defense-in-depth — the backend also sanitizes before sending.
 */

const SAFE_TAGS = new Set([
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'p', 'strong', 'em', 'br',
]);

export function sanitizeReceiptHtml(html: string): string {
  if (!html) return '';
  return html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\/?>/g, (match, tagName: string) => {
    const lower = tagName.toLowerCase();
    if (!SAFE_TAGS.has(lower)) return '';
    const isClosing = match.startsWith('</');
    const isSelfClosing = match.trimEnd().endsWith('/>');
    if (isClosing) return `</${lower}>`;
    if (isSelfClosing) return `<${lower} />`;
    return `<${lower}>`;
  });
}
