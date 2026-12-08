import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { validateStudentForm } from '../utils/validation';
import { formatDateInput } from '../utils/formatters';

const buildInitialValues = (student) => ({
  name: student?.name || '',
  rollNumber: student?.rollNumber || '',
  email: student?.email || '',
  enrolledAt: student?.enrolledAt ? formatDateInput(student.enrolledAt) : '',
  isActive: typeof student?.isActive === 'boolean' ? student.isActive : true,
  marks: Array.isArray(student?.marks)
    ? student.marks.map((m) => ({ subject: m.subject || '', score: m.score ?? '' }))
    : [],
});

const StudentForm = ({
  isOpen,
  initialStudent = null,
  isSubmitting = false,
  apiError = '',
  onSubmit,
  onClose,
}) => {
  const isEditing = Boolean(initialStudent?._id);
  const [values, setValues] = useState(() => buildInitialValues(initialStudent));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      setValues(buildInitialValues(initialStudent));
      setErrors({});
    }
  }, [isOpen, initialStudent]);

  if (!isOpen) return null;

  const handleFieldChange = (field, nextValue) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleMarkChange = (index, key, nextValue) => {
    setValues((prev) => {
      const updated = prev.marks.map((item, idx) =>
        idx === index ? { ...item, [key]: nextValue } : item
      );
      return { ...prev, marks: updated };
    });
    if (errors.marks) {
      setErrors((prev) => ({ ...prev, marks: undefined }));
    }
  };

  const handleAddMark = () => {
    setValues((prev) => ({
      ...prev,
      marks: [...prev.marks, { subject: '', score: '' }],
    }));
  };

  const handleRemoveMark = (index) => {
    setValues((prev) => ({
      ...prev,
      marks: prev.marks.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const requireFullRecord =
      isEditing && Boolean(initialStudent?.rollNumber) && Boolean(initialStudent?.email);
    const validationErrors = validateStudentForm(values, { requireFullRecord });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const sanitizedMarks = values.marks.map((item) => ({
      subject: item.subject.trim(),
      score: Number(item.score),
    }));

    const payload = {
      name: values.name.trim(),
      isActive: Boolean(values.isActive),
      marks: sanitizedMarks,
    };

    if (values.rollNumber.trim()) {
      payload.rollNumber = values.rollNumber.trim();
    }
    if (values.email.trim()) {
      payload.email = values.email.trim();
    }
    if (values.enrolledAt) {
      payload.enrolledAt = new Date(values.enrolledAt).toISOString();
    }

    const usePut =
      isEditing && Boolean(payload.rollNumber) && Boolean(payload.email);

    onSubmit({ payload, usePut });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
    >
      <div className="modal-card modal-card--lg">
        <div className="modal-header">
          <h2 id="student-form-title">
            {isEditing ? 'Edit Student' : 'Add New Student'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close student form"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="student-form">
          {apiError && (
            <div className="alert alert--error" role="alert">
              {apiError}
            </div>
          )}

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="student-name">
                Full Name <span className="required-mark">*</span>
              </label>
              <input
                id="student-name"
                type="text"
                value={values.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                placeholder="e.g., Aarav Mehta"
                disabled={isSubmitting}
              />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="student-roll">Roll Number</label>
              <input
                id="student-roll"
                type="text"
                value={values.rollNumber}
                onChange={(e) => handleFieldChange('rollNumber', e.target.value)}
                placeholder="e.g., STU001"
                disabled={isSubmitting}
              />
              {errors.rollNumber && (
                <span className="field-error">{errors.rollNumber}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="student-email">Email Address</label>
              <input
                id="student-email"
                type="email"
                value={values.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="e.g., aarav@example.com"
                disabled={isSubmitting}
              />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="student-enrolled">Enrolled Date</label>
              <input
                id="student-enrolled"
                type="date"
                value={values.enrolledAt}
                onChange={(e) => handleFieldChange('enrolledAt', e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="form-checkbox-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={values.isActive}
                onChange={(e) => handleFieldChange('isActive', e.target.checked)}
                disabled={isSubmitting}
              />
              <span>Active student status</span>
            </label>
          </div>

          <div className="marks-section">
            <div className="marks-header">
              <h3>Subject Marks</h3>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={handleAddMark}
                disabled={isSubmitting}
              >
                <Plus size={15} aria-hidden="true" />
                <span>Add Subject</span>
              </button>
            </div>

            {values.marks.length === 0 ? (
              <p className="muted-text">No subject marks added yet.</p>
            ) : (
              <div className="marks-list">
                {values.marks.map((mark, index) => {
                  const rowError = errors.marks?.[index] || {};
                  return (
                    <div key={index} className="mark-row">
                      <div className="form-field">
                        <label htmlFor={`mark-subject-${index}`} className="sr-only">
                          Subject
                        </label>
                        <input
                          id={`mark-subject-${index}`}
                          type="text"
                          value={mark.subject}
                          onChange={(e) =>
                            handleMarkChange(index, 'subject', e.target.value)
                          }
                          placeholder="Subject name"
                          disabled={isSubmitting}
                        />
                        {rowError.subject && (
                          <span className="field-error">{rowError.subject}</span>
                        )}
                      </div>

                      <div className="form-field mark-score-field">
                        <label htmlFor={`mark-score-${index}`} className="sr-only">
                          Score
                        </label>
                        <input
                          id={`mark-score-${index}`}
                          type="number"
                          min="0"
                          step="any"
                          value={mark.score}
                          onChange={(e) =>
                            handleMarkChange(index, 'score', e.target.value)
                          }
                          placeholder="Score"
                          disabled={isSubmitting}
                        />
                        {rowError.score && (
                          <span className="field-error">{rowError.score}</span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        onClick={() => handleRemoveMark(index)}
                        disabled={isSubmitting}
                        aria-label={`Remove mark row ${index + 1}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? isEditing
                  ? 'Saving Changes...'
                  : 'Creating Student...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StudentForm;
