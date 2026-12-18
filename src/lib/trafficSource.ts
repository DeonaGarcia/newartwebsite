// Where a visitor came from, kept in a small first-party cookie so visits, newsletter signups and
// booking-link taps can all be counted per platform (Pinterest, Instagram, Facebook, Etsy, Google...).
// UTM tags on links she posts win; otherwise the referring site decides. No personal data is kept.
export const SOURCE_COOKIE = "dha_src";

const RULES: [RegExp, string][] = [
  [/(^|\.)pinterest\.[a-z.]+$|(^|\.)pin\.it$/, "pinterest"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$/, "facebook"],
  [/(^|\.)threads\.(net|com)$/, "threads"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)beehiiv\.com$|^mail\.|(^|\.)gmail\.com$/, "newsletter"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)yahoo\.com$/, "yahoo"],
  [/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/, "ai-chat"],
  [/(^|\.)buffer\.com$|(^|\.)buff\.ly$/, "buffer"],
  [/(^|\.)tripadvisor\.[a-z.]+$/, "tripadvisor"],
  [/(^|\.)etsy\.com$/, "etsy"],
  [/(^|\.)bigislandactivityguide\.com$/, "activity-guide"],
];

export function sourceFromHost(host: string): string {
  const h = host.toLowerCase().replace(/^www\./, "");
  for (const [re, name] of RULES) if (re.test(h)) return name;
  return h.replace(/[^a-z0-9.-]/g, "").slice(0, 40) || "direct";
}

export function cleanSource(s: string): string {
  const v = s.toLowerCase().trim().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
  if (!v) return "direct";
  // utm_source values people commonly type for the same platform
  if (/^(ig|insta|instagram.*)$/.test(v)) return "instagram";
  if (/^(fb|facebook.*|meta)$/.test(v)) return "facebook";
  if (/^(pin|pinterest.*)$/.test(v)) return "pinterest";
  return v;
}

// Cookie value is "source|campaign".
export function parseSourceCookie(raw: string | undefined): { source: string; campaign: string } {
  if (!raw) return { source: "direct", campaign: "" };
  const [s = "", c = ""] = decodeURIComponent(raw).split("|");
  return { source: cleanSource(s), campaign: c.replace(/[^A-Za-z0-9._ -]/g, "").slice(0, 80) };
}
