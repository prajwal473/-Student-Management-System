import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit2,
  Eye,
  Trash2,
} from 'lucide-react';
import { calculateAverageScore, formatDate } from '../utils/formatters';

const SortIcon = ({ field, sortBy, order }) => {
  if (sortBy !== field) {
    return <ArrowUpDown size={14} className="sort-icon sort-icon--idle" aria-hidden="true" />;
  }
  return order === 'asc' ? (
    <ArrowUp size={14} className="sort-icon" aria-hidden="true" />
  ) : (
    <ArrowDown size={14} className="sort-icon" aria-hidden="true" />
  );
};

const StudentTable = ({
  students,
  sortBy,
  order,
  togglingId,
  onSort,
  onView,
  onEdit,
  onDelete,
  onToggleActive,
}) => {
  if (!students || students.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-title">No matching students found</p>
        <p className="empty-state-desc">
          Try adjusting your filters or add a new student record.
        </p>
      </div>
    );
  }

  const renderSortHeader = (field, label) => (
    <button
      type="button"
      className="table-sort-btn"
      onClick={() => onSort(field)}
      aria-label={`Sort by ${label}`}
    >
      <span>{label}</span>
      <SortIcon field={field} sortBy={sortBy} order={order} />
    </button>
  );

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            <th>{renderSortHeader('name', 'Name')}</th>
            <th>{renderSortHeader('rollNumber', 'Roll No.')}</th>
            <th>{renderSortHeader('email', 'Email')}</th>
            <th>Marks</th>
            <th>{renderSortHeader('enrolledAt', 'Enrolled')}</th>
            <th>{renderSortHeader('isActive', 'Status')}</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => {
            const avg = calculateAverageScore(student.marks);
            const marksCount = Array.isArray(student.marks) ? student.marks.length : 0;
            const isToggling = togglingId === student._id;

            return (
              <tr key={student._id}>
                <td>
                  <div className="student-name-cell">{student.name}</div>
                </td>
                <td>{student.rollNumber || <span className="muted-text">—</span>}</td>
                <td>{student.email || <span className="muted-text">—</span>}</td>
                <td>
                  {marksCount > 0 ? (
                    <span className="marks-pill">
                      {marksCount} subj • Avg {avg}
                    </span>
                  ) : (
                    <span className="muted-text">No marks</span>
                  )}
                </td>
                <td>{formatDate(student.enrolledAt)}</td>
                <td>
                  <button
                    type="button"
                    className={`status-badge ${
                      student.isActive ? 'status-badge--active' : 'status-badge--inactive'
                    }`}
                    onClick={() => onToggleActive(student)}
                    disabled={isToggling}
                    title="Click to toggle active status"
                  >
                    {isToggling
                      ? 'Updating...'
                      : student.isActive
                        ? 'Active'
                        : 'Inactive'}
                  </button>
                </td>
                <td>
                  <div className="table-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onView(student)}
                      aria-label={`View ${student.name}`}
                      title="View details"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onEdit(student)}
                      aria-label={`Edit ${student.name}`}
                      title="Edit student"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      onClick={() => onDelete(student)}
                      aria-label={`Delete ${student.name}`}
                      title="Delete student"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default StudentTable;
