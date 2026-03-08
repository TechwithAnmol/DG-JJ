import { createContext, useContext, useState, useEffect } from 'react'

const STORAGE_KEY = 'dataGuard_selectedSystem'

const SelectedSystemContext = createContext(null)

export function SelectedSystemProvider({ children }) {
  const [selectedSystem, setSelectedSystemState] = useState(() =>
    localStorage.getItem(STORAGE_KEY) || ''
  )

  useEffect(() => {
    if (selectedSystem) {
      localStorage.setItem(STORAGE_KEY, selectedSystem)
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
  }, [selectedSystem])

  const setSelectedSystem = (schema) => {
    setSelectedSystemState(schema || '')
  }

  return (
    <SelectedSystemContext.Provider value={{ selectedSystem, setSelectedSystem }}>
      {children}
    </SelectedSystemContext.Provider>
  )
}

export function useSelectedSystem() {
  const ctx = useContext(SelectedSystemContext)
  if (!ctx) throw new Error('useSelectedSystem must be used within SelectedSystemProvider')
  return ctx
}
