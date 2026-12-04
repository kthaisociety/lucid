import { useEffect, useState } from 'react'

// Light or dark. "system" follows the device's setting, and is the default. The choice is per browser,
// kept in localStorage: it's only a preference, so a browser that won't store it just follows the system.
// Vice is an easter egg: dark, in sunset colours, unlocked by clicking the logo six times (VI).
export type ThemeChoice = 'system' | 'light' | 'dark' | 'vice'

const KEY = 'lucid-theme'
const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

export function storedTheme(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' || value === 'vice' ? value : 'system'
  } catch {
    return 'system'
  }
}

function store(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Not stored: the choice holds until the page is closed.
  }
}

// Puts the theme on <html data-theme>, where index.css turns the palette around for dark.
export function applyTheme(choice: ThemeChoice) {
  const dark = choice === 'dark' || choice === 'vice' || (choice === 'system' && !!darkQuery()?.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  // Vice is the dark theme with its own colours on top (index.css).
  if (choice === 'vice') document.documentElement.dataset.flavor = 'vice'
  else delete document.documentElement.dataset.flavor
}

const VICE_KEY = 'lucid-vice'
export function viceUnlocked() {
  try {
    return localStorage.getItem(VICE_KEY) === 'unlocked'
  } catch {
    return false
  }
}
export function unlockVice() {
  try {
    localStorage.setItem(VICE_KEY, 'unlocked')
  } catch {
    // Not stored: Vice stays chosen until the page is closed.
  }
}

// The theme choice, applied, and kept in step with the device while it's "system".
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [choice, setChoice] = useState(storedTheme)
  useEffect(() => {
    applyTheme(choice)
    if (choice !== 'system') return
    const query = darkQuery()
    const follow = () => applyTheme('system')
    query?.addEventListener('change', follow)
    return () => query?.removeEventListener('change', follow)
  }, [choice])
  return [
    choice,
    (next) => {
      store(next)
      setChoice(next)
    },
  ]
}
