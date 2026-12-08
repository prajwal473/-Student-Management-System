import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, RotateCcw, Search } from 'lucide-react';
import {
  createStudent,
  deleteStudent,
  getStudents,
  patchStudent,
  updateStudent,
} from '../api/studentApi';
import ConfirmDialog from '../components/ConfirmDialog';
import Loading from '../components/Loading';
import Pagination from '../components/Pagination';
import StudentDetailsModal from '../components/StudentDetailsModal';
import StudentForm from '../components/StudentForm';
import StudentTable from '../components/StudentTable';

const DEBOUNCE_MS = 350;

const Students = () => {
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({
    totalRecords: 0,
    currentPage: 1,
    pageSize: 10,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  // Raw input state for debounced text filters
  const [searchInput, setSearchInput] = useState('');
  const [rollInput, setRollInput] = useState('');
  const [emailInput, setEmailInput] = useState('');

  // Server query state
  const [filters, setFilters] = useState({
    search: '',
    rollNumber: '',
    email: '',
    isActive: '',
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState('desc');

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Modal & action state
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [viewingStudentId, setViewingStudentId] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  // Debounce text filters and reset page to 1 when changed
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (
          prev.search === searchInput.trim() &&
          prev.rollNumber === rollInput.trim() &&
          prev.email === emailInput.trim()
        ) {
          return prev;
        }
        setPage(1);
        return {
          ...prev,
          search: searchInput.trim(),
          rollNumber: rollInput.trim(),
          email: emailInput.trim(),
        };
      });
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput, rollInput, emailInput]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setPageError('');

    try {
      const response = await getStudents({
        page,
        limit,
        sortBy,
        order,
        search: filters.search,
        rollNumber: filters.rollNumber,
        email: filters.email,
        isActive: filters.isActive,
      });

      setStudents(Array.isArray(response.data) ? response.data : []);
      if (response.pagination) {
        setPagination(response.pagination);
      }
    } catch (err) {
      setPageError(err.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, sortBy, order, filters]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const handleStatusFilterChange = (value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, isActive: value }));
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setRollInput('');
    setEmailInput('');
    setFilters({ search: '', rollNumber: '', email: '', isActive: '' });
    setPage(1);
    setSortBy('createdAt');
    setOrder('desc');
  };

  const handleSort = (field) => {
    if (sortBy === field) {
      setOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setOrder('asc');
    }
    setPage(1);
  };

  const handleOpenCreate = () => {
    setEditingStudent(null);
    setFormError('');
    setFormOpen(true);
  };

  const handleOpenEdit = (student) => {
    setEditingStudent(student);
    setFormError('');
    setFormOpen(true);
  };

  const handleFormSubmit = async ({ payload, usePut }) => {
    setFormSubmitting(true);
    setFormError('');
    setFeedback('');

    try {
      if (editingStudent?._id) {
        if (usePut) {
          await updateStudent(editingStudent._id, payload);
        } else {
          await patchStudent(editingStudent._id, payload);
        }
        setFeedback(`Updated "${payload.name}" successfully.`);
      } else {
        await createStudent(payload);
        setFeedback(`Created "${payload.name}" successfully.`);
        setPage(1);
      }
      setFormOpen(false);
      setEditingStudent(null);
      await fetchStudents();
    } catch (err) {
      setFormError(err.message || 'Failed to save student record.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleActive = async (student) => {
    if (togglingId) return;
    setTogglingId(student._id);
    setPageError('');
    setFeedback('');

    try {
      const nextStatus = !student.isActive;
      await patchStudent(student._id, { isActive: nextStatus });
      setFeedback(
        `${student.name} marked as ${nextStatus ? 'Active' : 'Inactive'}.`
      );
      await fetchStudents();
    } catch (err) {
      setPageError(err.message || 'Failed to update student status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent || deleteBusy) return;
    setDeleteBusy(true);
    setPageError('');
    setFeedback('');

    try {
      await deleteStudent(deletingStudent._id);
      const deletedName = deletingStudent.name;
      setDeletingStudent(null);
      setFeedback(`Deleted "${deletedName}" successfully.`);

      if (students.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchStudents();
      }
    } catch (err) {
      setPageError(err.message || 'Failed to delete student.');
      setDeletingStudent(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const hasActiveFilters = Boolean(
    searchInput || rollInput || emailInput || filters.isActive
  );

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Students</h2>
          <p className="page-subtitle">
            Search, filter, sort, and manage student records.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={fetchStudents}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? 'spinner-icon' : ''}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleOpenCreate}
          >
            <Plus size={17} aria-hidden="true" />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="alert alert--success" role="status">
          <span>{feedback}</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setFeedback('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {pageError && (
        <div className="alert alert--error" role="alert">
          <span>{pageError}</span>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={fetchStudents}
          >
            Retry
          </button>
        </div>
      )}

      <div className="panel">
        <div className="filters-bar">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <label htmlFor="filter-search" className="sr-only">
              Search students
            </label>
            <input
              id="filter-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, roll no., or email..."
            />
          </div>

          <div className="filter-field">
            <label htmlFor="filter-roll" className="sr-only">
              Exact roll number
            </label>
            <input
              id="filter-roll"
              type="text"
              value={rollInput}
              onChange={(e) => setRollInput(e.target.value)}
              placeholder="Exact roll no."
            />
          </div>

          <div className="filter-field">
            <label htmlFor="filter-email" className="sr-only">
              Filter by email
            </label>
            <input
              id="filter-email"
              type="text"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Exact email"
            />
          </div>

          <div className="filter-field">
            <label htmlFor="filter-status" className="sr-only">
              Filter by status
            </label>
            <select
              id="filter-status"
              value={filters.isActive}
              onChange={(e) => handleStatusFilterChange(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleResetFilters}
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {loading ? (
          <Loading label="Loading students..." />
        ) : (
          <>
            <StudentTable
              students={students}
              sortBy={sortBy}
              order={order}
              togglingId={togglingId}
              onSort={handleSort}
              onView={(student) => setViewingStudentId(student._id)}
              onEdit={handleOpenEdit}
              onDelete={(student) => setDeletingStudent(student)}
              onToggleActive={handleToggleActive}
            />

            <Pagination
              pagination={pagination}
              onPageChange={(nextPage) => setPage(nextPage)}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
              disabled={loading}
            />
          </>
        )}
      </div>

      <StudentForm
        isOpen={formOpen}
        initialStudent={editingStudent}
        isSubmitting={formSubmitting}
        apiError={formError}
        onSubmit={handleFormSubmit}
        onClose={() => {
          if (!formSubmitting) {
            setFormOpen(false);
            setEditingStudent(null);
          }
        }}
      />

      <StudentDetailsModal
        studentId={viewingStudentId}
        onClose={() => setViewingStudentId(null)}
        onEdit={handleOpenEdit}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingStudent)}
        title="Delete Student"
        message={
          deletingStudent
            ? `Are you sure you want to permanently delete "${deletingStudent.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Student"
        isBusy={deleteBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleteBusy) setDeletingStudent(null);
        }}
      />
    </div>
  );
};

export default Students;
