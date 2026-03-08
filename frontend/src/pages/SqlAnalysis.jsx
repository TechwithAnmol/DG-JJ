import { useState, useEffect } from 'react'
import { FiPlay, FiSave } from 'react-icons/fi'
import { useSelectedSystem } from '../context/SelectedSystemContext'
import './SqlAnalysis.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function SqlAnalysis() {
  const { selectedSystem } = useSelectedSystem()
  const [query, setQuery] = useState('')
  const [columns, setColumns] = useState([])
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [savedQueries, setSavedQueries] = useState([])
  const [saveName, setSaveName] = useState('')
  const [showSaveInput, setShowSaveInput] = useState(false)

  const loadSavedQueries = () => {
    fetch(`${API_BASE}/api/saved-queries`)
      .then((res) => res.json())
      .then(setSavedQueries)
      .catch(() => setSavedQueries([]))
  }

  useEffect(() => {
    loadSavedQueries()
  }, [])

  const runQuery = () => {
    if (!query.trim()) return
    setLoading(true)
    setError(null)
    fetch(`${API_BASE}/api/execute-sql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: query.trim(), schema: selectedSystem || undefined }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setColumns(data.columns || [])
        setRows(data.rows || [])
      })
      .catch((err) => {
        const msg = err.message === 'Failed to fetch'
          ? 'Cannot connect to API. Start the backend with: python api.py (port 5000)'
          : err.message
        setError(msg)
      })
      .finally(() => setLoading(false))
  }

  const openSave = () => {
    setSaveName('')
    setShowSaveInput(true)
  }

  const saveQuery = () => {
    const name = saveName.trim()
    if (!name || !query.trim()) return
    fetch(`${API_BASE}/api/saved-queries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, query: query.trim() }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Save failed')
        setShowSaveInput(false)
        loadSavedQueries()
      })
      .catch((err) => setError(err.message))
  }

  return (
    <div className="sql-analysis">
      <h2 className="sql-analysis-title">SQL Analysis</h2>
      {selectedSystem && (
        <p className="sql-analysis-system">Using system: <strong>{selectedSystem}</strong></p>
      )}
      <div className="sql-analysis-editor">
        <textarea
          className="sql-analysis-textarea"
          placeholder="Enter SELECT query..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={8}
        />
        <div className="sql-analysis-actions">
          <button type="button" className="sql-analysis-btn sql-analysis-run" onClick={runQuery} disabled={loading}>
            <FiPlay className="sql-analysis-run-icon" />
            Run
          </button>
          <button type="button" className="sql-analysis-btn sql-analysis-save" onClick={openSave}>
            <FiSave />
            Save
          </button>
        </div>
        {showSaveInput && (
          <div className="sql-analysis-save-row">
            <input
              type="text"
              placeholder="Query name"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveQuery()}
              className="sql-analysis-save-input"
            />
            <button type="button" className="sql-analysis-btn" onClick={saveQuery}>Save</button>
            <button type="button" className="sql-analysis-btn sql-analysis-cancel" onClick={() => setShowSaveInput(false)}>Cancel</button>
          </div>
        )}
      </div>

      {error && <div className="sql-analysis-error">{error}</div>}

      <div className="sql-analysis-results">
        <h3 className="sql-analysis-results-title">Results</h3>
        {loading && <p className="sql-analysis-message">Running…</p>}
        {!loading && columns.length > 0 && (
          <div className="sql-analysis-table-wrap">
            <table className="sql-analysis-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell != null ? String(cell) : ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !error && columns.length === 0 && rows.length === 0 && query && (
          <p className="sql-analysis-message">Run a query to see results (max 20 rows).</p>
        )}
      </div>

      <div className="sql-analysis-saved">
        <h3 className="sql-analysis-saved-title">Saved Queries</h3>
        {savedQueries.length === 0 && <p className="sql-analysis-message">No saved queries yet.</p>}
        <ul className="sql-analysis-saved-list">
          {savedQueries.map((q, i) => (
            <li key={i}>
              <button type="button" className="sql-analysis-saved-item" onClick={() => setQuery(q.query)}>
                <span className="sql-analysis-saved-name">{q.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
