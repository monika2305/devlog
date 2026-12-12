import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Field } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { passwordStrength, validateLogin, validateRegister } from '../utils/validate';

/** Shared form logic for login and register. */
function useAuthForm(initial, validator, action) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [field]: value }));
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

function PasswordToggle({ shown, onToggle }) {
  return (
    <button type="button" className="icon-btn" onClick={onToggle} aria-label={shown ? 'Hide password' : 'Show password'}>
      <Icon name={shown ? 'eyeOff' : 'eye'} size={17} />
    </button>
  );
}

/** Two-panel layout: brand story on the left, form on the right. */
function AuthLayout({ children }) {
  return (
    <div className="auth-layout">
      <section className="auth-brand">
        <div className="brand brand-light">
          <span className="brand-mark">
            <Icon name="bug" size={18} />
          </span>
          DevLog
        </div>
        <div className="auth-pitch">
          <h2>Stop losing bugs in group chats.</h2>
          <p>One place for your team to report, assign and close issues, with nothing to set up.</p>
          <ul>
            <li><Icon name="copy" size={16} /> Warns you before you report a duplicate</li>
            <li><Icon name="activity" size={16} /> Full history of who changed what</li>
            <li><Icon name="checkCircle" size={16} /> Clear workflow from open to closed</li>
          </ul>
        </div>
        <p className="auth-foot">Built for student and small dev teams.</p>
      </section>
      <section className="auth-form-side">{children}</section>
    </div>
  );
}

export function LoginPage() {
  const { user, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const f = useAuthForm({ email: '', password: '', remember: false }, validateLogin, login);
  if (user) return <Navigate to="/" replace />;

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={f.submit} noValidate>
        <h1 className="underlined">Log in</h1>
        <p className="muted">Welcome back. Pick up where your team left off.</p>
        {f.expired && !f.formError && <div className="banner">Your session ended. Please log in again.</div>}
        {f.formError && <div className="banner banner-error" role="alert">{f.formError}</div>}

        <Field label="Email" htmlFor="email" icon="mail" error={f.errors.email}>
          <input id="email" type="email" placeholder="you@college.edu" autoComplete="email" value={f.values.email} onChange={f.set('email')} autoFocus />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          icon="lock"
          error={f.errors.password}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
        >
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Your password"
            autoComplete="current-password"
            value={f.values.password}
            onChange={f.set('password')}
          />
        </Field>

        <label className="checkbox">
          <input type="checkbox" checked={f.values.remember} onChange={f.set('remember')} />
          Remember me on this device
        </label>

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={f.busy}>
          {f.busy ? 'Logging in…' : 'Log in'}
        </button>
        <p className="muted center">
          Don&apos;t have an account? <Link to="/register">Sign up now</Link>
        </p>
        <div className="demo-hint">
          <Icon name="sparkles" size={14} /> Demo: <code>monika@devlog.dev</code> / <code>Password123</code>
        </div>
      </form>
    </AuthLayout>
  );
}

const STRENGTH = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

export function RegisterPage() {
  const { user, register } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  // confirmPassword is checked in the browser only; the API never receives it.
  const f = useAuthForm(
    { name: '', email: '', password: '', confirmPassword: '' },
    validateRegister,
    ({ name, email, password }) => register({ name, email, password })
  );
  if (user) return <Navigate to="/" replace />;
  const strength = passwordStrength(f.values.password);

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={f.submit} noValidate>
        <h1 className="underlined">Create your account</h1>
        <p className="muted">Free, no setup. Start tracking bugs in a minute.</p>
        {f.formError && <div className="banner banner-error" role="alert">{f.formError}</div>}

        <Field label="Name" htmlFor="name" icon="user" error={f.errors.name}>
          <input id="name" placeholder="Your name" autoComplete="name" value={f.values.name} onChange={f.set('name')} autoFocus />
        </Field>
        <Field label="Email" htmlFor="email" icon="mail" error={f.errors.email}>
          <input id="email" type="email" placeholder="you@college.edu" autoComplete="email" value={f.values.email} onChange={f.set('email')} />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          icon="lock"
          error={f.errors.password}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
        >
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="At least 8 characters, with a number"
            autoComplete="new-password"
            value={f.values.password}
            onChange={f.set('password')}
          />
        </Field>
        {f.values.password && (
          <div className={`strength strength-${strength}`} aria-live="polite">
            <span className="strength-bar"><i /><i /><i /><i /></span>
            <span className="small muted">{STRENGTH[strength]}</span>
          </div>
        )}
        <Field label="Confirm password" htmlFor="confirmPassword" icon="lock" error={f.errors.confirmPassword}>
          <input
            id="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            placeholder="Type it again"
            autoComplete="new-password"
            value={f.values.confirmPassword}
            onChange={f.set('confirmPassword')}
          />
        </Field>

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={f.busy}>
          {f.busy ? 'Creating account…' : 'Register now'}
        </button>
        <p className="muted center">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
