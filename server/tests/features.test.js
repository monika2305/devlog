const { api, connect, clear, disconnect, registerUser, createProject, addMember, createIssue } = require('./helpers');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

async function team() {
  const owner = await registerUser('Owner');
  const member = await registerUser('Member');
  const stranger = await registerUser('Stranger');
  const project = await createProject(owner, 'Campus App');
  await addMember(owner, project._id, member);
  return { owner, member, stranger, project };
}

const DAY = 24 * 36e5;
const daysFromNow = (n) => new Date(Date.now() + n * DAY).toISOString();
const as = (user) => (req) => req.set('Authorization', user.auth);
const patch = (user, id, body) => api().patch(`/api/issues/${id}`).set('Authorization', user.auth).send(body);

describe('due dates and labels', () => {
  test('stores due date and labels, and validates them', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id, { dueDate: daysFromNow(3), labels: ['frontend', 'ui'] });
    expect(issue.labels).toEqual(['frontend', 'ui']);
    expect(issue.dueDate).toBeTruthy();

    const bad = await api()
      .post(`/api/projects/${project._id}/issues`)
      .set('Authorization', owner.auth)
      .send({ title: 'Valid title', dueDate: 'next tuesday', labels: ['frontend', 'blockchain'] });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.body.details)).toEqual(expect.arrayContaining(['dueDate', 'labels']));
  });

  test('changing due date and labels is logged in the activity', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);
    const res = await patch(owner, issue._id, { dueDate: '2030-01-15', labels: ['backend'] });
    expect(res.status).toBe(200);
    const types = res.body.issue.activity.map((a) => a.type);
    expect(types).toEqual(expect.arrayContaining(['due', 'labels']));
    expect(res.body.issue.activity.find((a) => a.type === 'due').to).toBe('2030-01-15');

    // Clearing the due date
    const cleared = await patch(owner, issue._id, { dueDate: null });
    expect(cleared.body.issue.dueDate).toBeNull();
  });

  test('filters by label and overdue, and sorts by due date with no-date issues last', async () => {
    const { owner, project } = await team();
    await createIssue(owner, project._id, { title: 'Overdue frontend bug', dueDate: daysFromNow(-2), labels: ['frontend'] });
    await createIssue(owner, project._id, { title: 'Due soon backend bug', dueDate: daysFromNow(1), labels: ['backend'] });
    await createIssue(owner, project._id, { title: 'No due date bug' });

    const list = (query) => as(owner)(api().get(`/api/projects/${project._id}/issues`).query(query));

    const frontend = await list({ label: 'frontend' });
    expect(frontend.body.items.map((i) => i.title)).toEqual(['Overdue frontend bug']);

    const overdue = await list({ overdue: 'true' });
    expect(overdue.body.total).toBe(1);
    expect(overdue.body.items[0].title).toBe('Overdue frontend bug');

    const byDue = await list({ sort: 'due' });
    expect(byDue.body.items.map((i) => i.title)).toEqual(['Overdue frontend bug', 'Due soon backend bug', 'No due date bug']);

    expect((await list({ label: 'blockchain' })).status).toBe(422);
  });

  test('a resolved issue is no longer overdue', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id, { dueDate: daysFromNow(-5) });
    await patch(owner, issue._id, { status: 'in-progress' });
    await patch(owner, issue._id, { status: 'resolved', resolution: 'fixed' });
    const res = await as(owner)(api().get(`/api/projects/${project._id}/issues`).query({ overdue: 'true' }));
    expect(res.body.total).toBe(0);
  });

  test('overdue issues appear in stats and attention', async () => {
    const { owner, member, project } = await team();
    await createIssue(owner, project._id, { title: 'Late fix', priority: 'low', assignee: member.user._id, dueDate: daysFromNow(-1) });
    const res = await as(owner)(api().get(`/api/projects/${project._id}/stats`));
    expect(res.body.overdueOpen).toBe(1);
    expect(res.body.attention[0]).toEqual(expect.objectContaining({ title: 'Late fix', reason: 'overdue' }));
  });
});

describe('Kanban board', () => {
  test('groups every issue by status', async () => {
    const { owner, project } = await team();
    const a = await createIssue(owner, project._id, { title: 'First' });
    await createIssue(owner, project._id, { title: 'Second' });
    await patch(owner, a._id, { status: 'in-progress' });

    const res = await as(owner)(api().get(`/api/projects/${project._id}/board`));
    expect(res.status).toBe(200);
    expect(res.body.columns.open.map((i) => i.title)).toEqual(['Second']);
    expect(res.body.columns['in-progress'].map((i) => i.title)).toEqual(['First']);
    expect(res.body.columns.resolved).toEqual([]);
  });

  test('non-members cannot see the board', async () => {
    const { stranger, project } = await team();
    expect((await as(stranger)(api().get(`/api/projects/${project._id}/board`))).status).toBe(404);
  });
});

describe('CSV export', () => {
  test('exports the filtered list with a header row and escapes formulas', async () => {
    const { owner, project } = await team();
    await createIssue(owner, project._id, { title: '=HYPERLINK("evil") in title', priority: 'high', labels: ['security'] });
    await createIssue(owner, project._id, { title: 'Low priority thing', priority: 'low' });

    const res = await as(owner)(api().get(`/api/projects/${project._id}/issues/export`).query({ priority: 'high' }));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/campus-app-issues\.csv/);

    const lines = res.text.replace(/^﻿/, '').split('\r\n');
    expect(lines[0]).toMatch(/^"ID","Title","Status","Priority"/);
    expect(lines).toHaveLength(2); // header + the one high-priority issue
    expect(lines[1]).toContain(`"'=HYPERLINK(""evil"") in title"`);
    expect(lines[1]).toContain('"security"');
  });
});

describe('notifications', () => {
  const bell = (user) => as(user)(api().get('/api/notifications'));

  test('assigning someone notifies them, but not the person who assigned', async () => {
    const { owner, member, project } = await team();
    await createIssue(owner, project._id, { title: 'Fix login', assignee: member.user._id });

    const mine = await bell(member);
    expect(mine.body.unreadCount).toBe(1);
    expect(mine.body.items[0]).toEqual(expect.objectContaining({ type: 'assigned', issueTitle: 'Fix login', read: false }));
    expect(mine.body.items[0].actor.name).toBe('Owner');

    expect((await bell(owner)).body.unreadCount).toBe(0);
  });

  test('a comment notifies the reporter and the assignee, never the commenter', async () => {
    const { owner, member, project } = await team();
    const third = await registerUser('Third');
    await addMember(owner, project._id, third);
    const issue = await createIssue(owner, project._id, { assignee: member.user._id });

    await as(third)(api().post(`/api/issues/${issue._id}/comments`).send({ text: 'I see this too' }));

    expect((await bell(owner)).body.items.map((n) => n.type)).toEqual(['comment']);
    expect((await bell(member)).body.items.map((n) => n.type)).toEqual(['comment', 'assigned']);
    expect((await bell(third)).body.unreadCount).toBe(0);
  });

  test('a status change notifies the reporter', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id, { assignee: member.user._id });
    await patch(member, issue._id, { status: 'in-progress' });

    const res = await bell(owner);
    expect(res.body.items[0]).toEqual(expect.objectContaining({ type: 'status', detail: 'open>in-progress' }));
  });

  test('mark one as read, mark all as read, and cannot touch someone else\'s', async () => {
    const { owner, member, project } = await team();
    await createIssue(owner, project._id, { title: 'One', assignee: member.user._id });
    await createIssue(owner, project._id, { title: 'Two', assignee: member.user._id });

    const { items } = (await bell(member)).body;
    const one = await as(member)(api().patch(`/api/notifications/${items[0]._id}/read`));
    expect(one.status).toBe(200);
    expect((await bell(member)).body.unreadCount).toBe(1);

    // The owner cannot mark the member's notification
    expect((await as(owner)(api().patch(`/api/notifications/${items[1]._id}/read`))).status).toBe(404);

    const all = await as(member)(api().patch('/api/notifications/read-all'));
    expect(all.body.updated).toBe(1);
    expect((await bell(member)).body.unreadCount).toBe(0);
  });

  test('deleting an issue removes its notifications', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id, { assignee: member.user._id });
    await as(owner)(api().delete(`/api/issues/${issue._id}`));
    expect((await bell(member)).body.items).toHaveLength(0);
  });
});

describe('search (command palette)', () => {
  test('finds issues and projects only from my own projects', async () => {
    const { owner, stranger, project } = await team();
    await createIssue(owner, project._id, { title: 'Login button not responding' });
    const strangerProject = await createProject(stranger, 'Secret Login Project');
    await createIssue(stranger, strangerProject._id, { title: 'Login secret issue' });

    const res = await as(owner)(api().get('/api/search').query({ q: 'login' }));
    expect(res.status).toBe(200);
    expect(res.body.issues.map((i) => i.title)).toEqual(['Login button not responding']);
    expect(res.body.issues[0].projectName).toBe('Campus App');
    expect(res.body.projects).toEqual([]);

    const byProject = await as(owner)(api().get('/api/search').query({ q: 'campus' }));
    expect(byProject.body.projects.map((p) => p.name)).toEqual(['Campus App']);

    expect((await as(owner)(api().get('/api/search'))).status).toBe(422);
  });
});

describe('analytics', () => {
  test('weekly trend, resolution time, labels and contribution', async () => {
    const { owner, member, project } = await team();
    const a = await createIssue(owner, project._id, { priority: 'high', labels: ['frontend'] });
    await createIssue(member, project._id, { labels: ['frontend', 'backend'] });
    await patch(member, a._id, { status: 'in-progress' });
    await patch(member, a._id, { status: 'resolved', resolution: 'fixed' });
    await as(member)(api().post(`/api/issues/${a._id}/comments`).send({ text: 'Fixed in #12' }));

    const res = await as(owner)(api().get(`/api/projects/${project._id}/analytics`));
    expect(res.status).toBe(200);
    expect(res.body.weekly).toHaveLength(8);
    const thisWeek = res.body.weekly[7];
    expect(thisWeek).toEqual(expect.objectContaining({ reported: 2, resolved: 1 }));

    expect(res.body.resolveByPriority.find((r) => r.priority === 'high').count).toBe(1);
    expect(res.body.byLabel.find((l) => l.label === 'frontend').count).toBe(2);

    const m = res.body.contributors.find((c) => c.name === 'Member');
    expect(m).toEqual(expect.objectContaining({ reported: 1, resolved: 1, comments: 1 }));
    expect(res.body.contributors.find((c) => c.name === 'Owner').reported).toBe(1);
  });
});
