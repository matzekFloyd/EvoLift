"use client";

import { SunMoon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  COLOR_SCHEME_OPTIONS,
  SUN_FALLBACK_NOTE,
  SUN_LOCATION_NOTE,
  applyColorScheme,
  readColorScheme,
  readSunCoords,
  requestSunCoords,
  writeColorScheme,
  type ColorScheme,
} from "@/lib/color-scheme";
import { ActionButton } from "@/app/components/action-button";
import { SettingsSection, SettingsSectionBody } from "@/app/components/settings-section";
import { SettingsSectionHeader } from "@/app/components/settings-section-header";
import { StatusNotice } from "@/app/components/status-notice";

export function AppearanceSection() {
  const [scheme, setScheme] = useState<ColorScheme | null>(null);
  const [hasCoords, setHasCoords] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setScheme(readColorScheme());
    setHasCoords(readSunCoords() != null);
  }, []);

  async function choose(next: ColorScheme) {
    setScheme(next);
    writeColorScheme(next);
    applyColorScheme();
    if (next !== "sunset") {
      return;
    }
    setPending(true);
    await requestSunCoords();
    setHasCoords(readSunCoords() != null);
    setPending(false);
  }

  const locationOff = scheme === "sunset" && !hasCoords && !pending;

  return (
    <SettingsSection>
      <SettingsSectionHeader
        title="Appearance"
        description="Saved on this device."
        icon={<SunMoon aria-hidden className="h-4 w-4" />}
      />
      <SettingsSectionBody>
        <fieldset>
          <legend className="sr-only">Color scheme</legend>
          <div className="grid gap-2">
            {COLOR_SCHEME_OPTIONS.map((option) => (
              <label
                key={option.id}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-800"
              >
                <input
                  type="radio"
                  name="color-scheme"
                  value={option.id}
                  checked={scheme === option.id}
                  onChange={() => void choose(option.id)}
                  className="h-4 w-4 accent-sky-700"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        {scheme === "sunset" && hasCoords ? (
          <p className="mt-3 text-sm text-zinc-600">{SUN_LOCATION_NOTE}</p>
        ) : null}
        {locationOff ? <StatusNotice className="mt-3" tone="warning" message={SUN_FALLBACK_NOTE} /> : null}
        {locationOff ? (
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => void choose("sunset")}
          >
            Use location
          </ActionButton>
        ) : null}
      </SettingsSectionBody>
    </SettingsSection>
  );
}
