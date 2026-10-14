import { createContext, useContext, type ReactNode } from 'react'

const WorkspaceSwitchContext = createContext<(() => void) | null>(null)

export function WorkspaceSwitchProvider({
  onSwitch,
  children,
}: {
  onSwitch: () => void
  children: ReactNode
}) {
  return (
    <WorkspaceSwitchContext.Provider value={onSwitch}>
      {children}
    </WorkspaceSwitchContext.Provider>
  )
}

export function useWorkspaceSwitcher() {
  return useContext(WorkspaceSwitchContext)
}
