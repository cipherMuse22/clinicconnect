import { useCallback, useEffect, useState } from "react";

export type Theme = "dark" | "light";

/** Dark mode is parked for now: the whole app stays in light colours. Flip to true to bring it back. */
export const DARK_ENABLED = false;

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => (DARK_ENABLED && document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("cc_theme", theme);
    } catch {
      /* private mode: the choice just will not be remembered */
    }
  }, [theme]);
  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  return [theme, toggle];
}

/** Show a public page in light colours without changing the saved dashboard theme. */
export function useForcedLight() {
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.dataset.theme;
    root.dataset.theme = "light";
    return () => {
      if (prev) root.dataset.theme = prev;
    };
  }, []);
}
