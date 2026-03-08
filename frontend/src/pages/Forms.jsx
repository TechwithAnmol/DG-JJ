import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useSelectedSystem } from '../context/SelectedSystemContext'
import { FiSearch, FiChevronRight, FiPlus, FiTrash2, FiSettings, FiCopy, FiX, FiLayers, FiLink } from 'react-icons/fi'
import TablePickerModal from '../components/TablePickerModal/TablePickerModal'
import './Forms.css'

const PLACEHOLDER_FORMS = [
  { id: '1', name: 'Test_02', description: 'using mara and makt', date: 'Feb 15, 2026, 12:30:25 AM', system: 'KKR', tables: ['BKPF', 'SKB1', 'v_fbl3n_idx'] },
  { id: '2', name: 'Alan - NSP GL Acct. Items View', description: 'Alan - NSP GL Acct. Items View', date: 'Feb 15, 2026, 12:30:25 AM', system: 'KKR', tables: ['BKPF', 'SKB1', 'v_fbl3n_idx'] },
  { id: '3', name: 'SampleReport 20260210', description: '', date: 'Feb 10, 2026', system: 'KKR', tables: ['BKPF'] },
]

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export default function Forms() {
  const { selectedSystem } = useSelectedSystem()
  const [search, setSearch] = useState('')
  const [builderOpen, setBuilderOpen] = useState(false)
  const [selectedForm, setSelectedForm] = useState(null)
  const [activeTab, setActiveTab] = useState('information')
  const [relationshipSubTab, setRelationshipSubTab] = useState('columns')
  const [selectedTableForColumns, setSelectedTableForColumns] = useState(null)
  const [formName, setFormName] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formSystem, setFormSystem] = useState('')
  const [formTables, setFormTables] = useState([])
  const [forms, setForms] = useState([])
  const [checkedIds, setCheckedIds] = useState(new Set())
  const [tablePickerOpen, setTablePickerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [relationshipColumns, setRelationshipColumns] = useState([])
  const [relationshipColumnsLoading, setRelationshipColumnsLoading] = useState(false)
  const [formVersion, setFormVersion] = useState('1')
  const [columnConfig, setColumnConfig] = useState({})
  const [joins, setJoins] = useState([])
  const [tableColumnsCache, setTableColumnsCache] = useState({})
  const [reportSavedPopup, setReportSavedPopup] = useState(false)
  const [saveError, setSaveError] = useState(null)

  const systemLabel = selectedSystem || 'KKR'
  const schemaForApi = selectedSystem || formSystem
  const searchLower = search.trim().toLowerCase()
  const filteredForms = searchLower
    ? forms.filter((f) =>
        (f.name && f.name.toLowerCase().includes(searchLower)) ||
        (f.description && String(f.description).toLowerCase().includes(searchLower))
      )
    : forms

  useEffect(() => {
    fetch(`${API_BASE}/api/reports`)
      .then((res) => res.json())
      .then((data) => setForms(Array.isArray(data) ? data : []))
      .catch(() => setForms([]))
  }, [])

  const toggleCheck = (id, e) => {
    e?.stopPropagation()
    const sid = String(id)
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (next.has(sid)) next.delete(sid)
      else next.add(sid)
      return next
    })
  }

  const toggleCheckAll = () => {
    const visibleIds = filteredForms.map((f) => String(f.id))
    const allVisibleChecked = visibleIds.length > 0 && visibleIds.every((sid) => checkedIds.has(sid))
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (allVisibleChecked) visibleIds.forEach((sid) => next.delete(sid))
      else visibleIds.forEach((sid) => next.add(sid))
      return next
    })
  }

  const deleteSelectedReports = () => {
    const toDelete = new Set(checkedIds)
    if (toDelete.size === 0) return
    const ids = Array.from(toDelete).map((id) => parseInt(String(id), 10)).filter((n) => !Number.isNaN(n))
    if (ids.length === 0) return
    fetch(`${API_BASE}/api/reports/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText)
        return res.json()
      })
      .then((data) => {
        if (data.error) throw new Error(data.error)
        if (selectedForm && toDelete.has(String(selectedForm.id))) {
          setSelectedForm(null)
          setFormName('')
          setFormDescription('')
          setFormSystem(systemLabel)
          setFormTables([])
          setColumnConfig({})
          setJoins([])
        }
        setCheckedIds(new Set())
        return fetch(`${API_BASE}/api/reports`)
      })
      .then((res) => res.json())
      .then((data) => setForms(Array.isArray(data) ? data : []))
      .catch((err) => console.error('Delete reports failed:', err))
  }

  const openBuilder = () => {
    setBuilderOpen(true)
    setFormName('')
    setFormDescription('')
    setFormVersion('1')
    setFormSystem(systemLabel)
    setFormTables([])
    setColumnConfig({})
    setJoins([])
    setSelectedForm(null)
    setActiveTab('information')
    setSaveError(null)
  }

  const closeBuilder = () => {
    setBuilderOpen(false)
    setSelectedForm(null)
  }

  const loadFormIntoSidebar = (form) => {
    setFormName(form.name)
    setFormDescription(form.description || '')
    setFormVersion(form.version || '1')
    setFormSystem(form.system || systemLabel)
    setFormTables(form.tables ? [...form.tables] : [])
    setColumnConfig(form.columns && typeof form.columns === 'object' ? form.columns : {})
    setJoins(Array.isArray(form.joins) ? form.joins : [])
    setSelectedForm(form)
  }

  const getColumnConfig = (tableName, columnName) => {
    const t = columnConfig[tableName] || {}
    const c = t[columnName]
    return c && typeof c === 'object'
      ? { display: !!c.display, filter: !!c.filter, filterValue: c.filterValue != null ? String(c.filterValue) : '' }
      : { display: false, filter: false, filterValue: '' }
  }

  const setColumnConfigField = (tableName, columnName, field, value) => {
    setColumnConfig((prev) => {
      const table = { ...(prev[tableName] || {}) }
      const cur = table[columnName] || { display: false, filter: false, filterValue: '' }
      table[columnName] = { ...cur, [field]: value }
      return { ...prev, [tableName]: table }
    })
  }

  const addJoin = () => {
    setJoins((prev) => [...prev, { joinType: 'inner', table1: '', column1: '', operator: '=', table2: '', column2: '' }])
  }

  const removeJoin = (index) => {
    setJoins((prev) => prev.filter((_, i) => i !== index))
  }

  const updateJoin = (index, field, value) => {
    setJoins((prev) => prev.map((j, i) => (i === index ? { ...j, [field]: value } : j)))
  }

  const saveReport = () => {
    if (!formName.trim()) {
      setSaveError('Name is required')
      return
    }
    setSaveError(null)
    fetch(`${API_BASE}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: formName.trim(),
        description: formDescription.trim(),
        version: formVersion.trim() || '1',
        system: formSystem.trim() || schemaForApi,
        tables: formTables,
        columns: columnConfig,
        joins,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        closeBuilder()
        setReportSavedPopup(true)
        setTimeout(() => setReportSavedPopup(false), 2500)
        return fetch(`${API_BASE}/api/reports`)
      })
      .then((res) => res.json())
      .then((data) => setForms(Array.isArray(data) ? data : []))
      .catch((err) => setSaveError(err.message || 'Save failed'))
  }

  const onRowClick = (form) => {
    setSelectedForm(form)
    if (!builderOpen) setBuilderOpen(true)
    loadFormIntoSidebar(form)
  }

  const tableToShow = activeTab === 'relationship' && formTables.length
    ? (selectedTableForColumns || formTables[0])
    : null

  useEffect(() => {
    if (activeTab !== 'relationship' || !tableToShow || !schemaForApi) {
      setRelationshipColumns([])
      return
    }
    setRelationshipColumnsLoading(true)
    fetch(`${API_BASE}/api/table-columns?schema=${encodeURIComponent(schemaForApi)}&table=${encodeURIComponent(tableToShow)}`)
      .then((res) => res.json())
      .then((data) => {
        const arr = Array.isArray(data) ? data : []
        setRelationshipColumns(arr)
        setTableColumnsCache((prev) => ({ ...prev, [tableToShow]: arr }))
      })
      .catch(() => setRelationshipColumns([]))
      .finally(() => setRelationshipColumnsLoading(false))
  }, [activeTab, tableToShow, schemaForApi])

  useEffect(() => {
    if (activeTab !== 'relationship' || relationshipSubTab !== 'joininfo' || !schemaForApi || formTables.length === 0) return
    formTables.forEach((tbl) => {
      if (tableColumnsCache[tbl]) return
      fetch(`${API_BASE}/api/table-columns?schema=${encodeURIComponent(schemaForApi)}&table=${encodeURIComponent(tbl)}&skip_descriptions=1`)
        .then((res) => res.json())
        .then((data) => {
          setTableColumnsCache((prev) => ({ ...prev, [tbl]: Array.isArray(data) ? data : [] }))
        })
        .catch(() => {})
    })
  }, [activeTab, relationshipSubTab, schemaForApi, formTables.join(',')])

  const removeTableChip = (t) => {
    setFormTables((prev) => prev.filter((x) => x !== t))
  }

  return (
    <div className={`forms-page ${builderOpen ? 'forms-page-split' : ''}`}>
      <div className="forms-list-panel">
        <h1 className="forms-title">Forms</h1>
        <div className="forms-toolbar">
          <div className="forms-search-wrap">
            <input
              type="text"
              className="forms-search"
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <FiSearch className="forms-search-icon" />
          </div>
          <select className="forms-dropdown" defaultValue="default">
            <option value="default">Default</option>
          </select>
          <button type="button" className="forms-toolbar-btn forms-toolbar-plus" onClick={openBuilder} title="Add form">
            <FiPlus />
          </button>
          <button
            type="button"
            className="forms-toolbar-btn"
            title="Delete selected"
            disabled={checkedIds.size === 0}
            onClick={deleteSelectedReports}
          >
            <FiTrash2 />
          </button>
          <button type="button" className="forms-toolbar-btn" title="Settings" onClick={() => setSettingsOpen(true)}>
            <FiSettings />
          </button>
        </div>
        <div className="forms-table-wrap">
          <table className="forms-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={filteredForms.length > 0 && filteredForms.every((f) => checkedIds.has(String(f.id)))}
                    onChange={toggleCheckAll}
                  />
                </th>
                <th>Name</th>
                <th>Description</th>
                <th>Date</th>
                <th>System</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredForms.map((f) => (
                <tr
                  key={f.id}
                  className={selectedForm?.id === f.id ? 'selected' : ''}
                  onClick={() => onRowClick(f)}
                >
                  <td><input type="checkbox" checked={checkedIds.has(String(f.id))} onChange={(e) => toggleCheck(f.id, e)} onClick={(e) => e.stopPropagation()} /></td>
                  <td>{f.name}</td>
                  <td>{f.description}</td>
                  <td>{f.date || '—'}</td>
                  <td>{f.system || '—'}</td>
                  <td><FiChevronRight className="forms-row-arrow" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {builderOpen && (
        <div className="forms-detail-panel">
          <div className="forms-report-builder-bar">
            <span className="forms-report-builder-bar-spacer" />
            <div className="forms-report-builder-window-btns">
              <button type="button" className="forms-window-btn" title="Restore" aria-label="Restore"><FiCopy /></button>
              <button type="button" className="forms-window-btn" title="Close" aria-label="Close" onClick={closeBuilder}><FiX /></button>
            </div>
          </div>
          <h1 className="forms-detail-title">Form:</h1>
          <div className="forms-tabs">
            <button
              type="button"
              className={`forms-tab ${activeTab === 'information' ? 'active' : ''}`}
              onClick={() => setActiveTab('information')}
            >
              FORM INFORMATION
            </button>
            <button
              type="button"
              className={`forms-tab ${activeTab === 'relationship' ? 'active' : ''}`}
              onClick={() => setActiveTab('relationship')}
            >
              RELATIONSHIP
            </button>
          </div>

          <div className="forms-tab-content">
            {activeTab === 'information' && (
              <div className="forms-section">
                <h2 className="forms-section-title">Form Information</h2>
                <div className="forms-form-fields">
                  <label className="forms-field">
                    <span className="forms-field-label">Name:</span>
                    <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} className="forms-input" />
                  </label>
                  <label className="forms-field">
                    <span className="forms-field-label">System:</span>
                    <input type="text" value={formSystem} onChange={(e) => setFormSystem(e.target.value)} className="forms-input" />
                  </label>
                  <label className="forms-field">
                    <span className="forms-field-label">Description:</span>
                    <textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} className="forms-textarea" rows={3} />
                  </label>
                  <label className="forms-field">
                    <span className="forms-field-label">Version:</span>
                    <input type="text" value={formVersion} onChange={(e) => setFormVersion(e.target.value)} className="forms-input" placeholder="e.g. 1" />
                  </label>
                  <label className="forms-field">
                    <span className="forms-field-label">Tables:</span>
                    <div className="forms-tables-input-wrap">
                      <input
                        type="text"
                        placeholder="Add tables..."
                        className="forms-input"
                        readOnly
                        value={formTables.length ? `${formTables.length} table(s) selected` : ''}
                      />
                      <button type="button" className="forms-tables-add-btn" title="Select tables" onClick={() => setTablePickerOpen(true)}>+</button>
                    </div>
                    {formTables.length > 0 && (
                      <div className="forms-chips">
                        {formTables.map((t) => (
                          <span key={t} className="forms-chip">
                            {t} <button type="button" className="forms-chip-remove" onClick={() => removeTableChip(t)} aria-label="Remove">×</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'relationship' && (
              <div className="forms-section forms-relationship-section">
                <h2 className="forms-section-title">Relationship</h2>
                <div className="forms-relationship-toolbar">
                  <div className="forms-relationship-btns">
                    <button
                      type="button"
                      className={`forms-rel-btn ${relationshipSubTab === 'columns' ? 'active' : ''}`}
                      onClick={() => setRelationshipSubTab('columns')}
                    >
                      <FiLayers className="forms-rel-btn-icon" /> Columns
                    </button>
                    <button
                      type="button"
                      className={`forms-rel-btn ${relationshipSubTab === 'joininfo' ? 'active' : ''}`}
                      onClick={() => setRelationshipSubTab('joininfo')}
                    >
                      <FiLink className="forms-rel-btn-icon" /> Join Info
                    </button>
                  </div>
                  <select className="forms-dropdown" defaultValue="default">
                    <option value="default">Default</option>
                  </select>
                </div>
                {formTables.length > 0 && (
                  <>
                    {relationshipSubTab === 'columns' && (
                      <>
                    <div className="forms-chips forms-chips-inline">
                      {formTables.map((t) => (
                        <span
                          key={t}
                          className={`forms-chip ${tableToShow === t ? 'selected' : ''}`}
                          onClick={() => setSelectedTableForColumns(t)}
                        >
                          {t}
                          <button type="button" className="forms-chip-remove" onClick={(e) => { e.stopPropagation(); removeTableChip(t); }} aria-label="Remove">×</button>
                        </span>
                      ))}
                    </div>
                    {tableToShow && (
                      <div className="forms-columns-table-wrap">
                        <h3 className="forms-columns-table-title">{tableToShow}</h3>
                        {relationshipColumnsLoading ? (
                          <p className="forms-columns-loading">Loading columns...</p>
                        ) : (
                          <table className="forms-columns-table">
                            <thead>
                              <tr>
                                <th>Technical Name</th>
                                <th>Description</th>
                                <th>Display</th>
                                <th>Filter</th>
                                <th>Filter Value</th>
                              </tr>
                            </thead>
                            <tbody>
                              {relationshipColumns.map((c) => {
                                const cfg = getColumnConfig(tableToShow, c.column_name)
                                return (
                                  <tr key={c.column_name}>
                                    <td>{c.column_name}</td>
                                    <td>{c.description || '—'}</td>
                                    <td>
                                      <input
                                        type="checkbox"
                                        checked={cfg.display}
                                        onChange={() => setColumnConfigField(tableToShow, c.column_name, 'display', !cfg.display)}
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="checkbox"
                                        checked={cfg.filter}
                                        onChange={() => setColumnConfigField(tableToShow, c.column_name, 'filter', !cfg.filter)}
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="text"
                                        className="forms-filter-value"
                                        value={cfg.filterValue}
                                        onChange={(e) => setColumnConfigField(tableToShow, c.column_name, 'filterValue', e.target.value)}
                                      />
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                      </>
                    )}
                    {relationshipSubTab === 'joininfo' && (
                      <div className="forms-join-section">
                        <button type="button" className="forms-add-join-btn" onClick={addJoin}>+ Add join condition</button>
                        {joins.map((j, idx) => (
                          <div key={idx} className="forms-join-row">
                            <select
                              value={j.joinType}
                              onChange={(e) => updateJoin(idx, 'joinType', e.target.value)}
                              className="forms-join-select"
                            >
                              <option value="inner">Inner</option>
                              <option value="left">Left</option>
                              <option value="right">Right</option>
                              <option value="outer">Outer</option>
                            </select>
                            <select
                              value={j.table1}
                              onChange={(e) => updateJoin(idx, 'table1', e.target.value)}
                              className="forms-join-select"
                            >
                              <option value="">Table 1</option>
                              {formTables.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                            <select
                              value={j.column1}
                              onChange={(e) => updateJoin(idx, 'column1', e.target.value)}
                              className="forms-join-select"
                            >
                              <option value="">Column</option>
                              {(tableColumnsCache[j.table1] || []).map((col) => (
                                <option key={col.column_name} value={col.column_name}>{col.column_name}</option>
                              ))}
                            </select>
                            <select
                              value={j.operator}
                              onChange={(e) => updateJoin(idx, 'operator', e.target.value)}
                              className="forms-join-select"
                            >
                              <option value="=">=</option>
                              <option value="<">&lt;</option>
                              <option value=">">&gt;</option>
                              <option value="<>">&lt;&gt;</option>
                            </select>
                            <select
                              value={j.table2}
                              onChange={(e) => updateJoin(idx, 'table2', e.target.value)}
                              className="forms-join-select"
                            >
                              <option value="">Table 2</option>
                              {formTables.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                            <select
                              value={j.column2}
                              onChange={(e) => updateJoin(idx, 'column2', e.target.value)}
                              className="forms-join-select"
                            >
                              <option value="">Column</option>
                              {(tableColumnsCache[j.table2] || []).map((col) => (
                                <option key={col.column_name} value={col.column_name}>{col.column_name}</option>
                              ))}
                            </select>
                            <button type="button" className="forms-remove-join-btn" onClick={() => removeJoin(idx)} title="Remove">×</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {formTables.length === 0 && (
                  <p className="forms-relationship-empty">Add tables in Form Information to configure relationships.</p>
                )}
                <div className="forms-detail-actions">
                  <button type="button" className="forms-edit-btn">Edit</button>
                </div>
              </div>
            )}
          </div>

          {saveError && <p className="forms-detail-error">{saveError}</p>}
          <div className="forms-footer-actions">
            <button type="button" className="forms-save-btn" onClick={saveReport}>Save</button>
            <button type="button" className="forms-cancel-btn" onClick={closeBuilder}>Cancel</button>
          </div>
        </div>
      )}

      {reportSavedPopup && (
        <div className="forms-toast-overlay">
          <div className="forms-toast">Report saved</div>
        </div>
      )}

      {tablePickerOpen && createPortal(
        <TablePickerModal
          open={true}
          onClose={() => setTablePickerOpen(false)}
          schema={selectedSystem || formSystem || ''}
          selectedTables={formTables}
          onSelect={(tables) => setFormTables(Array.isArray(tables) ? tables : [])}
        />,
        document.body
      )}

      {settingsOpen && (
        <div className="forms-settings-overlay" onClick={() => setSettingsOpen(false)}>
          <div className="forms-settings-modal" onClick={(e) => e.stopPropagation()}>
            <div className="forms-settings-header">
              <h3>Settings</h3>
              <button type="button" className="forms-settings-close" onClick={() => setSettingsOpen(false)}>×</button>
            </div>
            <div className="forms-settings-body">
              <p>Form list and report builder settings.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
