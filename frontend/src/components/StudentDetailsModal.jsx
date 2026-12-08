import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getStudentById } from '../api/studentApi';
import { calculateAverageScore, formatDate } from '../utils/formatters';
import Loading from './Loading';

const StudentDetailsModal = ({ studentId, onClose, onEdit }) => {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!studentId) return;

    let active = true;
    setLoading(true);
    setError('');

    getStudentById(studentId)
      .then((data) => {
        if (active) setStudent(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load student details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [studentId]);

  if (!studentId) return null;

  const averageScore = calculateAverageScore(student?.marks);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-details-title"
    >
      <div className="modal-card modal-card--md">
        <div className="modal-header">
          <h2 id="student-details-title">Student Details</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close student details"
          >
            <X size={18} />
          </button>
        </div>

        {loading && <Loading label="Loading student details..." />}

        {!loading && error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && student && (
          <div className="details-body">
            <dl className="details-grid">
              <div>
                <dt>Full Name</dt>
                <dd>{student.name}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <span
                    className={`status-badge ${
                      student.isActive ? 'status-badge--active' : 'status-badge--inactive'
                    }`}
                  >
                    {student.isActive ? 'Active' : 'Inactive'}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Roll Number</dt>
                <dd>{student.rollNumber || '—'}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{student.email || '—'}</dd>
              </div>
              <div>
                <dt>Enrolled Date</dt>
                <dd>{formatDate(student.enrolledAt)}</dd>
              </div>
              <div>
                <dt>Created / Updated</dt>
                <dd>
                  {formatDate(student.createdAt)} / {formatDate(student.updatedAt)}
                </dd>
              </div>
            </dl>

            <div className="details-marks">
              <div className="details-marks-header">
                <h3>Subject Marks</h3>
                {averageScore !== null && (
                  <span className="marks-pill">Average: {averageScore}</span>
                )}
              </div>
              {Array.isArray(student.marks) && student.marks.length > 0 ? (
                <table className="data-table data-table--compact">
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th className="text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {student.marks.map((item, idx) => (
                      <tr key={`${item.subject}-${idx}`}>
                        <td>{item.subject}</td>
                        <td className="text-right">{item.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted-text">No marks recorded for this student.</p>
              )}
            </div>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Close
          </button>
          {student && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onClose();
                onEdit(student);
              }}
            >
              Edit Student
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentDetailsModal;
