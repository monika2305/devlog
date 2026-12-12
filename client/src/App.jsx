import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { EmptyState } from './components/ui';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import IssueDetailPage from './pages/IssueDetailPage';
import IssuesPage from './pages/IssuesPage';
import NewIssuePage from './pages/NewIssuePage';
import ProjectsPage from './pages/ProjectsPage';

function NotFound() {
  return (
    <div className="page">
      <EmptyState title="Page not found">
        <Link to="/" className="btn">Back to projects</Link>
      </EmptyState>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<ProjectsPage />} />
            <Route path="/projects/:projectId" element={<DashboardPage />} />
            <Route path="/projects/:projectId/issues" element={<IssuesPage />} />
            <Route path="/projects/:projectId/issues/new" element={<NewIssuePage />} />
            <Route path="/issues/:issueId" element={<IssueDetailPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
