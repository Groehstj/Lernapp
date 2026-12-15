/**
 * URL rules for rendered Markdown (ADR-06, NF-SEC-04, F-CARD-11):
 * - links: only http(s); everything else (javascript:, data:, relative paths …) is dropped,
 * - images: only local `media:<id>` references; external images are never loaded.
 */
export const MEDIA_PROTOCOL = 'media:';

const SAFE_LINK = /^https?:\/\//i;

export function isSafeLinkUrl(url: string): boolean {
  return SAFE_LINK.test(url.trim());
}

export function isMediaUrl(url: string): boolean {
  return url.trim().toLowerCase().startsWith(MEDIA_PROTOCOL);
}

/** `media:<id>` → `<id>` (lower case, as stored). */
export function mediaIdFromUrl(url: string): string {
  return url.trim().slice(MEDIA_PROTOCOL.length).toLowerCase();
}

/**
 * react-markdown `urlTransform`: returns the URL to keep or '' to drop it. Image sources stay as
 * they are because the image component decides (media vs. blocked placeholder) and never passes
 * them to an <img>.
 */
export function transformMarkdownUrl(url: string, key: string): string {
  if (key === 'src') {
    return url;
  }
  return key === 'href' && isSafeLinkUrl(url) ? url.trim() : '';
}
