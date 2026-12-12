const { api, connect, clear, disconnect, registerUser, createProject, addMember, createIssue } = require('./helpers');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

/** Owner + member in one project. */
async function team() {
  const owner = await registerUser('Owner');
  const member = await registerUser('Member');
  const stranger = await registerUser('Stranger');
  const project = await createProject(owner);
  await addMember(owner, project._id, member);
  return { owner, member, stranger, project };
}

const patch = (user, id, body) => api().patch(`/api/issues/${id}`).set('Authorization', user.auth).send(body);

describe('issue CRUD', () => {
  test('creates an issue with bug fields and a "created" activity entry', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id, {
      title: 'Login button not responding',
      stepsToReproduce: '1. Open /login 2. Click Log in',
      expectedBehavior: 'Logged in',
      actualBehavior: 'Nothing happens',
      environment: 'Chrome, Windows 11',
      priority: 'critical',
      assignee: member.user._id,
    });

    expect(issue.status).toBe('open');
    expect(issue.priority).toBe('critical');
    expect(issue.assignee.name).toBe('Member');
    expect(issue.activity).toHaveLength(1);
    expect(issue.activity[0].type).toBe('created');
  });

  test('rejects invalid input with 422', async () => {
    const { owner, project } = await team();
    const res = await api()
      .post(`/api/projects/${project._id}/issues`)
      .set('Authorization', owner.auth)
      .send({ title: 'ab', priority: 'urgent', linkedUrl: 'not a url' });

    expect(res.status).toBe(422);
    expect(Object.keys(res.body.details)).toEqual(expect.arrayContaining(['title', 'priority', 'linkedUrl']));
  });

  test('cannot assign someone outside the project', async () => {
    const { owner, stranger, project } = await team();
    const res = await api()
      .post(`/api/projects/${project._id}/issues`)
      .set('Authorization', owner.auth)
      .send({ title: 'Valid title', assignee: stranger.user._id });
    expect(res.status).toBe(422);
    expect(res.body.details.assignee).toBeDefined();
  });

  test('reads an issue with permissions for the current user', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id);

    const res = await api().get(`/api/issues/${issue._id}`).set('Authorization', member.auth);
    expect(res.status).toBe(200);
    expect(res.body.allowedNextStatuses).toEqual(['in-progress']);
    expect(res.body.canDelete).toBe(false);
  });

  test('updates fields and logs priority and assignee changes', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id);

    const res = await patch(owner, issue._id, { title: 'Updated title', priority: 'high', assignee: member.user._id });
    expect(res.status).toBe(200);
    expect(res.body.issue.title).toBe('Updated title');
    const types = res.body.issue.activity.map((a) => a.type);
    expect(types).toEqual(['created', 'priority', 'assignee']);
    expect(res.body.issue.activity[2].to).toBe('Member');
  });

  test('adds a comment', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id);

    const res = await api()
      .post(`/api/issues/${issue._id}/comments`)
      .set('Authorization', member.auth)
      .send({ text: 'I can reproduce this on Firefox too.' });
    expect(res.status).toBe(201);
    expect(res.body.issue.comments).toHaveLength(1);
    expect(res.body.issue.comments[0].author.name).toBe('Member');
  });
});

describe('delete rule', () => {
  test('the creator can delete their issue', async () => {
    const { member, project } = await team();
    const issue = await createIssue(member, project._id);
    const res = await api().delete(`/api/issues/${issue._id}`).set('Authorization', member.auth);
    expect(res.status).toBe(204);
  });

  test('the project owner can delete any issue', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(member, project._id);
    const res = await api().delete(`/api/issues/${issue._id}`).set('Authorization', owner.auth);
    expect(res.status).toBe(204);
  });

  test('another member cannot delete it (403)', async () => {
    const { owner, member, project } = await team();
    const issue = await createIssue(owner, project._id);
    const res = await api().delete(`/api/issues/${issue._id}`).set('Authorization', member.auth);
    expect(res.status).toBe(403);
  });
});

describe('access control', () => {
  test('a non-member gets 404 on every issue route', async () => {
    const { owner, stranger, project } = await team();
    const issue = await createIssue(owner, project._id);
    const as = (req) => req.set('Authorization', stranger.auth);

    expect((await as(api().get(`/api/issues/${issue._id}`))).status).toBe(404);
    expect((await as(api().patch(`/api/issues/${issue._id}`).send({ title: 'Hacked title' }))).status).toBe(404);
    expect((await as(api().delete(`/api/issues/${issue._id}`))).status).toBe(404);
    expect((await as(api().post(`/api/issues/${issue._id}/comments`).send({ text: 'hi' }))).status).toBe(404);
    expect((await as(api().get(`/api/projects/${project._id}/issues`))).status).toBe(404);
    expect((await as(api().get(`/api/projects/${project._id}/stats`))).status).toBe(404);
  });

  test('requests without a token get 401', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);
    expect((await api().get(`/api/issues/${issue._id}`)).status).toBe(401);
    expect((await api().get(`/api/projects/${project._id}/issues`)).status).toBe(401);
  });

  test('a malformed id returns 404 instead of crashing', async () => {
    const { owner } = await team();
    const res = await api().get('/api/issues/not-an-id').set('Authorization', owner.auth);
    expect(res.status).toBe(404);
  });
});

describe('status workflow', () => {
  test('follows open -> in-progress -> resolved -> closed and logs each step', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);

    expect((await patch(owner, issue._id, { status: 'in-progress' })).status).toBe(200);
    const resolved = await patch(owner, issue._id, { status: 'resolved', resolution: 'fixed' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.issue.resolution).toBe('fixed');
    expect(resolved.body.issue.resolvedAt).toBeTruthy();

    const closed = await patch(owner, issue._id, { status: 'closed' });
    expect(closed.body.issue.status).toBe('closed');
    expect(closed.body.allowedNextStatuses).toEqual(['open']);

    const statusSteps = closed.body.issue.activity.filter((a) => a.type === 'status').map((a) => `${a.from}>${a.to}`);
    expect(statusSteps).toEqual(['open>in-progress', 'in-progress>resolved', 'resolved>closed']);
  });

  test('blocks an invalid jump with 422', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);
    const res = await patch(owner, issue._id, { status: 'closed' });
    expect(res.status).toBe(422);
    expect(res.body.message).toMatch(/Cannot move/);
  });

  test('resolving needs a resolution', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);
    await patch(owner, issue._id, { status: 'in-progress' });
    const res = await patch(owner, issue._id, { status: 'resolved' });
    expect(res.status).toBe(422);
    expect(res.body.details.resolution).toBeDefined();
  });

  test('reopening clears the resolution', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);
    await patch(owner, issue._id, { status: 'in-progress' });
    await patch(owner, issue._id, { status: 'resolved', resolution: 'fixed' });
    const reopened = await patch(owner, issue._id, { status: 'in-progress' });
    expect(reopened.body.issue.resolution).toBeNull();
    expect(reopened.body.issue.resolvedAt).toBeNull();
  });
});

describe('listing: filters, search, pagination', () => {
  test('filters, searches and paginates with correct totals', async () => {
    const { owner, member, project } = await team();
    for (let i = 1; i <= 12; i += 1) {
      await createIssue(owner, project._id, {
        title: `Bug number ${i}`,
        priority: i % 2 ? 'high' : 'low',
        assignee: i <= 3 ? member.user._id : undefined,
      });
    }
    await createIssue(owner, project._id, { title: 'Login page crashes', priority: 'critical' });

    const list = (query) => api().get(`/api/projects/${project._id}/issues`).query(query).set('Authorization', owner.auth);

    const page1 = await list({ limit: 5, page: 1 });
    expect(page1.body.items).toHaveLength(5);
    expect(page1.body.total).toBe(13);
    expect(page1.body.totalPages).toBe(3);

    // The total must reflect the filter, not the whole project
    const high = await list({ priority: 'high', limit: 5 });
    expect(high.body.total).toBe(6);
    expect(high.body.items.every((i) => i.priority === 'high')).toBe(true);

    const mine = await list({ assignee: member.user._id });
    expect(mine.body.total).toBe(3);

    const unassigned = await list({ assignee: 'unassigned' });
    expect(unassigned.body.total).toBe(10);

    const search = await list({ search: 'login' });
    expect(search.body.items.map((i) => i.title)).toEqual(['Login page crashes']);

    // Regex characters in the search box must not break the query
    expect((await list({ search: '(bug[' })).status).toBe(200);

    const byPriority = await list({ sort: 'priority', limit: 1 });
    expect(byPriority.body.items[0].priority).toBe('critical');

    expect((await list({ status: 'archived' })).status).toBe(422);
  });
});

describe('duplicate detection endpoint', () => {
  test('warns about similar open issues in the same project only', async () => {
    const { owner, member, project } = await team();
    await createIssue(owner, project._id, { title: 'Login button not responding', assignee: member.user._id });
    await createIssue(owner, project._id, { title: 'Dark mode colours wrong' });

    const otherProject = await createProject(owner, 'Other project');
    await createIssue(owner, otherProject._id, { title: 'Login functionality broken' });

    const res = await api()
      .get(`/api/projects/${project._id}/issues/similar`)
      .query({ title: 'Unable to log in' })
      .set('Authorization', owner.auth);

    expect(res.status).toBe(200);
    expect(res.body.matches).toHaveLength(1);
    expect(res.body.matches[0].title).toBe('Login button not responding');
    expect(res.body.matches[0].assignee.name).toBe('Member');
  });

  test('ignores closed issues', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id, { title: 'Login button not responding' });
    await patch(owner, issue._id, { status: 'in-progress' });
    await patch(owner, issue._id, { status: 'resolved', resolution: 'fixed' });
    await patch(owner, issue._id, { status: 'closed' });

    const res = await api()
      .get(`/api/projects/${project._id}/issues/similar`)
      .query({ title: 'Unable to log in' })
      .set('Authorization', owner.auth);
    expect(res.body.matches).toHaveLength(0);
  });
});

describe('resolution guard', () => {
  test('PATCH resolution: null on a resolved issue returns 422 and leaves resolution unchanged', async () => {
    const { owner, project } = await team();
    const issue = await createIssue(owner, project._id);
    await patch(owner, issue._id, { status: 'in-progress' });
    await patch(owner, issue._id, { status: 'resolved', resolution: 'fixed' });

    const res = await patch(owner, issue._id, { resolution: null });
    expect(res.status).toBe(422);
    expect(res.body.details.resolution).toBeDefined();

    const check = await api().get(`/api/issues/${issue._id}`).set('Authorization', owner.auth);
    expect(check.body.issue.resolution).toBe('fixed');
  });
});

describe('stats', () => {
  test('counts by status and priority, open issues by assignee, average resolve time', async () => {
    const { owner, member, project } = await team();
    await createIssue(owner, project._id, { priority: 'critical', assignee: member.user._id });
    await createIssue(owner, project._id, { priority: 'low' });
    const done = await createIssue(owner, project._id, { priority: 'high' });
    await patch(owner, done._id, { status: 'in-progress' });
    await patch(owner, done._id, { status: 'resolved', resolution: 'fixed' });

    const res = await api().get(`/api/projects/${project._id}/stats`).set('Authorization', owner.auth);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.byStatus).toEqual({ open: 2, 'in-progress': 0, resolved: 1, closed: 0 });
    expect(res.body.openByPriority.critical).toBe(1);
    expect(res.body.openByPriority.high).toBe(0);
    expect(res.body.openByAssignee).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'Member', count: 1 }),
        expect.objectContaining({ name: 'Unassigned', count: 1 }),
      ])
    );
    expect(res.body.resolvedCount).toBe(1);
    expect(res.body.avgResolveHours).toEqual(expect.any(Number));

    // KPI numbers
    expect(res.body.active).toBe(2);
    expect(res.body.highPriorityOpen).toBe(1); // the critical one (the high one is resolved)
    expect(res.body.unassignedOpen).toBe(1);
    expect(res.body.completionRate).toBe(33);

    // Attention: the critical open issue is flagged
    expect(res.body.attention.map((a) => a.priority)).toContain('critical');

    // Recent activity is newest first and names the actor
    expect(res.body.recentActivity.length).toBeGreaterThan(0);
    expect(res.body.recentActivity).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: 'status', to: 'resolved', actor: 'Owner' })])
    );
    const times = res.body.recentActivity.map((a) => new Date(a.createdAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));

    // No password hash anywhere in the response
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2[aby]\$/);
  });

  test('flags a critical unassigned issue as needing attention', async () => {
    const { owner, project } = await team();
    await createIssue(owner, project._id, { title: 'Payments down', priority: 'critical' });
    await createIssue(owner, project._id, { title: 'Typo in footer', priority: 'low' });

    const res = await api().get(`/api/projects/${project._id}/stats`).set('Authorization', owner.auth);
    expect(res.body.attention).toHaveLength(1);
    expect(res.body.attention[0]).toEqual(expect.objectContaining({ title: 'Payments down', reason: 'unassigned' }));
  });
});
