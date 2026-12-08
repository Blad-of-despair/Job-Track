import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import './Header.css';

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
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

export default function Header({ onCreate, view = 'list', onNavigateToList }) {
  const { user, signout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="header">
      <div className="header__inner">
        <button className="header__brand" onClick={onNavigateToList} aria-label="JobTrack home">
          <BrandMark />
          <span className="header__brand-copy">
            <span className="header__title">JobTrack</span>
            <span className="header__tagline">Make the next move.</span>
          </span>
        </button>

        <div className="header__actions">
          {user && (
            <div className="header__account">
              <div className="header__user" title={`${user.name} (${user.email})`}>
                <span className="header__user-name">{user.name}</span>
                <span className="header__user-email">{user.email}</span>
              </div>
              <button
                type="button"
                className="btn btn--secondary header__signout-btn"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          )}

          {view === 'list' ? (
            <button className="btn btn--primary header__add-btn" onClick={onCreate}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Add<span className="header__add-label-full"> application</span></span>
              <kbd className="header__shortcut">N</kbd>
            </button>
          ) : (
            <button className="header__back" onClick={onNavigateToList}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
              All applications
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
