import apiClient from './axios';

const cleanQueryParams = (params = {}) => {
  const cleaned = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleaned[key] = typeof value === 'string' ? value.trim() : value;
    }
  }
  return cleaned;
};

export const getStudents = async (params = {}) => {
  const response = await apiClient.get('/students', {
    params: cleanQueryParams(params),
  });
  return response.data;
};

export const getStudentById = async (id) => {
  const response = await apiClient.get(`/students/${id}`);
  return response.data;
};

export const createStudent = async (payload) => {
  const response = await apiClient.post('/students', payload);
  return response.data;
};

export const updateStudent = async (id, payload) => {
  const response = await apiClient.put(`/students/${id}`, payload);
  return response.data;
};

export const patchStudent = async (id, payload) => {
  const response = await apiClient.patch(`/students/${id}`, payload);
  return response.data;
};

export const deleteStudent = async (id) => {
  const response = await apiClient.delete(`/students/${id}`);
  return response.data;
};
