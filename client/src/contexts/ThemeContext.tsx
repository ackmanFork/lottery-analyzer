import { useEffect, type ReactNode } from "react";

type Theme = "light" | "dark";

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: Theme;
}

/** Applies the application theme at the document root. Theme switching is not exposed by the current product. */
export function ThemeProvider({ children, defaultTheme = "light" }: ThemeProviderProps) {
  useEffect(() => {
    document.documentElement.classList.toggle("dark", defaultTheme === "dark");
  }, [defaultTheme]);

  return <>{children}</>;
}
