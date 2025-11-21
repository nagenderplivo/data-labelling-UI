import { createContext, useContext, useEffect, useState } from 'react'

type Theme = 'light' | 'dark' | 'pink'

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    // Get theme from localStorage or default to light
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('theme') as Theme | null
      const initialTheme = stored && ['light', 'dark', 'pink'].includes(stored) ? stored : 'light'
      // Apply theme immediately to prevent flash
      const root = document.documentElement
      root.classList.remove('light', 'dark', 'pink')
      root.classList.add(initialTheme)
      return initialTheme
    }
    return 'light'
  })

  useEffect(() => {
    const root = document.documentElement
    // Remove all theme classes
    root.classList.remove('light', 'dark', 'pink')
    // Add current theme class
    root.classList.add(theme)
    // Save to localStorage
    localStorage.setItem('theme', theme)
  }, [theme])

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

