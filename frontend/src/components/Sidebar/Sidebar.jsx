import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  FiSettings,
  FiDatabase,
  FiFilter,
  FiEye,
  FiFileText,
  FiFilePlus,
  FiShield,
  FiHelpCircle,
  FiChevronRight,
  FiTruck,
  FiLink,
  FiGitBranch,
} from 'react-icons/fi'
import './Sidebar.css'

const reportManagementItems = [
  { to: '/report-builder', label: 'Report Builder' },
  { to: '/report-viewer', label: 'Report Viewer' },
  { to: '/favorite-reports', label: 'Favorite Reports' },
]

const securityItems = [
  { to: '/data-access-groups', label: 'Data Access Groups' },
  { to: '/audit-management', label: 'Audit Management' },
]

const settingsItems = [
  { to: '/settings-system', label: 'System' },
  { to: '/settings-users', label: 'Users' },
  { to: '/settings-roles', label: 'Roles' },
  { to: '/database-migration', label: 'Database Migration' },
]

export default function Sidebar() {
  const [migrationOpen, setMigrationOpen] = useState(true)
  const [schemaOpen, setSchemaOpen] = useState(true)
  const [reportOpen, setReportOpen] = useState(true)
  const [securityOpen, setSecurityOpen] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(true)

  return (
    <nav className="sidebar">
      <ul className="sidebar-list">
        <li className="sidebar-section">
          <button
            type="button"
            className="sidebar-category"
            onClick={() => setMigrationOpen((o) => !o)}
            aria-expanded={migrationOpen}
          >
            <FiChevronRight className={`sidebar-chevron ${migrationOpen ? 'expanded' : ''}`} />
            <FiTruck className="sidebar-icon" />
            Migration Tasks
          </button>
          <ul className={`sidebar-sublist ${migrationOpen ? 'expanded' : ''}`}>
            <li className="sidebar-subsection">
              <button
                type="button"
                className="sidebar-subcategory"
                onClick={() => setSchemaOpen((o) => !o)}
                aria-expanded={schemaOpen}
              >
                <FiChevronRight className={`sidebar-chevron small ${schemaOpen ? 'expanded' : ''}`} />
                <FiGitBranch className="sidebar-icon" />
                Schema Conversion Service
              </button>
              <ul className={`sidebar-sublist level-2 ${schemaOpen ? 'expanded' : ''}`} />
            </li>
            <li>
              <NavLink to="/data-migration-service" className={({ isActive }) => `sidebar-link sub ${isActive ? 'active' : ''}`}>
                <FiTruck className="sidebar-icon" />
                <span>Data Migration Service</span>
              </NavLink>
            </li>
            <li>
              <NavLink to="/database-connections" className={({ isActive }) => `sidebar-link sub ${isActive ? 'active' : ''}`}>
                <FiLink className="sidebar-icon" />
                <span>Database Connections</span>
              </NavLink>
            </li>
          </ul>
        </li>
        <li>
          <NavLink to="/select-system" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FiSettings className="sidebar-icon" />
            <span>System Selection</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/sql-analysis" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FiDatabase className="sidebar-icon" />
            <span>SQL Analysis</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/data-filter-builder" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FiFilter className="sidebar-icon" />
            <span>Data Filter Builder</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/data-filter-viewer" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FiEye className="sidebar-icon" />
            <span>Data Filter Viewer</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/document-viewer" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FiFileText className="sidebar-icon" />
            <span>Document Viewer</span>
          </NavLink>
        </li>

        <li className="sidebar-section">
          <button
            type="button"
            className="sidebar-category"
            onClick={() => setReportOpen((o) => !o)}
            aria-expanded={reportOpen}
          >
            <FiChevronRight className={`sidebar-chevron ${reportOpen ? 'expanded' : ''}`} />
            <FiFilePlus className="sidebar-icon" />
            Report Management
          </button>
          <ul className={`sidebar-sublist ${reportOpen ? 'expanded' : ''}`}>
            {reportManagementItems.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} className={({ isActive }) => `sidebar-link sub ${isActive ? 'active' : ''}`}>
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </li>

        <li className="sidebar-section">
          <button
            type="button"
            className="sidebar-category"
            onClick={() => setSecurityOpen((o) => !o)}
            aria-expanded={securityOpen}
          >
            <FiChevronRight className={`sidebar-chevron ${securityOpen ? 'expanded' : ''}`} />
            <FiShield className="sidebar-icon" />
            Security & Governance
          </button>
          <ul className={`sidebar-sublist ${securityOpen ? 'expanded' : ''}`}>
            {securityItems.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} className={({ isActive }) => `sidebar-link sub ${isActive ? 'active' : ''}`}>
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </li>

        <li className="sidebar-section">
          <button
            type="button"
            className="sidebar-category"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-expanded={settingsOpen}
          >
            <FiChevronRight className={`sidebar-chevron ${settingsOpen ? 'expanded' : ''}`} />
            <FiSettings className="sidebar-icon" />
            Settings
          </button>
          <ul className={`sidebar-sublist ${settingsOpen ? 'expanded' : ''}`}>
            {settingsItems.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} className={({ isActive }) => `sidebar-link sub ${isActive ? 'active' : ''}`}>
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </li>

        <li>
          <NavLink to="/help" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <FiHelpCircle className="sidebar-icon" />
            <span>Help</span>
          </NavLink>
        </li>
      </ul>
    </nav>
  )
}
