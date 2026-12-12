import { useEffect, useState } from 'react';
import { issueApi, projectApi } from '../api';
import useDebounce from '../hooks/useDebounce';
import { toDateInput } from '../utils/format';
import { LABELS, LABEL_TEXT, PRIORITIES, PRIORITY_LABEL } from '../utils/labels';
import { validateIssue } from '../utils/validate';
import DuplicateWarning from './DuplicateWarning';
import Icon from './Icon';
import { Field } from './ui';

// A stable default: a fresh {} on every render would re-run the effect below forever.
const NO_ERRORS = {};

const EMPTY = {
  title: '',
  description: '',
  stepsToReproduce: '',
  expectedBehavior: '',
  actualBehavior: '',
  environment: '',
  linkedUrl: '',
  priority: 'medium',
  assignee: '',
  dueDate: '',
  labels: [],
};

/** A labelled writing section in the main column (Summary, Steps, ...). */
function Section({ id, label, error, children }) {
  return (
    <div className={`doc-section ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

/**
 * Create/edit form for an issue, laid out like a document (inspired by
 * Atono): writing on the left, properties on the right. When
 * `checkDuplicates` is on, it looks for similar open issues 400 ms after
 * the user stops typing the title.
 */
export default function IssueForm({
  projectId,
  members = [],
  initial,
  excludeId,
  checkDuplicates = true,
  submitLabel = 'Create issue',
  serverErrors = NO_ERRORS,
  submitting = false,
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({ ...EMPTY, ...initial, dueDate: toDateInput(initial?.dueDate) });
  const [errors, setErrors] = useState({});
  const [matches, setMatches] = useState([]);
  const [suggestion, setSuggestion] = useState('');
  const debouncedTitle = useDebounce(values.title, 400);

  useEffect(() => {
    setErrors(serverErrors);
  }, [serverErrors]);

  useEffect(() => {
    if (!checkDuplicates || debouncedTitle.trim().length < 3) {
      setMatches([]);
      return undefined;
    }
    const controller = new AbortController();
    issueApi
      .similar(projectId, debouncedTitle, controller.signal, excludeId)
      .then(setMatches)
      .catch(() => {}); // The warning is a nice-to-have: never block the form on it.
    return () => controller.abort();
  }, [debouncedTitle, projectId, checkDuplicates, excludeId]);

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  /** Team Pulse: pick the least-loaded member. */
  const suggestAssignee = async () => {
    try {
      const pulse = await projectApi.pulse(projectId);
      if (!pulse.suggestion) return;
      setValues((v) => ({ ...v, assignee: String(pulse.suggestion.userId) }));
      setSuggestion(`${pulse.suggestion.name} ${pulse.suggestion.reason}`);
    } catch {
      setSuggestion('Could not load Team Pulse right now');
    }
  };

  const toggleLabel = (label) => {
    setValues((v) => ({
      ...v,
      labels: v.labels.includes(label) ? v.labels.filter((l) => l !== label) : [...v.labels, label],
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const clientErrors = validateIssue(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    onSubmit({ ...values, title: values.title.trim(), assignee: values.assignee || null, dueDate: values.dueDate || null });
  };

  return (
    <form className="issue-editor" onSubmit={handleSubmit} noValidate>
      <div className="card editor-main">
        <input
          id="title"
          className={`title-input ${errors.title ? 'invalid' : ''}`}
          aria-label="Issue title"
          placeholder="Enter title"
          value={values.title}
          onChange={set('title')}
          maxLength={150}
          autoFocus
        />
        {errors.title && <small className="field-error">{errors.title}</small>}
        <DuplicateWarning matches={matches} />

        <Section id="description" label="Summary" error={errors.description}>
          <textarea id="description" rows={3} placeholder="What is going wrong?" value={values.description} onChange={set('description')} />
        </Section>
        <Section id="steps" label="Reproduction steps" error={errors.stepsToReproduce}>
          <textarea id="steps" rows={4} placeholder={'1. Go to…\n2. Click…\n3. See error'} value={values.stepsToReproduce} onChange={set('stepsToReproduce')} />
        </Section>
        <div className="grid-2">
          <Section id="expected" label="Expected behaviour" error={errors.expectedBehavior}>
            <textarea id="expected" rows={3} placeholder="What should happen" value={values.expectedBehavior} onChange={set('expectedBehavior')} />
          </Section>
          <Section id="actual" label="Actual behaviour" error={errors.actualBehavior}>
            <textarea id="actual" rows={3} placeholder="What actually happens" value={values.actualBehavior} onChange={set('actualBehavior')} />
          </Section>
        </div>
      </div>

      <aside className="card editor-side">
        <h3>Properties</h3>
        <Field label="Priority" htmlFor="priority" icon="flag" error={errors.priority}>
          <select id="priority" value={values.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={
            <span className="label-row">
              Assignee
              <button type="button" className="link-btn suggest-btn" onClick={suggestAssignee} title="Pick the teammate with the lightest load (Team Pulse)">
                <Icon name="zap" size={12} /> Suggest
              </button>
            </span>
          }
          htmlFor="assignee"
          icon="user"
          error={errors.assignee}
          hint={suggestion || undefined}
        >
          <select id="assignee" value={values.assignee || ''} onChange={(e) => { setSuggestion(''); set('assignee')(e); }}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due date" htmlFor="dueDate" icon="calendar" error={errors.dueDate}>
          <input id="dueDate" type="date" value={values.dueDate} onChange={set('dueDate')} />
        </Field>
        <div className={`field ${errors.labels ? 'has-error' : ''}`}>
          <span className="field-label">Labels</span>
          <div className="label-picker" role="group" aria-label="Labels">
            {LABELS.map((l) => (
              <button
                key={l}
                type="button"
                className={`label-option label-${l} ${values.labels.includes(l) ? 'selected' : ''}`}
                aria-pressed={values.labels.includes(l)}
                onClick={() => toggleLabel(l)}
              >
                <span className="label-dot" />
                {LABEL_TEXT[l]}
              </button>
            ))}
          </div>
          {errors.labels && <small className="field-error">{errors.labels}</small>}
        </div>
        <Field label="Environment" htmlFor="environment" icon="monitor" error={errors.environment} hint="Browser, OS, device">
          <input id="environment" value={values.environment} onChange={set('environment')} placeholder="Chrome 131, Windows 11" />
        </Field>
        <Field label="Linked PR / commit" htmlFor="linkedUrl" icon="link" error={errors.linkedUrl}>
          <input id="linkedUrl" value={values.linkedUrl} onChange={set('linkedUrl')} placeholder="https://github.com/…" />
        </Field>

        <div className="editor-actions">
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            <Icon name={matches.length ? 'alert' : 'check'} size={16} />
            {submitting ? 'Saving…' : matches.length ? `${submitLabel} anyway` : submitLabel}
          </button>
          {onCancel && (
            <button type="button" className="btn btn-ghost btn-block" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </aside>
    </form>
  );
}
