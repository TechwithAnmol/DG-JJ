import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { FiPlus } from 'react-icons/fi'
import { useSelectedSystem } from '../context/SelectedSystemContext'
import './SelectSystem.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function SelectSystem() {
  const { selectedSystem, setSelectedSystem } = useSelectedSystem()
  const [schemas, setSchemas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch(`${API_BASE}/api/schemas`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load systems')
        return res.json()
      })
      .then(setSchemas)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="select-system-message">Loading systems…</div>
  if (error) return <div className="select-system-message select-system-error">{error}</div>

  return (
    <div className="select-system">
      <h2 className="select-system-title">Select System</h2>
      {selectedSystem && (
        <p className="select-system-current">Current system: <strong>{selectedSystem}</strong></p>
      )}
      <div className="select-system-grid">
        {schemas.map((name) => (
          <button
            type="button"
            key={name}
            className={`select-system-tile ${selectedSystem === name ? 'selected' : ''}`}
            onClick={() => setSelectedSystem(name)}
          >
            {name}
          </button>
        ))}
        <Link to="/connect-source" className="select-system-tile select-system-tile-add">
          <FiPlus className="select-system-plus-icon" />
        </Link>
      </div>
      {!schemas.length && <p className="select-system-message">No systems found.</p>}
    </div>
  )
}
