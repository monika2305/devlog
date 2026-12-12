const { api, connect, clear, disconnect, registerUser, createProject, addMember, createIssue } = require('./helpers');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

async function team() {
  const owner = await registerUser('Owner');
  const member = await registerUser('Member');
  const project = await createProject(owner, 'Campus App');
  await addMember(owner, project._id, member);
  return { owner, member, project };
}

const DAY = 24 * 36e5;
const as = (user) => (req) => req.set('Authorization', user.auth);
const patch = (user, id, body) => api().patch(`/api/issues/${id}`).set('Authorization', user.auth).send(body);

describe('Duplicate Detective', () => {
  test('scan finds likely duplicate pairs, best first, oldest report as the original', async () => {
    const { owner, project } = await team();
    await createIssue(owner, project._id, { title: 'Login button not responding' });
    await createIssue(owner, project._id, { title: 'Unable to log in' });
    await createIssue(owner, project._id, { title: 'Dark mode colours wrong' });

    const res = await as(owner)(api().get(`/api/projects/${project._id}/duplicates`));
    expect(res.status).toBe(200);
    expect(res.body.scanned).toBe(3);
    expect(res.body.pairs).toHaveLength(1);
    expect(res.body.pairs[0].original.title).toBe('Login button not responding');
    expect(res.body.pairs[0].duplicate.title).toBe('Unable to log in');
    expect(res.body.pairs[0].score).toBeGreaterThanOrEqual(0.5);
    expect(res.body.pairs[0].shared).toContain('login');
  });

  test('marking a duplicate links both issues and logs it', async () => {
    const { owner, project } = await team();
    const original = await createIssue(owner, project._id, { title: 'Login button not responding' });
    const dup = await createIssue(owner, project._id, { title: 'Unable to log in' });

    const res = await as(owner)(api().post(`/api/issues/${dup._id}/duplicate`).send({ originalId: original._id }));
    expect(res.status).toBe(200);
    expect(res.body.issue.duplicateOf.title).toBe('Login button not responding');
    expect(res.body.issue.activity.at(-1)).toEqual(expect.objectContaining({ type: 'duplicate', to: 'Login button not responding' }));

    const orig = await as(owner)(api().get(`/api/issues/${original._id}`));
    expect(orig.body.duplicates.map((d) => d.title)).toEqual(['Unable to log in']);

    // The linked pair no longer appears in the scan, and shows as a group instead
    const scan = await as(owner)(api().get(`/api/projects/${project._id}/duplicates`));
    expect(scan.body.pairs).toHaveLength(0);
    expect(scan.body.linked[0]).toEqual(expect.objectContaining({ count: 1 }));
    expect(scan.body.linked[0].original.title).toBe('Login button not responding');
  });

  test('unlinking removes the link', async () => {
    const { owner, project } = await team();
    const original = await createIssue(owner, project._id, { title: 'Login button not responding' });
    const dup = await createIssue(owner, project._id, { title: 'Unable to log in' });
    await as(owner)(api().post(`/api/issues/${dup._id}/duplicate`).send({ originalId: original._id }));

    const res = await as(owner)(api().delete(`/api/issues/${dup._id}/duplicate`));
    expect(res.status).toBe(200);
    expect(res.body.issue.duplicateOf).toBeNull();
    expect((await as(owner)(api().delete(`/api/issues/${dup._id}/duplicate`))).status).toBe(422);
  });

  test('rejects linking to itself, to another project, or to a duplicate', async () => {
    const { owner, project } = await team();
    const a = await createIssue(owner, project._id, { title: 'Login button not responding' });
    const b = await createIssue(owner, project._id, { title: 'Unable to log in' });
    const c = await createIssue(owner, project._id, { title: 'Login broken again' });
    const other = await createProject(owner, 'Other');
    const foreign = await createIssue(owner, other._id, { title: 'Login issue elsewhere' });

    const link = (id, originalId) => as(owner)(api().post(`/api/issues/${id}/duplicate`).send({ originalId }));
    expect((await link(a._id, a._id)).status).toBe(422);
    expect((await link(a._id, foreign._id)).status).toBe(422);
    expect((await link(a._id, 'nope')).status).toBe(422);

    await link(b._id, a._id);
    // c cannot point at b, because b is itself a duplicate
    const chained = await link(c._id, b._id);
    expect(chained.status).toBe(422);
    expect(chained.body.message).toMatch(/Link to its original/);
    // a has duplicates, so a cannot itself become a duplicate
    expect((await link(a._id, c._id)).status).toBe(422);
  });

  test('"not a duplicate" hides the pair from future scans', async () => {
    const { owner, project } = await team();
    const a = await createIssue(owner, project._id, { title: 'Login button not responding' });
    const b = await createIssue(owner, project._id, { title: 'Unable to log in' });

    const res = await as(owner)(api().post(`/api/issues/${b._id}/not-duplicate`).send({ otherId: a._id }));
    expect(res.status).toBe(204);
    const scan = await as(owner)(api().get(`/api/projects/${project._id}/duplicates`));
    expect(scan.body.pairs).toHaveLength(0);
  });

  test('deleting an original clears the links pointing at it', async () => {
    const { owner, project } = await team();
    const original = await createIssue(owner, project._id, { title: 'Login button not responding' });
    const dup = await createIssue(owner, project._id, { title: 'Unable to log in' });
    await as(owner)(api().post(`/api/issues/${dup._id}/duplicate`).send({ originalId: original._id }));
    await as(owner)(api().delete(`/api/issues/${original._id}`));

    const res = await as(owner)(api().get(`/api/issues/${dup._id}`));
    expect(res.body.issue.duplicateOf).toBeNull();
  });
});

describe('Team Pulse', () => {
  test('per-member workload, load level and assignee suggestion', async () => {
    const { owner, member, project } = await team();
    // Member: 2 critical + 1 high open (load 3+3+2 = 8 -> overloaded), one of them overdue
    await createIssue(owner, project._id, { title: 'Payments down', priority: 'critical', assignee: member.user._id });
    await createIssue(owner, project._id, { title: 'Login down', priority: 'critical', assignee: member.user._id, dueDate: new Date(Date.now() - DAY).toISOString() });
    await createIssue(owner, project._id, { title: 'Slow search', priority: 'high', assignee: member.user._id });
    // Owner: one low issue, resolved this week
    const done = await createIssue(owner, project._id, { title: 'Typo', priority: 'low', assignee: owner.user._id });
    await patch(owner, done._id, { status: 'in-progress' });
    await patch(owner, done._id, { status: 'resolved', resolution: 'fixed' });
    // One unassigned
    await createIssue(owner, project._id, { title: 'Nobody owns me' });

    const res = await as(owner)(api().get(`/api/projects/${project._id}/pulse`));
    expect(res.status).toBe(200);

    const m = res.body.members.find((x) => x.name === 'Member');
    expect(m).toEqual(expect.objectContaining({ open: 3, urgent: 3, overdue: 1, loadScore: 8, load: 'overloaded' }));
    expect(m.topIssues[0].priority).toBe('critical');

    const o = res.body.members.find((x) => x.name === 'Owner');
    expect(o).toEqual(expect.objectContaining({ open: 0, resolvedThisWeek: 1, resolvedTotal: 1, load: 'light' }));
    expect(o.avgResolveHours).toEqual(expect.any(Number));
    expect(o.actionsThisWeek).toBeGreaterThan(0);

    // Busiest first, and the suggestion is the least loaded member
    expect(res.body.members[0].name).toBe('Member');
    expect(res.body.suggestion.name).toBe('Owner');
    expect(res.body.team).toEqual(expect.objectContaining({ open: 4, unassigned: 1, overloaded: 1, resolvedThisWeek: 1 }));
  });

  test('loadLevel thresholds', () => {
    const { loadLevel } = require('../src/controllers/pulseController');
    expect(loadLevel(0)).toBe('light');
    expect(loadLevel(2.5)).toBe('light');
    expect(loadLevel(3)).toBe('balanced');
    expect(loadLevel(6.5)).toBe('balanced');
    expect(loadLevel(7)).toBe('overloaded');
  });
});
