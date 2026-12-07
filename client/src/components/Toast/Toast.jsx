import { useEffect } from 'react';
import { useApplications } from '../../contexts/ApplicationContext';
import './Toast.css';

export default function Toast() {
  const { state, hideToast } = useApplications();

  useEffect(() => {
    if (state.toast) {
      const timer = setTimeout(hideToast, 4000);
      return () => clearTimeout(timer);
    }
  }, [state.toast, hideToast]);

  if (!state.toast) return null;

  return (
    <div className={`toast toast--${state.toast.variant} animate-fade-in`} role="alert">
      <span className="toast__message">{state.toast.message}</span>
      <button className="toast__close" onClick={hideToast} aria-label="Dismiss notification">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}