import { useParams } from 'react-router-dom';
import MembersPanel from '../components/MembersPanel';
import PageHeader from '../components/PageHeader';
import { ErrorBanner, Spinner } from '../components/ui';
import useProject from '../hooks/useProject';

export default function MembersPage() {
  const { projectId } = useParams();
  const { project, error, reload, setProject } = useProject(projectId);

  if (error) return <div className="page"><ErrorBanner message={error} onRetry={reload} /></div>;
  if (!project) return <Spinner />;

  return (
    <div className="page narrow">
      <PageHeader
        eyebrow={project.name}
        title="Members"
        subtitle={project.isOwner ? 'Add teammates by email. Only members can see this project.' : 'People who can see and work on this project.'}
      />
      <MembersPanel project={project} onChange={setProject} />
    </div>
  );
}
