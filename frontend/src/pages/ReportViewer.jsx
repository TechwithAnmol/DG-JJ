import { useState, useEffect } from 'react'
import { FiChevronUp, FiChevronDown } from 'react-icons/fi'
import { useSelectedSystem } from '../context/SelectedSystemContext'
import './ReportViewer.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const OPERATORS = ['=', '!=', '<', '>', '<=', '>=', 'Range', 'Contains']
const TAB_IDS = ['general_information', 'input_parameters', 'results', 'query']
const TAB_LABELS = ['General Information', 'Input Parameters', 'Results', 'Query']

function getFilterColumns(report) {
  const cols = []
  const tables = report?.tables || []
  const columnConfig = report?.columns || {}
  for (const table of tables) {
    const tabCols = columnConfig[table] || {}
    for (const col of Object.keys(tabCols)) {
      const cfg = tabCols[col]
      if (cfg && typeof cfg === 'object' && cfg.filter) {
        cols.push({ table, column: col })
      }
    }
  }
  return cols
}

export default function ReportViewer() {
  const { selectedSystem } = useSelectedSystem()
  const [reports, setReports] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)
  const [activeTab, setActiveTab] = useState('general_information')
  const [combineOperator, setCombineOperator] = useState('AND')
  const [filterOverrides, setFilterOverrides] = useState({})
  const [orderBy, setOrderBy] = useState(null)
  const [reportResult, setReportResult] = useState({ columns: [], rows: [], query: '', loading: false, error: null })

  const loadReports = () => {
    fetch(`${API_BASE}/api/reports`)
      .then((res) => res.json())
      .then(setReports)
      .catch(() => setReports([]))
  }

  useEffect(() => {
    loadReports()
  }, [])

  useEffect(() => {
    if (!selectedReport) return
    setFilterOverrides({})
    setOrderBy(null)
    setReportResult({ columns: [], rows: [], query: '', loading: false, error: null })
  }, [selectedReport?.id])

  const filterColumns = selectedReport ? getFilterColumns(selectedReport) : []

  const setFilterOverride = (key, field, value) => {
    setFilterOverrides((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || {}), [field]: value },
    }))
  }

  const runReport = () => {
    if (!selectedReport?.id) return
    const overrides = {}
    for (const { table, column } of filterColumns) {
      const key = `${table}.${column}`
      const o = filterOverrides[key] || {}
      const def = selectedReport.columns?.[table]?.[column]
      overrides[key] = {
        value: o.value !== undefined ? o.value : (def?.filterValue ?? ''),
        operator: o.operator || '=',
      }
    }
    const orderPayload = orderBy ? [orderBy] : []
    setReportResult((r) => ({ ...r, loading: true, error: null }))
    fetch(`${API_BASE}/api/run-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reportId: selectedReport.id,
        limit: 5,
        filterOverrides: overrides,
        orderBy: orderPayload,
        combineOperator,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setReportResult({
          columns: data.columns || [],
          rows: data.rows || [],
          query: data.query || '',
          loading: false,
          error: null,
        })
      })
      .catch((err) => setReportResult((r) => ({ ...r, loading: false, error: err.message })))
  }

  const toggleOrderDirection = () => {
    if (!orderBy) return
    setOrderBy((prev) => ({ ...prev, direction: prev.direction === 'asc' ? 'desc' : 'asc' }))
  }

  return (
    <div className={`report-viewer ${selectedReport ? 'report-viewer-split' : ''}`}>
      <div className="report-viewer-list-panel">
        <div className="report-viewer-list-header">
          <h2 className="report-viewer-title">Report Viewer</h2>
        </div>
        <ul className="report-viewer-list">
          {reports.length === 0 && <li className="report-viewer-list-empty">No reports yet.</li>}
          {reports.map((r) => (
            <li
              key={r.id}
              className={`report-viewer-list-item ${selectedReport?.id === r.id ? 'selected' : ''}`}
              onClick={() => setSelectedReport(r)}
            >
              <span className="report-viewer-item-name">{r.name}</span>
              {r.version && <span className="report-viewer-item-version">v{r.version}</span>}
            </li>
          ))}
        </ul>
      </div>

      {selectedReport && (
        <div className="report-viewer-result-panel">
          <div className="report-viewer-tabs">
            {TAB_LABELS.map((label, i) => (
              <button
                key={TAB_IDS[i]}
                type="button"
                className={`report-viewer-tab ${activeTab === TAB_IDS[i] ? 'active' : ''}`}
                onClick={() => setActiveTab(TAB_IDS[i])}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'general_information' && (
            <div className="report-viewer-tab-content">
              <div className="report-viewer-general-grid">
                <div className="report-viewer-general-row">
                  <span className="report-viewer-general-label">Name</span>
                  <span className="report-viewer-general-value">{selectedReport.name || '—'}</span>
                </div>
                <div className="report-viewer-general-row">
                  <span className="report-viewer-general-label">Description</span>
                  <span className="report-viewer-general-value">{selectedReport.description || '—'}</span>
                </div>
                <div className="report-viewer-general-row">
                  <span className="report-viewer-general-label">System</span>
                  <span className="report-viewer-general-value">{selectedReport.system || '—'}</span>
                </div>
                <div className="report-viewer-general-row">
                  <span className="report-viewer-general-label">Tables</span>
                  <span className="report-viewer-general-value">
                    {(selectedReport.tables || []).length ? (selectedReport.tables || []).join(', ') : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'input_parameters' && (
            <div className="report-viewer-tab-content">
              <div className="report-viewer-input-row report-viewer-input-header">
                <select
                  value={combineOperator}
                  onChange={(e) => setCombineOperator(e.target.value)}
                  className="report-viewer-combine-select"
                >
                  <option value="AND">AND</option>
                  <option value="OR">OR</option>
                </select>
              </div>
              {filterColumns.length === 0 ? (
                <p className="report-viewer-no-filters">No filter columns defined for this report.</p>
              ) : (
                <div className="report-viewer-input-table-wrap">
                  <table className="report-viewer-input-table">
                    <thead>
                      <tr>
                        <th>Table / Column</th>
                        <th>Operator</th>
                        <th>Order</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filterColumns.map(({ table, column }) => {
                        const key = `${table}.${column}`
                        const o = filterOverrides[key] || {}
                        const def = selectedReport.columns?.[table]?.[column]
                        const val = o.value !== undefined ? o.value : (def?.filterValue ?? '')
                        const op = o.operator || '='
                        const isOrderCol = orderBy?.table === table && orderBy?.column === column
                        return (
                          <tr key={key}>
                            <td>{table}.{column}</td>
                            <td>
                              <select
                                value={op}
                                onChange={(e) => setFilterOverride(key, 'operator', e.target.value)}
                                className="report-viewer-param-select"
                              >
                                {OPERATORS.map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="report-viewer-order-btn"
                                title={isOrderCol ? (orderBy.direction === 'asc' ? 'Ascending' : 'Descending') : 'Set order'}
                                onClick={() => {
                                  if (isOrderCol) toggleOrderDirection()
                                  else setOrderBy({ table, column, direction: 'asc' })
                                }}
                              >
                                {isOrderCol ? (orderBy.direction === 'asc' ? <FiChevronUp /> : <FiChevronDown />) : '—'}
                              </button>
                            </td>
                            <td>
                              <input
                                type="text"
                                value={val}
                                onChange={(e) => setFilterOverride(key, 'value', e.target.value)}
                                className="report-viewer-param-input"
                                placeholder="Value"
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'results' && (
            <div className="report-viewer-tab-content">
              <div className="report-viewer-result-header">
                <button
                  type="button"
                  className="report-viewer-run-btn"
                  onClick={runReport}
                  disabled={reportResult.loading}
                >
                  {reportResult.loading ? 'Running…' : 'Run report (top 5)'}
                </button>
              </div>
              {reportResult.error && <p className="report-viewer-result-error">{reportResult.error}</p>}
              {reportResult.columns.length > 0 && (
                <div className="report-viewer-result-table-wrap">
                  <table className="report-viewer-result-table">
                    <thead>
                      <tr>
                        {reportResult.columns.map((col) => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportResult.rows.map((row, i) => (
                        <tr key={i}>
                          {reportResult.columns.map((col, j) => (
                            <td key={j}>{row[j] != null ? String(row[j]) : ''}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'query' && (
            <div className="report-viewer-tab-content">
              <pre className="report-viewer-query-display">
                {reportResult.query || 'Run the report from the Results tab to see the query.'}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
