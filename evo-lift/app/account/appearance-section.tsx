"use client";

import { SunMoon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  COLOR_SCHEME_OPTIONS,
  DAY_NIGHT_NOTE,
  applyColorScheme,
  readColorScheme,
  writeColorScheme,
  type ColorScheme,
} from "@/lib/color-scheme";
import { SettingsSection, SettingsSectionBody } from "@/app/components/settings-section";
import { SettingsSectionHeader } from "@/app/components/settings-section-header";

export function AppearanceSection() {
  // Null until after mount so the saved scheme cannot mismatch server HTML.
  const [scheme, setScheme] = useState<ColorScheme | null>(null);

  useEffect(() => {
    setScheme(readColorScheme());
  }, []);

  function choose(next: ColorScheme) {
    setScheme(next);
    writeColorScheme(next);
    applyColorScheme();
  }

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
                  onChange={() => choose(option.id)}
                  className="h-4 w-4 accent-sky-700"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        {scheme === "sunset" ? <p className="mt-3 text-sm text-zinc-600">{DAY_NIGHT_NOTE}</p> : null}
      </SettingsSectionBody>
    </SettingsSection>
  );
}
