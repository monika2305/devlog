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
  analytics: (id) => client.get(`/projects/${id}/analytics`).then((r) => r.data),
  board: (id) => client.get(`/projects/${id}/board`).then((r) => r.data.columns),
  pulse: (id) => client.get(`/projects/${id}/pulse`).then((r) => r.data),
};

export const duplicateApi = {
  scan: (projectId) => client.get(`/projects/${projectId}/duplicates`).then((r) => r.data),
  mark: (issueId, originalId) => client.post(`/issues/${issueId}/duplicate`, { originalId }).then((r) => r.data),
  unlink: (issueId) => client.delete(`/issues/${issueId}/duplicate`).then((r) => r.data),
  notDuplicate: (issueId, otherId) => client.post(`/issues/${issueId}/not-duplicate`, { otherId }),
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
  /** Downloads the filtered list as CSV (sent with the auth header, so not a plain link). */
  exportCsv: async (projectId, params) => {
    const res = await client.get(`/projects/${projectId}/issues/export`, { params, responseType: 'blob' });
    const match = /filename="([^"]+)"/.exec(res.headers['content-disposition'] || '');
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = match ? match[1] : 'issues.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

export const notificationApi = {
  list: (params) => client.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => client.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => client.patch('/notifications/read-all').then((r) => r.data),
};

export const searchApi = {
  search: (q, signal) => client.get('/search', { params: { q }, signal }).then((r) => r.data),
};
