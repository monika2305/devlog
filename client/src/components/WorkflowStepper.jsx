import { STATUS_LABEL } from '../utils/labels';
import Icon from './Icon';

const STEPS = ['open', 'in-progress', 'resolved', 'closed'];

const ACTION_LABEL = {
  'open->in-progress': 'Start progress',
  'in-progress->resolved': 'Resolve',
  'in-progress->open': 'Stop progress',
  'resolved->closed': 'Close',
  'resolved->in-progress': 'Reopen',
  'closed->open': 'Reopen',
};

const ACTION_ICON = {
  'in-progress': 'circleDot',
  resolved: 'checkCircle',
  closed: 'check',
  open: 'rotate',
};

/**
 * Shows where the issue is in the workflow, and offers only the moves the
 * API allows next (it sends `allowedNextStatuses`, so the UI never guesses).
 */
export default function WorkflowStepper({ status, allowed, onMove, disabled }) {
  const currentIndex = STEPS.indexOf(status);

  return (
    <div className="card workflow">
      <ol className="stepper">
        {STEPS.map((step, i) => {
          const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'todo';
          return (
            <li key={step} className={`step step-${state}`}>
              <span className="step-dot">{state === 'done' ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}</span>
              <span className="step-label">{STATUS_LABEL[step]}</span>
            </li>
          );
        })}
      </ol>
      <div className="workflow-actions">
        <span className="muted small">Next:</span>
        {allowed.map((next) => {
          const key = `${status}->${next}`;
          const primary = STEPS.indexOf(next) > currentIndex;
          return (
            <button
              key={next}
              type="button"
              className={`btn btn-small ${primary ? 'btn-primary' : ''}`}
              disabled={disabled}
              onClick={() => onMove(next)}
            >
              <Icon name={ACTION_ICON[next]} size={14} /> {ACTION_LABEL[key] || STATUS_LABEL[next]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
