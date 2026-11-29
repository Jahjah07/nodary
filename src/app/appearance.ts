export const appearanceKey = "nodary.appearance";
export const appearanceOptions = ["light", "dark", "system"] as const;
export type Appearance = typeof appearanceOptions[number];

// Static pages resolve the preference before first paint. Keep this script free of imports.
export const appearanceScript = `(() => {
  const key = ${JSON.stringify(appearanceKey)};
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const preference = root.dataset.appearance;
    root.dataset.theme = preference === "dark" || (preference === "system" && system.matches) ? "dark" : "light";
  };
  const sync = () => {
    let value;
    try { value = localStorage.getItem(key); } catch {}
    root.dataset.appearance = value === "light" || value === "dark" ? value : "system";
    apply();
  };
  sync();
  system.addEventListener("change", apply);
  window.addEventListener("storage", (event) => {
    if ((event.key === key || event.key === null) && event.storageArea === window.localStorage) sync();
  });
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ["data-appearance"] });
})();`;
