import { useEffect, useState } from 'react';
import { issueApi } from '../api';
import useDebounce from '../hooks/useDebounce';
import { PRIORITIES, PRIORITY_LABEL } from '../utils/labels';
import { validateIssue } from '../utils/validate';
import DuplicateWarning from './DuplicateWarning';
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
};

/**
 * Create/edit form for an issue. When `checkDuplicates` is on, it looks for
 * similar open issues 400 ms after the user stops typing the title.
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
  const [values, setValues] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [matches, setMatches] = useState([]);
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

  const handleSubmit = (e) => {
    e.preventDefault();
    const clientErrors = validateIssue(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    onSubmit({ ...values, title: values.title.trim(), assignee: values.assignee || null });
  };

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <Field label="Title *" htmlFor="title" error={errors.title}>
        <input id="title" value={values.title} onChange={set('title')} maxLength={150} autoFocus placeholder="e.g. Login button not responding" />
      </Field>
      <DuplicateWarning matches={matches} />

      <div className="grid-2">
        <Field label="Priority" htmlFor="priority" error={errors.priority}>
          <select id="priority" value={values.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assignee" htmlFor="assignee" error={errors.assignee}>
          <select id="assignee" value={values.assignee || ''} onChange={set('assignee')}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Description" htmlFor="description" error={errors.description}>
        <textarea id="description" rows={3} value={values.description} onChange={set('description')} />
      </Field>
      <Field label="Steps to reproduce" htmlFor="steps" error={errors.stepsToReproduce} hint="Numbered steps help others see the bug quickly.">
        <textarea id="steps" rows={3} value={values.stepsToReproduce} onChange={set('stepsToReproduce')} placeholder={'1. Go to…\n2. Click…\n3. See error'} />
      </Field>
      <div className="grid-2">
        <Field label="Expected behaviour" htmlFor="expected" error={errors.expectedBehavior}>
          <textarea id="expected" rows={2} value={values.expectedBehavior} onChange={set('expectedBehavior')} />
        </Field>
        <Field label="Actual behaviour" htmlFor="actual" error={errors.actualBehavior}>
          <textarea id="actual" rows={2} value={values.actualBehavior} onChange={set('actualBehavior')} />
        </Field>
      </div>
      <div className="grid-2">
        <Field label="Environment" htmlFor="environment" error={errors.environment} hint="Browser, OS, device">
          <input id="environment" value={values.environment} onChange={set('environment')} placeholder="Chrome 131, Windows 11" />
        </Field>
        <Field label="Linked PR / commit" htmlFor="linkedUrl" error={errors.linkedUrl}>
          <input id="linkedUrl" value={values.linkedUrl} onChange={set('linkedUrl')} placeholder="https://github.com/…" />
        </Field>
      </div>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : matches.length ? `${submitLabel} anyway` : submitLabel}
        </button>
      </div>
    </form>
  );
}
