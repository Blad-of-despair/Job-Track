import { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import * as api from '../services/api';
import { STATUS_VALUES, getStatusMeta } from '../utils/statuses';

const EMPTY_STATS = {
  Applied: 0,
  Interviewed: 0,
  Offer: 0,
  Rejected: 0,
  total: 0,
};

const initialState = {
  applications: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 0,
  filters: {
    search: '',
    status: '',
    from: '',
    to: '',
    sort: '-dateApplied',
  },
  stats: EMPTY_STATS,
  statsLoading: true,
  statsError: false,
  loading: false,
  error: null,
  toast: null,
};

function reducer(state, action) {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, loading: true, error: null };
    case 'FETCH_SUCCESS':
      return {
        ...state,
        loading: false,
        applications: action.payload.applications,
        total: action.payload.total,
        page: action.payload.page,
        limit: action.payload.limit,
        totalPages: action.payload.totalPage,
      };
    case 'FETCH_ERROR':
      return { ...state, loading: false, error: action.payload };
    case 'SET_FILTERS':
      return {
        ...state,
        filters: { ...state.filters, ...action.payload },
        page: 1,
      };
    case 'SET_PAGE':
      return { ...state, page: action.payload };
    case 'SET_LIMIT':
      return { ...state, limit: action.payload, page: 1 };
    case 'STATS_START':
      return { ...state, statsLoading: true, statsError: false };
    case 'STATS_SUCCESS':
      return {
        ...state,
        statsLoading: false,
        statsError: false,
        stats: action.payload,
      };
    case 'STATS_ERROR':
      return { ...state, statsLoading: false, statsError: true };
    case 'UPDATE_APPLICATION':
      return {
        ...state,
        applications: state.applications
          .map((application) =>
            application._id === action.payload.id
              ? { ...application, ...action.payload.changes }
              : application
          )
          .filter(
            (application) =>
              !state.filters.status || application.status === state.filters.status
          ),
      };
    case 'REMOVE_APPLICATION': {
      const applications = state.applications.filter(
        (application) => application._id !== action.payload
      );
      const total = Math.max(0, state.total - 1);
      return {
        ...state,
        applications,
        total,
        totalPages: Math.ceil(total / state.limit),
      };
    }
    case 'SHOW_TOAST':
      return { ...state, toast: action.payload };
    case 'HIDE_TOAST':
      return { ...state, toast: null };
    default:
      return state;
  }
}

const ApplicationContext = createContext(null);

export function ApplicationProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { status, from, to, sort } = state.filters;
  const { page, limit } = state;

  const fetchApplications = useCallback(
    async (overrides = {}) => {
      dispatch({ type: 'FETCH_START' });
      try {
        const data = await api.getApplications({
          status,
          from,
          to,
          sort,
          page,
          limit,
          ...overrides,
        });
        dispatch({ type: 'FETCH_SUCCESS', payload: data });
      } catch (err) {
        dispatch({ type: 'FETCH_ERROR', payload: err.message });
      }
    },
    [status, from, to, sort, page, limit]
  );

  const fetchStats = useCallback(async () => {
    dispatch({ type: 'STATS_START' });
    try {
      const results = await Promise.all(
        STATUS_VALUES.map((statusValue) =>
          api.getApplications({ status: statusValue, page: 1, limit: 1 })
        )
      );

      const stats = results.reduce(
        (counts, result, index) => {
          const statusValue = STATUS_VALUES[index];
          counts[statusValue] = result.total;
          counts.total += result.total;
          return counts;
        },
        { ...EMPTY_STATS }
      );

      dispatch({ type: 'STATS_SUCCESS', payload: stats });
    } catch {
      dispatch({ type: 'STATS_ERROR' });
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const createApplication = useCallback(
    async (data) => {
      try {
        await api.createApplication(data);
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: 'Application added', variant: 'success' },
        });
        fetchStats();
        return true;
      } catch (err) {
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: err.message, variant: 'error' },
        });
        return false;
      }
    },
    [fetchStats]
  );

  const updateApplication = useCallback(
    async (id, data) => {
      try {
        await api.updateApplication(id, data);
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: isStatusOnlyUpdate(data) ? 'Status updated' : 'Changes saved', variant: 'success' },
        });
        fetchStats();
        return true;
      } catch (err) {
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: err.message, variant: 'error' },
        });
        return false;
      }
    },
    [fetchStats]
  );

  const setApplicationStatus = useCallback(
    async (id, nextStatus) => {
      try {
        await api.updateApplication(id, { status: nextStatus });
        dispatch({
          type: 'UPDATE_APPLICATION',
          payload: { id, changes: { status: nextStatus } },
        });
        dispatch({
          type: 'SHOW_TOAST',
          payload: {
            message: `Moved to ${getStatusMeta(nextStatus).shortLabel}`,
            variant: 'success',
          },
        });
        fetchStats();
        return true;
      } catch (err) {
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: err.message, variant: 'error' },
        });
        return false;
      }
    },
    [fetchStats]
  );

  const deleteApplication = useCallback(
    async (id) => {
      try {
        await api.deleteApplication(id);
        dispatch({ type: 'REMOVE_APPLICATION', payload: id });
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: 'Application deleted', variant: 'success' },
        });
        fetchStats();
        return true;
      } catch (err) {
        dispatch({
          type: 'SHOW_TOAST',
          payload: { message: err.message, variant: 'error' },
        });
        return false;
      }
    },
    [fetchStats]
  );

  const showToast = useCallback((message, variant = 'success') => {
    dispatch({ type: 'SHOW_TOAST', payload: { message, variant } });
  }, []);

  const hideToast = useCallback(() => {
    dispatch({ type: 'HIDE_TOAST' });
  }, []);

  const value = {
    state,
    dispatch,
    fetchApplications,
    fetchStats,
    createApplication,
    updateApplication,
    setApplicationStatus,
    deleteApplication,
    showToast,
    hideToast,
  };

  return (
    <ApplicationContext.Provider value={value}>
      {children}
    </ApplicationContext.Provider>
  );
}

function isStatusOnlyUpdate(data) {
  const keys = Object.keys(data);
  return keys.length === 1 && keys[0] === 'status';
}

export function useApplications() {
  const context = useContext(ApplicationContext);
  if (!context) {
    throw new Error('useApplications must be used within ApplicationProvider');
  }
  return context;
}
