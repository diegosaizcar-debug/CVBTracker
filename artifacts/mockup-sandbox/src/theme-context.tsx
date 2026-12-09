"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

type ThemeMode = "light" | "dark" | "retro" | "cyberpunk" | "forest" | "high-contrast"

type ThemeContextProps = {
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
  themes: Record<ThemeMode, string>
}

const ThemeContext = createContext<ThemeContextProps | null>(null)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error("useTheme must be used within a <ThemeProvider>")
  }
  return context
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("light")

  const themes: Record<ThemeMode, string> = {
    light: "",
    dark: ".dark",
    retro: ".theme-retro",
    cyberpunk: ".theme-cyberpunk",
    forest: ".theme-forest",
    "high-contrast": ".theme-high-contrast",
  }

  // Apply the theme class to the document element
  useState(() => {
    const applyTheme = (mode: ThemeMode) => {
      // Remove all theme classes first
      document.documentElement.classList.remove(
        "theme-retro",
        "theme-cyberpunk",
        "theme-forest",
        "theme-high-contrast",
        "dark",
        "light",
      )

      // Add the selected theme class
      if (mode === "dark") {
        document.documentElement.classList.add("dark")
      } else if (mode === "light") {
        document.documentElement.classList.add("light")
      } else {
        document.documentElement.classList.add(themes[mode]!.slice(1)) // remove the leading "."
      }
    }

    applyTheme(mode)

    return () => {
      // cleanup on unmount
      document.documentElement.classList.remove(
        "theme-retro",
        "theme-cyberpunk",
        "theme-forest",
        "theme-high-contrast",
        "dark",
        "light",
      )
    }
  }, [])

  return (
    <ThemeContext.Provider value={{ mode, setMode, themes }}>
      {children}
    </ThemeContext.Provider>
  )