const { api, connect, clear, disconnect, registerUser } = require('./helpers');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

describe('auth', () => {
  test('registers a user and never returns the password', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Monika', email: 'Monika@Test.dev', password: 'Password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('monika@test.dev');
    expect(res.body.user.password).toBeUndefined();
  });

  test('rejects a duplicate email with 409', async () => {
    const body = { name: 'Monika', email: 'dup@test.dev', password: 'Password123' };
    await api().post('/api/auth/register').send(body);
    const res = await api().post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
  });

  test('validates input with 422 and field details', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'M', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.details)).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('logs in with correct credentials', async () => {
    await api().post('/api/auth/register').send({ name: 'Rahul', email: 'rahul@test.dev', password: 'Password123' });
    const res = await api().post('/api/auth/login').send({ email: 'rahul@test.dev', password: 'Password123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  test('rejects a wrong password with 401', async () => {
    await api().post('/api/auth/register').send({ name: 'Rahul', email: 'rahul@test.dev', password: 'Password123' });
    const res = await api().post('/api/auth/login').send({ email: 'rahul@test.dev', password: 'Wrong12345' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  test('GET /me needs a valid token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);

    const user = await registerUser('Priya');
    const res = await api().get('/api/auth/me').set('Authorization', user.auth);
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Priya');
  });
});
