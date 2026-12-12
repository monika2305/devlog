import { Link, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import ProtectedRoute from './components/ProtectedRoute';
import { EmptyState } from './components/ui';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import AnalyticsPage from './pages/AnalyticsPage';
import BoardPage from './pages/BoardPage';
import DashboardPage from './pages/DashboardPage';
import DuplicateDetectivePage from './pages/DuplicateDetectivePage';
import IssueDetailPage from './pages/IssueDetailPage';
import IssuesPage from './pages/IssuesPage';
import MembersPage from './pages/MembersPage';
import NewIssuePage from './pages/NewIssuePage';
import ProjectsPage from './pages/ProjectsPage';
import TeamPulsePage from './pages/TeamPulsePage';
import TimeMachinePage from './pages/TimeMachinePage';

function NotFound() {
  return (
    <div className="page">
      <EmptyState icon="search" title="Page not found">
        <Link to="/" className="btn">Back to projects</Link>
      </EmptyState>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<DashboardPage />} />
          <Route path="/projects/:projectId/issues" element={<IssuesPage />} />
          <Route path="/projects/:projectId/issues/new" element={<NewIssuePage />} />
          <Route path="/projects/:projectId/board" element={<BoardPage />} />
          <Route path="/projects/:projectId/analytics" element={<AnalyticsPage />} />
          <Route path="/projects/:projectId/duplicates" element={<DuplicateDetectivePage />} />
          <Route path="/projects/:projectId/time-machine" element={<TimeMachinePage />} />
          <Route path="/projects/:projectId/pulse" element={<TeamPulsePage />} />
          <Route path="/projects/:projectId/members" element={<MembersPage />} />
          <Route path="/issues/:issueId" element={<IssueDetailPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
