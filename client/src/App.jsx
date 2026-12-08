import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ApplicationProvider, useApplications } from './contexts/ApplicationContext';
import Header from './components/Layout/Header';
import ApplicationList from './components/ApplicationList/ApplicationList';
import ApplicationForm from './components/ApplicationForm/ApplicationForm';
import ConfirmDialog from './components/ConfirmDialog/ConfirmDialog';
import Toast from './components/Toast/Toast';
import AuthPage from './pages/AuthPage';

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
  );
}

function AppContent() {
  const [view, setView] = useState('list');
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { deleteApplication } = useApplications();

  const navigateToList = () => {
    setView('list');
    setEditingId(null);
  };

  const navigateToCreate = () => {
    setEditingId(null);
    setView('create');
  };

  const navigateToEdit = (id) => {
    setEditingId(id);
    setView('edit');
  };

  useEffect(() => {
    const handleKey = (event) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) return;
      if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        navigateToCreate();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [view]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteApplication(deleteTarget._id);
    setDeleteTarget(null);
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header
        onCreate={navigateToCreate}
        view={view}
        onNavigateToList={navigateToList}
      />
      <main className="app__main" id="main-content">
        {view === 'list' && (
          <ApplicationList
            onEdit={navigateToEdit}
            onCreate={navigateToCreate}
            onDeleteRequest={setDeleteTarget}
          />
        )}
        {(view === 'create' || view === 'edit') && (
          <ApplicationForm editingId={editingId} onCancel={navigateToList} />
        )}
      </main>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete ${deleteTarget.company}?` : 'Delete application?'}
        message="This removes the application and its status history from JobTrack. This cannot be undone."
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast />
    </div>
  );
}

function AppGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-loading" role="status" aria-live="polite">
        <div className="auth-loading__inner">
          <div className="skeleton" style={{ width: 42, height: 42, borderRadius: 13 }} />
          <span>Loading your workspace…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <ApplicationProvider key={user.id}>
      <AppContent />
    </ApplicationProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
