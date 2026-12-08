import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import apiClient, {
  API_BASE_URL,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  normalizeApiError,
  registerUnauthorizedHandler,
  setStoredAuth,
} from '../api/axios';
import { AuthProvider } from '../context/AuthContext';
import AppRoutes from '../routes/AppRoutes';
import * as authApi from '../api/authApi';
import * as studentApi from '../api/studentApi';

vi.mock('../api/authApi');
vi.mock('../api/studentApi');

const renderWithRouter = (initialEntry = '/') =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );

describe('Axios API Configuration & Error Handling', () => {
  it('configures default API baseURL matching backend /api', () => {
    expect(API_BASE_URL).toBe('http://localhost:3001/api');
    expect(apiClient.defaults.baseURL).toBe('http://localhost:3001/api');
  });

  it('attaches Bearer token in request interceptor when stored', async () => {
    setStoredAuth('sample.jwt.token', { _id: '1', name: 'Admin', email: 'admin@example.com' });
    const reqHandler = apiClient.interceptors.request.handlers[0].fulfilled;
    const config = await reqHandler({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer sample.jwt.token');
    clearStoredAuth();
  });

  it('normalizes 400, 401, 403, 404, 409, 429, 500, and network errors cleanly', () => {
    const statuses = [400, 401, 403, 404, 409, 429, 500];
    for (const status of statuses) {
      const err = normalizeApiError({
        response: { status, data: { message: `Error ${status}` } },
      });
      expect(err.status).toBe(status);
      expect(err.message).toBe(`Error ${status}`);
    }

    const netErr = normalizeApiError({ message: 'Network Error' });
    expect(netErr.status).toBe(0);
    expect(netErr.isNetworkError).toBe(true);
  });

  it('clears stored auth and triggers unauthorized handler on protected 401 without triggering on /auth/login', async () => {
    const handler = vi.fn();
    const unregister = registerUnauthorizedHandler(handler);
    setStoredAuth('expired.jwt.token', { _id: '1', name: 'Admin', email: 'admin@example.com' });

    const rejectedHandler = apiClient.interceptors.response.handlers[0].rejected;

    await expect(
      rejectedHandler({
        config: { url: '/auth/login' },
        response: { status: 401, data: { message: 'Invalid email or password' } },
      })
    ).rejects.toThrow('Invalid email or password');
    expect(handler).not.toHaveBeenCalled();
    expect(getStoredToken()).toBe('expired.jwt.token');

    await expect(
      rejectedHandler({
        config: { url: '/students' },
        response: { status: 401, data: { message: 'Invalid or expired authentication token.' } },
      })
    ).rejects.toThrow('Invalid or expired authentication token.');
    expect(handler).toHaveBeenCalledTimes(1);
    expect(getStoredToken()).toBeNull();
    expect(getStoredUser()).toBeNull();

    unregister();
  });
});

describe('Protected Routes & Authentication Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from /dashboard and /students to /login', () => {
    renderWithRouter('/dashboard');
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();

    renderWithRouter('/students');
    expect(screen.getAllByRole('heading', { name: /welcome back/i }).length).toBeGreaterThan(0);
  });

  it('redirects authenticated users away from /login to /dashboard', async () => {
    setStoredAuth('valid.jwt.token', { _id: '1', name: 'Admin', email: 'admin@example.com' });
    studentApi.getStudents.mockResolvedValue({
      status: 'success',
      data: [],
      pagination: { totalRecords: 0, currentPage: 1, pageSize: 5, totalPages: 0 },
    });

    renderWithRouter('/login');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /overview/i })).toBeInTheDocument();
    });
  });

  it('validates login form, toggles password visibility, and signs in successfully', async () => {
    const user = userEvent.setup();
    authApi.loginUser.mockResolvedValue({
      status: 'success',
      token: 'jwt.login.token',
      user: { _id: 'u1', name: 'Student Admin', email: 'admin@example.com' },
    });
    studentApi.getStudents.mockResolvedValue({
      status: 'success',
      data: [],
      pagination: { totalRecords: 0, currentPage: 1, pageSize: 5, totalPages: 0 },
    });

    renderWithRouter('/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    const pwInput = screen.getByLabelText(/^password$/i);
    expect(pwInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(pwInput).toHaveAttribute('type', 'text');

    await user.type(screen.getByLabelText(/email address/i), 'admin@example.com');
    await user.type(pwInput, 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /overview/i })).toBeInTheDocument();
    });
    expect(getStoredToken()).toBe('jwt.login.token');
    expect(getStoredUser()).toEqual({
      _id: 'u1',
      name: 'Student Admin',
      email: 'admin@example.com',
    });
  });

  it('validates registration minimum password length and displays duplicate email errors', async () => {
    const user = userEvent.setup();
    const dupErr = new Error('An account with this email already exists');
    dupErr.status = 409;
    authApi.registerUser.mockRejectedValue(dupErr);

    renderWithRouter('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Student Admin');
    await user.type(screen.getByLabelText(/email address/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPassword123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'An account with this email already exists'
      );
    });
  });
});

describe('Dashboard & Student Management Workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setStoredAuth('valid.jwt.token', { _id: '1', name: 'Admin', email: 'admin@example.com' });
  });

  it('computes Dashboard totals from backend pagination metadata rather than current page length', async () => {
    studentApi.getStudents.mockImplementation(async (params) => {
      if (params.isActive === 'true') {
        return { status: 'success', data: [], pagination: { totalRecords: 18 } };
      }
      if (params.isActive === 'false') {
        return { status: 'success', data: [], pagination: { totalRecords: 7 } };
      }
      return {
        status: 'success',
        data: [
          {
            _id: 's1',
            name: 'Prajwal Sharma',
            rollNumber: 'STU001',
            email: 'prajwal@example.com',
            enrolledAt: '2026-12-01T00:00:00.000Z',
            isActive: true,
          },
        ],
        pagination: { totalRecords: 25, currentPage: 1, pageSize: 5, totalPages: 5 },
      };
    });

    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByText('25')).toBeInTheDocument();
      expect(screen.getByText('18')).toBeInTheDocument();
      expect(screen.getByText('7')).toBeInTheDocument();
      expect(screen.getByText('Prajwal Sharma')).toBeInTheDocument();
    });
  });

  it('lists students, creates a student, and confirms deletion via dialog', async () => {
    const user = userEvent.setup();
    let records = [
      {
        _id: 's1',
        name: 'Aarav Mehta',
        rollNumber: 'STU001',
        email: 'aarav@example.com',
        marks: [{ subject: 'Math', score: 90 }],
        enrolledAt: '2026-12-01T00:00:00.000Z',
        isActive: true,
      },
    ];

    studentApi.getStudents.mockImplementation(async () => ({
      status: 'success',
      data: records,
      pagination: {
        totalRecords: records.length,
        currentPage: 1,
        pageSize: 10,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }));

    studentApi.createStudent.mockImplementation(async (payload) => {
      const created = {
        _id: 's2',
        ...payload,
        enrolledAt: new Date().toISOString(),
      };
      records = [created, ...records];
      return created;
    });

    studentApi.deleteStudent.mockImplementation(async (id) => {
      records = records.filter((item) => item._id !== id);
      return { status: 'success', message: 'Student deleted successfully' };
    });

    renderWithRouter('/students');

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();
    });

    // Create flow inside modal dialog
    await user.click(screen.getByRole('button', { name: /add student/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/full name/i), 'Neha Verma');
    await user.type(within(dialog).getByLabelText(/roll number/i), 'STU002');
    await user.type(within(dialog).getByLabelText(/email address/i), 'neha@example.com');
    await user.click(within(dialog).getByRole('button', { name: /create student/i }));

    await waitFor(() => {
      expect(screen.getByText('Neha Verma')).toBeInTheDocument();
    });

    // Status filter triggers server-side query with isActive param
    await user.selectOptions(screen.getByLabelText(/filter by status/i), 'true');
    await waitFor(() => {
      expect(studentApi.getStudents).toHaveBeenLastCalledWith(
        expect.objectContaining({ isActive: 'true', page: 1 })
      );
    });

    // Delete confirmation flow
    await user.click(screen.getByRole('button', { name: /delete neha verma/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/permanently delete "neha verma"/i);
    await user.click(screen.getByRole('button', { name: /^delete student$/i }));

    await waitFor(() => {
      expect(screen.queryByText('Neha Verma')).not.toBeInTheDocument();
    });
  });
});
