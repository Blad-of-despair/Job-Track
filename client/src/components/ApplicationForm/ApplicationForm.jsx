import { useState, useEffect } from 'react';
import { useApplications } from '../../contexts/ApplicationContext';
import { getApplicationById } from '../../services/api';
import './ApplicationForm.css';

const STATUS_OPTIONS = [
  { value: 'Applied', label: 'Applied' },
  { value: 'Interviewed', label: 'Interviewed' },
  { value: 'Offer', label: 'Offer' },
  { value: 'Rejected', label: 'Rejected' },
];

export default function ApplicationForm({ editingId, onCancel }) {
  const { createApplication, updateApplication, fetchApplications } = useApplications();
  const [form, setForm] = useState({
    company: '',
    jobTitle: '',
    status: 'Applied',
    dateApplied: new Date().toISOString().split('T')[0],
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);

  const isEditing = Boolean(editingId);

  useEffect(() => {
    if (isEditing) {
      setLoadingEdit(true);
      getApplicationById(editingId)
        .then((app) => {
          setForm({
            company: app.company || '',
            jobTitle: app.jobTitle || '',
            status: app.status || 'Applied',
            dateApplied: app.dateApplied ? new Date(app.dateApplied).toISOString().split('T')[0] : '',
          });
        })
        .catch(() => {
          setErrors({ form: 'Failed to load application details.' });
        })
        .finally(() => setLoadingEdit(false));
    }
  }, [editingId, isEditing]);

  const validate = () => {
    const newErrors = {};
    if (!form.company.trim()) newErrors.company = 'Company name is required.';
    if (!form.jobTitle.trim()) newErrors.jobTitle = 'Job title is required.';
    if (!form.status) newErrors.status = 'Status is required.';
    if (!form.dateApplied) newErrors.dateApplied = 'Date applied is required.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    let success;
    if (isEditing) {
      success = await updateApplication(editingId, form);
    } else {
      success = await createApplication(form);
    }
    setSubmitting(false);

    if (success) {
      fetchApplications();
      onCancel();
    }
  };

  if (loadingEdit) {
    return (
      <div className="application-form">
        <div className="skeleton" style={{ width: '40%', height: 32, marginBottom: 24 }} />
        <div className="skeleton" style={{ width: '100%', height: 48, marginBottom: 16 }} />
        <div className="skeleton" style={{ width: '100%', height: 48, marginBottom: 16 }} />
        <div className="skeleton" style={{ width: '100%', height: 48 }} />
      </div>
    );
  }

  return (
    <div className="application-form animate-fade-in">
      <h2 className="application-form__title">
        {isEditing ? 'Edit Application' : 'Add New Application'}
      </h2>

      {errors.form && <p className="application-form__error-banner">{errors.form}</p>}

      <form onSubmit={handleSubmit} noValidate>
        <div className={`form-field ${errors.company ? 'form-field--error' : ''}`}>
          <label className="form-field__label" htmlFor="company">Company</label>
          <input
            id="company"
            className="form-field__input"
            type="text"
            value={form.company}
            onChange={handleChange('company')}
            placeholder="e.g. Acme Corp"
            autoFocus={!isEditing}
          />
          {errors.company && <span className="form-field__error">{errors.company}</span>}
        </div>

        <div className={`form-field ${errors.jobTitle ? 'form-field--error' : ''}`}>
          <label className="form-field__label" htmlFor="jobTitle">Job Title</label>
          <input
            id="jobTitle"
            className="form-field__input"
            type="text"
            value={form.jobTitle}
            onChange={handleChange('jobTitle')}
            placeholder="e.g. Frontend Engineer"
          />
          {errors.jobTitle && <span className="form-field__error">{errors.jobTitle}</span>}
        </div>

        <div className="application-form__row">
          <div className={`form-field ${errors.status ? 'form-field--error' : ''}`}>
            <label className="form-field__label" htmlFor="status">Status</label>
            <select
              id="status"
              className="form-field__input form-field__select"
              value={form.status}
              onChange={handleChange('status')}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            {errors.status && <span className="form-field__error">{errors.status}</span>}
          </div>

          <div className={`form-field ${errors.dateApplied ? 'form-field--error' : ''}`}>
            <label className="form-field__label" htmlFor="dateApplied">Date Applied</label>
            <input
              id="dateApplied"
              className="form-field__input"
              type="date"
              value={form.dateApplied}
              onChange={handleChange('dateApplied')}
            />
            {errors.dateApplied && <span className="form-field__error">{errors.dateApplied}</span>}
          </div>
        </div>

        <div className="application-form__actions">
          <button type="button" className="btn btn--secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {submitting ? 'Saving…' : isEditing ? 'Update Application' : 'Add Application'}
          </button>
        </div>
      </form>
    </div>
  );
}