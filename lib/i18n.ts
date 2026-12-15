export const DEFAULT_LOCALE = "en";

export function pageLanguage(path: string) {
  return path.startsWith("/zh/") ? "zh" : "en";
}
