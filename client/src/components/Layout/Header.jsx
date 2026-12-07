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
          <span className="header__workspace"><span className="workspace-dot" /> Personal workspace</span>
          {view === 'list' ? (
            <button className="btn btn--primary header__add-btn" onClick={onCreate}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Add application</span>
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
