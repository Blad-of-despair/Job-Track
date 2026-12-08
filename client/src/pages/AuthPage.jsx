import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { validateAuthForm } from '../utils/authValidation';
import './AuthPage.css';

function BrandMark() {
  return (
    <span className="auth-brand__mark" aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <rect x="1" y="1" width="38" height="38" rx="13" fill="currentColor" />
        <path
          d="M12 28V12h3.2l9.6 10.1V12H28v16h-3.1l-9.7-10.2V28H12Z"
          fill="white"
        />
      </svg>
    </span>
  );
}

export default function AuthPage() {
  const { signin, signup } = useAuth();
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isSignUp = mode === 'signup';

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setFieldErrors({});
    setServerError('');
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (serverError) {
      setServerError('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    const { valid, errors } = validateAuthForm(mode, form);
    if (!valid) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (isSignUp) {
        await signup({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
      } else {
        await signin({
          email: form.email.trim(),
          password: form.password,
        });
      }
    } catch (error) {
      if (Array.isArray(error.issues) && error.issues.length > 0) {
        const nextErrors = {};
        for (const issue of error.issues) {
          if (issue.field && issue.message) {
            nextErrors[issue.field] = issue.message;
          }
        }
        if (Object.keys(nextErrors).length > 0) {
          setFieldErrors(nextErrors);
        }
      }
      setServerError(error.message || 'Unable to complete request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-layout">
        <section className="auth-intro" aria-label="About JobTrack">
          <div className="auth-brand">
            <BrandMark />
            <div className="auth-brand__copy">
              <span className="auth-brand__title">JobTrack</span>
              <span className="auth-brand__tagline">Make the next move.</span>
            </div>
          </div>

          <h1 className="auth-intro__headline">
            Keep every application in clear view.
          </h1>
          <p className="auth-intro__lead">
            Organize roles, interview progress, and offers in a focused workspace tied privately to your account.
          </p>

          <ol className="auth-highlights">
            <li className="auth-highlight">
              <span className="auth-highlight__index">01</span>
              <div className="auth-highlight__body">
                <h2 className="auth-highlight__title">Private workspace</h2>
                <p className="auth-highlight__text">
                  Every saved application belongs strictly to your signed-in account.
                </p>
              </div>
            </li>
            <li className="auth-highlight">
              <span className="auth-highlight__index">02</span>
              <div className="auth-highlight__body">
                <h2 className="auth-highlight__title">Clear pipeline stages</h2>
                <p className="auth-highlight__text">
                  Track Applied, Interviewing, Offer, and Rejected counts at a glance.
                </p>
              </div>
            </li>
            <li className="auth-highlight">
              <span className="auth-highlight__index">03</span>
              <div className="auth-highlight__body">
                <h2 className="auth-highlight__title">Fast filtering and updates</h2>
                <p className="auth-highlight__text">
                  Search companies, narrow by date range, and update statuses without friction.
                </p>
              </div>
            </li>
          </ol>
        </section>

        <main className="auth-card" id="main-content">
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignUp}
              className={`auth-tabs__btn ${!isSignUp ? 'auth-tabs__btn--active' : ''}`}
              onClick={() => switchMode('signin')}
              disabled={submitting}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignUp}
              className={`auth-tabs__btn ${isSignUp ? 'auth-tabs__btn--active' : ''}`}
              onClick={() => switchMode('signup')}
              disabled={submitting}
            >
              Sign up
            </button>
          </div>

          <div className="auth-card__header">
            <h2 className="auth-card__title">
              {isSignUp ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="auth-card__subtitle">
              {isSignUp
                ? 'Start tracking your job applications in one calm place.'
                : 'Sign in with your email and password to open your tracker.'}
            </p>
          </div>

          {serverError && (
            <div className="auth-alert" role="alert">
              {serverError}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {isSignUp && (
              <div className={`auth-field ${fieldErrors.name ? 'auth-field--error' : ''}`}>
                <label className="auth-field__label" htmlFor="auth-name">
                  Full name
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  className="auth-field__input"
                  value={form.name}
                  onChange={handleChange('name')}
                  placeholder="Alex Rivera"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                  disabled={submitting}
                />
                {fieldErrors.name && (
                  <span id="auth-name-error" className="auth-field__error">
                    {fieldErrors.name}
                  </span>
                )}
              </div>
            )}

            <div className={`auth-field ${fieldErrors.email ? 'auth-field--error' : ''}`}>
              <label className="auth-field__label" htmlFor="auth-email">
                Email address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                className="auth-field__input"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                disabled={submitting}
              />
              {fieldErrors.email && (
                <span id="auth-email-error" className="auth-field__error">
                  {fieldErrors.email}
                </span>
              )}
            </div>

            <div className={`auth-field ${fieldErrors.password ? 'auth-field--error' : ''}`}>
              <div className="auth-field__label-row">
                <label className="auth-field__label" htmlFor="auth-password">
                  Password
                </label>
                {isSignUp && (
                  <span className="auth-field__hint">At least 8 characters</span>
                )}
              </div>
              <div className="auth-password-wrap">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  className="auth-field__input auth-field__input--password"
                  value={form.password}
                  onChange={handleChange('password')}
                  placeholder={isSignUp ? 'Create a strong password' : 'Enter your password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  disabled={submitting}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {fieldErrors.password && (
                <span id="auth-password-error" className="auth-field__error">
                  {fieldErrors.password}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn--primary auth-submit"
              disabled={submitting}
            >
              {submitting
                ? isSignUp
                  ? 'Creating account…'
                  : 'Signing in…'
                : isSignUp
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>

          <p className="auth-card__footer">
            {isSignUp ? 'Already have an account?' : "Don't have an account yet?"}{' '}
            <button
              type="button"
              className="text-btn auth-card__switch"
              onClick={() => switchMode(isSignUp ? 'signin' : 'signup')}
              disabled={submitting}
            >
              {isSignUp ? 'Sign in' : 'Create one'}
            </button>
          </p>
        </main>
      </div>
    </div>
  );
}
