import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Field } from '../components/ui';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { validateLogin, validateRegister } from '../utils/validate';

/** Shared form logic for login and register. */
function useAuthForm(initial, validator, action) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const clientErrors = validator(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setBusy(true);
    try {
      await action(values);
      const next = params.get('next');
      navigate(next && next.startsWith('/') ? next : '/', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return { values, errors, formError, busy, set, submit, expired: params.get('expired') };
}

export function LoginPage() {
  const { user, login } = useAuth();
  const f = useAuthForm({ email: '', password: '' }, validateLogin, login);
  if (user) return <Navigate to="/" replace />;

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={f.submit} noValidate>
        <h1>Log in to DevLog</h1>
        <p className="muted">Track your team&apos;s bugs in one place.</p>
        {f.expired && !f.formError && <div className="banner">Your session ended. Please log in again.</div>}
        {f.formError && <div className="banner banner-error" role="alert">{f.formError}</div>}

        <Field label="Email" htmlFor="email" error={f.errors.email}>
          <input id="email" type="email" autoComplete="email" value={f.values.email} onChange={f.set('email')} autoFocus />
        </Field>
        <Field label="Password" htmlFor="password" error={f.errors.password}>
          <input id="password" type="password" autoComplete="current-password" value={f.values.password} onChange={f.set('password')} />
        </Field>

        <button type="submit" className="btn btn-primary btn-block" disabled={f.busy}>
          {f.busy ? 'Logging in…' : 'Log in'}
        </button>
        <p className="muted center">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const f = useAuthForm({ name: '', email: '', password: '' }, validateRegister, register);
  if (user) return <Navigate to="/" replace />;

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={f.submit} noValidate>
        <h1>Create your account</h1>
        <p className="muted">Free, no setup. Start tracking bugs in a minute.</p>
        {f.formError && <div className="banner banner-error" role="alert">{f.formError}</div>}

        <Field label="Name" htmlFor="name" error={f.errors.name}>
          <input id="name" autoComplete="name" value={f.values.name} onChange={f.set('name')} autoFocus />
        </Field>
        <Field label="Email" htmlFor="email" error={f.errors.email}>
          <input id="email" type="email" autoComplete="email" value={f.values.email} onChange={f.set('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={f.errors.password} hint="At least 8 characters, with a letter and a number">
          <input id="password" type="password" autoComplete="new-password" value={f.values.password} onChange={f.set('password')} />
        </Field>

        <button type="submit" className="btn btn-primary btn-block" disabled={f.busy}>
          {f.busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="muted center">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
