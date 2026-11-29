"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { appearanceKey, appearanceOptions, type Appearance } from "../app/appearance";

const icons = { light: Sun, dark: Moon, system: Monitor };
const labels = { light: "Light", dark: "Dark", system: "System" };

function subscribe(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-appearance"] });
  return () => observer.disconnect();
}

function preference(): Appearance {
  const value = document.documentElement.dataset.appearance;
  return value === "light" || value === "dark" ? value : "system";
}

export function AppearanceControl() {
  const value = useSyncExternalStore<Appearance>(subscribe, preference, () => "system");
  const Icon = icons[value];
  return <label className="appearance-control" title="Appearance">
    <Icon size={16} aria-hidden="true" />
    <select aria-label="Appearance" value={value} onChange={(event) => {
      const next = event.currentTarget.value;
      document.documentElement.dataset.appearance = next;
      try { localStorage.setItem(appearanceKey, next); } catch { /* Keep the current tab usable. */ }
    }}>
      {appearanceOptions.map((option) => <option key={option} value={option}>{labels[option]}</option>)}
    </select>
  </label>;
}
