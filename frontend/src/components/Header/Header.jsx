import { useState, useEffect } from 'react'
import { useSelectedSystem } from '../../context/SelectedSystemContext'
import { FiUser } from 'react-icons/fi'
import './Header.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function Header() {
  const { selectedSystem, setSelectedSystem } = useSelectedSystem()
  const [schemas, setSchemas] = useState([])

  useEffect(() => {
    fetch(`${API_BASE}/api/schemas`)
      .then((res) => res.json())
      .then(setSchemas)
      .catch(() => setSchemas([]))
  }, [])

  return (
    <header className="header">
      <div className="header-left">
        <span className="header-system-label">System Selection</span>
        <div className="header-system-box">
          <span className="header-system-prefix">Selected System:</span>
          <select
            className="header-system-select"
            value={selectedSystem}
            onChange={(e) => setSelectedSystem(e.target.value)}
          >
            <option value="">— Select system —</option>
            {schemas.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="header-right">
        <span className="header-user-text">fasingh@auritas.com Anmol</span>
        <span className="header-user-icon"><FiUser /></span>
      </div>
    </header>
  )
}
