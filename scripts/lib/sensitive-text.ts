// Scans text from a page about to be screenshotted for things that must never reach a frame:
// IDs, contact details and secrets. Returns the kinds found, never the matches, so a failing run
// does not print the value it was protecting.
const patterns: Record<string, RegExp> = {
  'GUID (tenant or subscription ID)': /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
  'email address': /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i,
  'phone number': /(?<![\d.])(?:\+?\d{1,3}[\s.-])?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?![\d.])/,
  'IPv4 address': /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/,
  'private key block': /-----BEGIN [A-Z0-9 ]*KEY(?: BLOCK)?-----/,
  'token with a known prefix': /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.)/,
};

// A run of 32+ characters that mixes letters and digits reads as a key or hash, not as prose.
const longToken = /[A-Za-z0-9+/_=-]{32,}/g;

export function findSensitive(text: string): string[] {
  const found = Object.entries(patterns)
    .filter(([, pattern]) => pattern.test(text))
    .map(([kind]) => kind);
  for (const match of text.matchAll(longToken)) {
    if (/[A-Za-z]/.test(match[0]) && /\d/.test(match[0])) {
      found.push('key-like string');
      break;
    }
  }
  return found;
}
