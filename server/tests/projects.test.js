const { api, connect, clear, disconnect, registerUser, createProject, addMember } = require('./helpers');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

describe('projects and members', () => {
  test('creator becomes owner and first member', async () => {
    const owner = await registerUser('Owner');
    const project = await createProject(owner, 'Campus App');

    expect(project.name).toBe('Campus App');
    expect(project.isOwner).toBe(true);
    expect(project.members).toHaveLength(1);
  });

  test('lists only projects the user belongs to', async () => {
    const a = await registerUser('Alice');
    const b = await registerUser('Bob');
    await createProject(a, 'Alice project');
    await createProject(b, 'Bob project');

    const res = await api().get('/api/projects').set('Authorization', a.auth);
    expect(res.status).toBe(200);
    expect(res.body.projects.map((p) => p.name)).toEqual(['Alice project']);
  });

  test('owner adds a member by email', async () => {
    const owner = await registerUser('Owner');
    const member = await registerUser('Member');
    const project = await createProject(owner);

    const updated = await addMember(owner, project._id, member);
    expect(updated.members.map((m) => m.email)).toContain(member.user.email);

    // The member can now see the project
    const res = await api().get(`/api/projects/${project._id}`).set('Authorization', member.auth);
    expect(res.status).toBe(200);
    expect(res.body.project.isOwner).toBe(false);
  });

  test('adding the same member twice returns 409', async () => {
    const owner = await registerUser('Owner');
    const member = await registerUser('Member');
    const project = await createProject(owner);
    await addMember(owner, project._id, member);

    const res = await api()
      .post(`/api/projects/${project._id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: member.user.email });
    expect(res.status).toBe(409);
  });

  test('adding an unknown email returns 404', async () => {
    const owner = await registerUser('Owner');
    const project = await createProject(owner);
    const res = await api()
      .post(`/api/projects/${project._id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: 'nobody@test.dev' });
    expect(res.status).toBe(404);
  });

  test('a member cannot add members (403)', async () => {
    const owner = await registerUser('Owner');
    const member = await registerUser('Member');
    const other = await registerUser('Other');
    const project = await createProject(owner);
    await addMember(owner, project._id, member);

    const res = await api()
      .post(`/api/projects/${project._id}/members`)
      .set('Authorization', member.auth)
      .send({ email: other.user.email });
    expect(res.status).toBe(403);
  });

  test('a non-member gets 404, not 403', async () => {
    const owner = await registerUser('Owner');
    const stranger = await registerUser('Stranger');
    const project = await createProject(owner);

    const res = await api().get(`/api/projects/${project._id}`).set('Authorization', stranger.auth);
    expect(res.status).toBe(404);
  });

  test('owner removes a member, but cannot remove themselves', async () => {
    const owner = await registerUser('Owner');
    const member = await registerUser('Member');
    const project = await createProject(owner);
    await addMember(owner, project._id, member);

    const removed = await api()
      .delete(`/api/projects/${project._id}/members/${member.user._id}`)
      .set('Authorization', owner.auth);
    expect(removed.status).toBe(200);
    expect(removed.body.project.members).toHaveLength(1);

    const self = await api()
      .delete(`/api/projects/${project._id}/members/${owner.user._id}`)
      .set('Authorization', owner.auth);
    expect(self.status).toBe(422);
  });
});
