/**
 * Runs before paint. Kept in step with `isDarkAt` by `color-scheme.test.ts`.
 * No imports: the string is inlined into the document as-is.
 */
export const colorSchemeBootScript = `(function () {
  var schemeKey = "evolift-color-scheme";
  var lightStart = 7 * 60;
  var lightEnd = 19 * 60;

  function isDark(scheme, at, prefersDark) {
    if (scheme === "light") return false;
    if (scheme === "dark") return true;
    if (scheme !== "sunset") return prefersDark;
    var minutes = at.getHours() * 60 + at.getMinutes();
    return minutes < lightStart || minutes >= lightEnd;
  }

  try {
    var stored = localStorage.getItem(schemeKey);
    var scheme = stored === "light" || stored === "dark" || stored === "sunset" || stored === "system" ? stored : "system";
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (isDark(scheme, new Date(), prefersDark)) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
  } catch (error) {}
})();`;
