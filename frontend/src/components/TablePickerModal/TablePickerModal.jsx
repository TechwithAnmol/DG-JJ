import { useState, useEffect, useCallback } from 'react'
import './TablePickerModal.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debouncedValue
}

export default function TablePickerModal({ open, onClose, schema, selectedTables = [], onSelect }) {
  const [search, setSearch] = useState('')
  const [tables, setTables] = useState([])
  const [loading, setLoading] = useState(false)
  const debouncedSearch = useDebounce(search, 300)

  const fetchTables = useCallback(() => {
    if (!schema) return
    setLoading(true)
    const params = new URLSearchParams({ schema, limit: 500 })
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())
    fetch(`${API_BASE}/api/tables?${params}`)
      .then((res) => res.json())
      .then((data) => setTables(Array.isArray(data) ? data.map((x) => typeof x === 'string' ? { name: x, description: '' } : { name: x.name || x, description: x.description || '' }) : []))
      .catch(() => setTables([]))
      .finally(() => setLoading(false))
  }, [schema, debouncedSearch])

  useEffect(() => {
    if (open && schema) fetchTables()
  }, [open, schema, fetchTables])

  if (!open) return null

  const toggle = (tableName) => {
    if (selectedTables.includes(tableName)) {
      onSelect(selectedTables.filter((t) => t !== tableName))
    } else {
      onSelect([...selectedTables, tableName])
    }
  }

  const toggleAll = () => {
    const names = tables.map((t) => t.name)
    if (selectedTables.length >= names.length) {
      onSelect([])
    } else {
      onSelect([...new Set([...selectedTables, ...names])])
    }
  }

  return (
    <div className="table-picker-overlay" onClick={onClose}>
      <div className="table-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="table-picker-header">
          <h3>Select Tables</h3>
          <button type="button" className="table-picker-close" onClick={onClose}>×</button>
        </div>
        {!schema ? (
          <p className="table-picker-message">Select a system first (Select System page).</p>
        ) : (
          <>
            <div className="table-picker-search-row">
              <input
                type="text"
                className="table-picker-search"
                placeholder="Search tables..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
              <button type="button" className="table-picker-btn" onClick={toggleAll}>
                {selectedTables.length >= tables.length ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <p className="table-picker-hint">Type to search (max 500 shown). Descriptions from DD02T. Schema: {schema}</p>
            <div className="table-picker-list-wrap">
              {loading ? (
                <p className="table-picker-message">Loading...</p>
              ) : (
                <ul className="table-picker-list">
                  {tables.map((t) => (
                    <li key={t.name}>
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedTables.includes(t.name)}
                          onChange={() => toggle(t.name)}
                        />
                        <span className="table-picker-table-name">{t.name}</span>
                        {t.description && <span className="table-picker-table-desc">{t.description}</span>}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {!loading && tables.length === 0 && schema && (
                <p className="table-picker-message">No tables found. Try a different search.</p>
              )}
            </div>
            <div className="table-picker-footer">
              <span className="table-picker-count">{selectedTables.length} selected</span>
              <button type="button" className="table-picker-btn table-picker-done" onClick={onClose}>Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
