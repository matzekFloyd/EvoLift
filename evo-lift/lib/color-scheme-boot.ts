/**
 * Runs before paint. Kept in step with `isDarkAt` by `color-scheme.test.ts`.
 * No imports: the string is inlined into the document as-is.
 */
export const colorSchemeBootScript = `(function () {
  var schemeKey = "evolift-color-scheme";
  var coordsKey = "evolift-sun-coords";
  var lightStart = 7 * 60;
  var lightEnd = 19 * 60;
  var radians = Math.PI / 180;

  function wrapDegrees(value) {
    return ((value % 360) + 360) % 360;
  }

  function wrapHours(value) {
    return ((value % 24) + 24) % 24;
  }

  function dayOfYear(at) {
    var start = Date.UTC(at.getFullYear(), 0, 0);
    var today = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
    return Math.floor((today - start) / 86400000);
  }

  function solarDay(at, coords) {
    var zenith = 90.833;
    var day = dayOfYear(at);
    var longitudeHour = coords.longitude / 15;
    function event(rising) {
      var approximate = day + ((rising ? 6 : 18) - longitudeHour) / 24;
      var meanAnomaly = 0.9856 * approximate - 3.289;
      var longitudeSun = wrapDegrees(
        meanAnomaly +
          1.916 * Math.sin(meanAnomaly * radians) +
          0.02 * Math.sin(2 * meanAnomaly * radians) +
          282.634,
      );
      var rightAscension = Math.atan(0.91764 * Math.tan(longitudeSun * radians)) / radians;
      rightAscension = wrapDegrees(rightAscension);
      var longitudeQuadrant = Math.floor(longitudeSun / 90) * 90;
      var ascensionQuadrant = Math.floor(rightAscension / 90) * 90;
      rightAscension = (rightAscension + (longitudeQuadrant - ascensionQuadrant)) / 15;
      var sinDeclination = 0.39782 * Math.sin(longitudeSun * radians);
      var cosDeclination = Math.cos(Math.asin(sinDeclination));
      var cosHour =
        (Math.cos(zenith * radians) - sinDeclination * Math.sin(coords.latitude * radians)) /
        (cosDeclination * Math.cos(coords.latitude * radians));
      if (cosHour > 1) return "none";
      if (cosHour < -1) return "always";
      var hourAngle = (rising ? 360 - Math.acos(cosHour) / radians : Math.acos(cosHour) / radians) / 15;
      return wrapHours(hourAngle + rightAscension - 0.06571 * approximate - 6.622 - longitudeHour);
    }
    var sunrise = event(true);
    var sunset = event(false);
    if (sunrise === "always" || sunset === "always") return { kind: "always-up" };
    if (sunrise === "none" || sunset === "none" || typeof sunrise !== "number" || typeof sunset !== "number") {
      return { kind: "always-down" };
    }
    return { kind: "normal", sunriseUtcHours: sunrise, sunsetUtcHours: sunset };
  }

  function localMinutes(at) {
    return at.getHours() * 60 + at.getMinutes();
  }

  function utcHoursToLocalMinutes(utcHours, at) {
    var instant = new Date(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) + utcHours * 3600000);
    return instant.getHours() * 60 + instant.getMinutes();
  }

  function isDark(scheme, at, coords, prefersDark) {
    if (scheme === "light") return false;
    if (scheme === "dark") return true;
    if (scheme !== "sunset") return prefersDark;
    if (!coords) {
      var minutes = localMinutes(at);
      return minutes < lightStart || minutes >= lightEnd;
    }
    var day = solarDay(at, coords);
    if (day.kind === "always-up") return false;
    if (day.kind === "always-down") return true;
    var now = localMinutes(at);
    var sunrise = utcHoursToLocalMinutes(day.sunriseUtcHours, at);
    var sunset = utcHoursToLocalMinutes(day.sunsetUtcHours, at);
    if (sunset < sunrise) return now >= sunset && now < sunrise;
    return now < sunrise || now >= sunset;
  }

  try {
    var stored = localStorage.getItem(schemeKey);
    var scheme = stored === "light" || stored === "dark" || stored === "sunset" || stored === "system" ? stored : "system";
    var coords = null;
    var rawCoords = localStorage.getItem(coordsKey);
    if (rawCoords) {
      var parsed = JSON.parse(rawCoords);
      if (
        parsed &&
        typeof parsed.latitude === "number" &&
        typeof parsed.longitude === "number" &&
        parsed.latitude >= -90 &&
        parsed.latitude <= 90 &&
        parsed.longitude >= -180 &&
        parsed.longitude <= 180
      ) {
        coords = { latitude: parsed.latitude, longitude: parsed.longitude };
      }
    }
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (isDark(scheme, new Date(), coords, prefersDark)) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
  } catch (error) {}
})();`;
