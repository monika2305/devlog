import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { issueApi, projectApi } from '../api';
import IssueForm from '../components/IssueForm';
import ProjectHeader from '../components/ProjectHeader';
import { ErrorBanner, Spinner } from '../components/ui';
import { getErrorMessage, getFieldErrors } from '../utils/errors';

export default function NewIssuePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    projectApi.get(projectId).then(setProject).catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);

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

  if (!project) return error ? <div className="page"><ErrorBanner message={error} /></div> : <Spinner />;

  return (
    <div className="page narrow">
      <ProjectHeader project={project} />
      <h2>Report a bug</h2>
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
