export const STATUSES = ['open', 'in-progress', 'resolved', 'closed'];
export const PRIORITIES = ['critical', 'high', 'medium', 'low'];
export const RESOLUTIONS = ['fixed', 'cant-reproduce', 'duplicate', 'wont-fix'];

export const STATUS_LABEL = {
  open: 'Open',
  'in-progress': 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export const PRIORITY_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };

export const RESOLUTION_LABEL = {
  fixed: 'Fixed',
  'cant-reproduce': "Can't reproduce",
  duplicate: 'Duplicate',
  'wont-fix': "Won't fix",
};

export const LABELS = ['frontend', 'backend', 'ui', 'database', 'security', 'performance'];
export const LABEL_TEXT = {
  frontend: 'Frontend',
  backend: 'Backend',
  ui: 'UI',
  database: 'Database',
  security: 'Security',
  performance: 'Performance',
};

/* Mirror of the server's workflow (server/src/utils/statusFlow.js). The UI uses it
   to grey out invalid drops and menu items; the server still has the final say. */
export const TRANSITIONS = {
  open: ['in-progress'],
  'in-progress': ['resolved', 'open'],
  resolved: ['closed', 'in-progress'],
  closed: ['open'],
};
export const canMove = (from, to) => (TRANSITIONS[from] || []).includes(to);
