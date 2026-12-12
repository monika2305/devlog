import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { issueApi } from '../api';
import IssueForm from '../components/IssueForm';
import { ErrorBanner, Spinner } from '../components/ui';
import useProject from '../hooks/useProject';
import { getErrorMessage, getFieldErrors } from '../utils/errors';

export default function NewIssuePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { project, error: projectError } = useProject(projectId);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const submit = async (values) => {
    setSubmitting(true);
    setError('');
    try {
      const { issue } = await issueApi.create(projectId, values);
      navigate(`/issues/${issue._id}`);
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  if (projectError) return <div className="page"><ErrorBanner message={projectError} /></div>;
  if (!project) return <Spinner />;

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to={`/projects/${projectId}`}>{project.name}</Link>
        <span>/</span>
        <Link to={`/projects/${projectId}/issues`}>Issues</Link>
        <span>/</span>
        <span>Report bug</span>
      </nav>
      <ErrorBanner message={error} />
      <IssueForm
        projectId={projectId}
        members={project.members}
        serverErrors={fieldErrors}
        submitting={submitting}
        onSubmit={submit}
        onCancel={() => navigate(`/projects/${projectId}/issues`)}
      />
    </div>
  );
}
