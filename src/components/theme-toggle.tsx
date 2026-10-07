import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export function ThemeToggle() {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('domain-engine-theme')

    const shouldUseDark =
      saved === 'dark' ||
      (!saved &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)

    setDark(shouldUseDark)
    document.documentElement.classList.toggle('dark', shouldUseDark)
  }, [])

  const toggleTheme = () => {
    const next = !dark

    setDark(next)
    document.documentElement.classList.toggle('dark', next)

    localStorage.setItem(
      'domain-engine-theme',
      next ? 'dark' : 'light',
    )
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="
        flex size-9 items-center justify-center
        rounded-full
        border border-border
        bg-card
        text-muted-foreground
        shadow-sm
        transition-all
        hover:-translate-y-px
        hover:bg-accent
        hover:text-foreground
      "
    >
      {dark ? (
        <Sun className="size-4" />
      ) : (
        <Moon className="size-4" />
      )}
    </button>
  )
}