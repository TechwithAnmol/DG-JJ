import { Routes, Route, Navigate } from 'react-router-dom'
import { SelectedSystemProvider } from './context/SelectedSystemContext'
import Layout from './components/Layout/Layout'
import Home from './pages/Home'
import Placeholder from './pages/Placeholder'
import SelectSystem from './pages/SelectSystem'
import SqlAnalysis from './pages/SqlAnalysis'
import ReportViewer from './pages/ReportViewer'
import Forms from './pages/Forms'

function App() {
  return (
    <SelectedSystemProvider>
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/connect-source" element={<Placeholder />} />
        <Route path="/connect-target" element={<Placeholder />} />
        <Route path="/run-sct" element={<Placeholder />} />
        <Route path="/data-migration-service" element={<Placeholder />} />
        <Route path="/database-connections" element={<Placeholder />} />
        <Route path="/select-system" element={<SelectSystem />} />
        <Route path="/sql-analysis" element={<SqlAnalysis />} />
        <Route path="/data-filter-builder" element={<Placeholder />} />
        <Route path="/report-builder" element={<Forms />} />
        <Route path="/report-viewer" element={<ReportViewer />} />
        <Route path="/favorite-reports" element={<Placeholder />} />
        <Route path="/data-filter-viewer" element={<Placeholder />} />
        <Route path="/document-viewer" element={<Placeholder />} />
        <Route path="/data-access-groups" element={<Placeholder />} />
        <Route path="/audit-management" element={<Placeholder />} />
        <Route path="/settings-system" element={<Placeholder />} />
        <Route path="/settings-users" element={<Placeholder />} />
        <Route path="/settings-roles" element={<Placeholder />} />
        <Route path="/database-migration" element={<Placeholder />} />
        <Route path="/help" element={<Placeholder />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
    </SelectedSystemProvider>
  )
}

export default App
