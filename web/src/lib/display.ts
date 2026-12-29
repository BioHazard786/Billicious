/** Runs before first paint, so a saved theme never flashes in late. */
export const DISPLAY_SCRIPT = `try {
  const root = document.documentElement;
  const theme = localStorage.getItem("theme");
  if (theme) root.dataset.theme = theme;
} catch {}`;

const save = (key: string, value?: string) => {
  try {
    if (value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Storage is blocked, so the choice lasts until the page is reloaded.
  }
};

/** Matches the browser's own bar to the page, or to the poster at the top of it. */
export const syncThemeColor = () =>
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      "content",
      getComputedStyle(document.querySelector("[data-poster]") ?? document.body).backgroundColor,
    );

export const toggleTheme = () => {
  const { dataset } = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const next = (dataset.theme ?? system) === "dark" ? "light" : "dark";
  // Going back to the device's theme forgets the choice, so the app follows the device again.
  if (next === system) {
    delete dataset.theme;
    save("theme");
  } else {
    dataset.theme = next;
    save("theme", next);
  }
  syncThemeColor();
};
