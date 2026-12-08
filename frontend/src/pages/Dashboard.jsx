import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  RefreshCw,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { getStudents } from '../api/studentApi';
import { formatDate } from '../utils/formatters';
import Loading from '../components/Loading';

const Dashboard = () => {
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
  });
  const [recentStudents, setRecentStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [recentRes, activeRes, inactiveRes] = await Promise.all([
        getStudents({ limit: 5, sortBy: 'createdAt', order: 'desc' }),
        getStudents({ isActive: 'true', limit: 1 }),
        getStudents({ isActive: 'false', limit: 1 }),
      ]);

      setStats({
        total: recentRes.pagination?.totalRecords ?? 0,
        active: activeRes.pagination?.totalRecords ?? 0,
        inactive: inactiveRes.pagination?.totalRecords ?? 0,
      });
      setRecentStudents(Array.isArray(recentRes.data) ? recentRes.data : []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeRate =
    stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0;

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Overview</h2>
          <p className="page-subtitle">
            Live student metrics calculated from MongoDB Atlas records.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? 'spinner-icon' : ''}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <Link to="/students" className="btn btn--primary">
            <span>Manage Students</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={loadDashboard}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <Loading label="Loading dashboard metrics..." />
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-label">Total Students</span>
                <span className="icon-badge icon-badge--primary" aria-hidden="true">
                  <Users size={18} />
                </span>
              </div>
              <div className="stat-value">{stats.total}</div>
              <p className="stat-hint">All enrolled records in database</p>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-label">Active Students</span>
                <span className="icon-badge icon-badge--success" aria-hidden="true">
                  <UserCheck size={18} />
                </span>
              </div>
              <div className="stat-value">{stats.active}</div>
              <p className="stat-hint">{activeRate}% of total student body</p>
            </div>

            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-label">Inactive Students</span>
                <span className="icon-badge icon-badge--warning" aria-hidden="true">
                  <UserX size={18} />
                </span>
              </div>
              <div className="stat-value">{stats.inactive}</div>
              <p className="stat-hint">Currently deactivated records</p>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h3>Recently Created Students</h3>
                <p className="muted-text">Latest 5 records sorted by creation time</p>
              </div>
              <Link to="/students" className="text-link">
                View all students
              </Link>
            </div>

            {recentStudents.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-title">No students found yet</p>
                <p className="empty-state-desc">
                  Add your first student from the Students page to see activity here.
                </p>
                <Link to="/students" className="btn btn--primary btn--sm">
                  Go to Students
                </Link>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Roll No.</th>
                      <th>Email</th>
                      <th>Enrolled</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentStudents.map((student) => (
                      <tr key={student._id}>
                        <td>
                          <div className="student-name-cell">{student.name}</div>
                        </td>
                        <td>{student.rollNumber || <span className="muted-text">—</span>}</td>
                        <td>{student.email || <span className="muted-text">—</span>}</td>
                        <td>{formatDate(student.enrolledAt)}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              student.isActive
                                ? 'status-badge--active'
                                : 'status-badge--inactive'
                            }`}
                          >
                            {student.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
