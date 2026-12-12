import client from './client';

/* All API calls in one place. Components never build URLs themselves. */

export const authApi = {
  register: (data) => client.post('/auth/register', data).then((r) => r.data),
  login: (data) => client.post('/auth/login', data).then((r) => r.data),
  me: () => client.get('/auth/me').then((r) => r.data),
};

export const projectApi = {
  list: () => client.get('/projects').then((r) => r.data.projects),
  create: (data) => client.post('/projects', data).then((r) => r.data.project),
  get: (id) => client.get(`/projects/${id}`).then((r) => r.data.project),
  addMember: (id, email) => client.post(`/projects/${id}/members`, { email }).then((r) => r.data.project),
  removeMember: (id, userId) => client.delete(`/projects/${id}/members/${userId}`).then((r) => r.data.project),
  stats: (id) => client.get(`/projects/${id}/stats`).then((r) => r.data),
};

export const issueApi = {
  list: (projectId, params, signal) =>
    client.get(`/projects/${projectId}/issues`, { params, signal }).then((r) => r.data),
  create: (projectId, data) => client.post(`/projects/${projectId}/issues`, data).then((r) => r.data),
  similar: (projectId, title, signal, excludeId) =>
    client
      .get(`/projects/${projectId}/issues/similar`, { params: { title, excludeId }, signal })
      .then((r) => r.data.matches),
  get: (id) => client.get(`/issues/${id}`).then((r) => r.data),
  update: (id, data) => client.patch(`/issues/${id}`, data).then((r) => r.data),
  remove: (id) => client.delete(`/issues/${id}`),
  comment: (id, text) => client.post(`/issues/${id}/comments`, { text }).then((r) => r.data),
};
