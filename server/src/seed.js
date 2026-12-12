/**
 * Fills the database with demo data for screenshots and quick testing.
 * WARNING: deletes all existing DevLog users, projects and issues first.
 *
 *   npm run seed
 *
 * Demo logins (password for both: Password123):
 *   monika@devlog.dev  - project owner
 *   rahul@devlog.dev   - project member
 */
const mongoose = require('mongoose');
const env = require('./config/env');
const User = require('./models/User');
const Project = require('./models/Project');
const { Issue } = require('./models/Issue');

const HOUR = 36e5;
const ago = (hours) => new Date(Date.now() - hours * HOUR);

async function seed() {
  await mongoose.connect(env.mongoUri);
  console.log(`[seed] Connected to "${mongoose.connection.name}"`);

  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Issue.deleteMany({})]);

  const [monika, rahul, priya] = await User.create([
    { name: 'Monika', email: 'monika@devlog.dev', password: 'Password123' },
    { name: 'Rahul', email: 'rahul@devlog.dev', password: 'Password123' },
    { name: 'Priya', email: 'priya@devlog.dev', password: 'Password123' },
  ]);

  const project = await Project.create({
    name: 'Campus Events App',
    description: 'Mobile-first web app for browsing and registering for college events.',
    owner: monika._id,
    members: [monika._id, rahul._id, priya._id],
  });

  await Project.create({
    name: 'Portfolio Website',
    description: 'Personal portfolio built with Next.js.',
    owner: monika._id,
    members: [monika._id],
  });

  const base = { project: project._id };

  /** Builds an issue whose activity log matches its current state. */
  const make = ({ createdBy, createdHoursAgo, status = 'open', resolution = null, resolvedHoursAgo, assignee = null, comments = [], ...rest }) => {
    const createdAt = ago(createdHoursAgo);
    const activity = [{ actor: createdBy, type: 'created', createdAt }];
    const path = { open: [], 'in-progress': ['in-progress'], resolved: ['in-progress', 'resolved'], closed: ['in-progress', 'resolved', 'closed'] }[status];
    let prev = 'open';
    path.forEach((next, i) => {
      activity.push({ actor: assignee || createdBy, type: 'status', from: prev, to: next, createdAt: new Date(createdAt.getTime() + (i + 1) * HOUR) });
      prev = next;
    });
    comments.forEach((c) => activity.push({ actor: c.author, type: 'comment', createdAt: c.createdAt }));
    return {
      ...base,
      ...rest,
      createdBy,
      assignee,
      status,
      resolution,
      resolvedAt: resolvedHoursAgo !== undefined ? ago(resolvedHoursAgo) : null,
      comments,
      activity,
      createdAt,
      updatedAt: activity.reduce((latest, a) => (a.createdAt > latest ? a.createdAt : latest), createdAt),
    };
  };

  const issues = [
    make({
      title: 'Login button not responding',
      description: 'Clicking "Log in" does nothing on the login page.',
      stepsToReproduce: '1. Open /login\n2. Enter valid email and password\n3. Click "Log in"',
      expectedBehavior: 'User is logged in and redirected to the events page.',
      actualBehavior: 'Nothing happens. No network request is sent.',
      environment: 'Chrome 131, Windows 11',
      priority: 'critical',
      status: 'in-progress',
      assignee: rahul._id,
      createdBy: monika._id,
      createdHoursAgo: 30,
      comments: [{ author: rahul._id, text: 'Looks like the click handler is not attached after the last refactor. Checking.', createdAt: ago(26) }],
    }),
    make({ title: 'Event images not loading on slow networks', priority: 'high', status: 'open', assignee: priya._id, createdBy: rahul._id, createdHoursAgo: 50, environment: 'Android Chrome, 3G throttling' }),
    make({ title: 'Registration form accepts empty phone number', priority: 'high', status: 'resolved', resolution: 'fixed', resolvedHoursAgo: 20, assignee: rahul._id, createdBy: priya._id, createdHoursAgo: 72 }),
    make({ title: 'Dark mode colours unreadable on event cards', priority: 'medium', status: 'open', createdBy: priya._id, createdHoursAgo: 12 }),
    make({ title: 'Calendar export creates wrong time zone', priority: 'high', status: 'in-progress', assignee: monika._id, createdBy: rahul._id, createdHoursAgo: 40, expectedBehavior: 'Event shows at 10:00 IST in Google Calendar.', actualBehavior: 'Event shows at 04:30 (UTC).' }),
    make({ title: 'Search returns duplicate events', priority: 'medium', status: 'closed', resolution: 'fixed', resolvedHoursAgo: 90, assignee: priya._id, createdBy: monika._id, createdHoursAgo: 140 }),
    make({ title: 'Footer links overlap on small screens', priority: 'low', status: 'open', createdBy: rahul._id, createdHoursAgo: 8 }),
    make({ title: 'Password reset email never arrives', priority: 'critical', status: 'open', assignee: monika._id, createdBy: priya._id, createdHoursAgo: 5 }),
    make({ title: 'App crashes when event has no venue', priority: 'high', status: 'resolved', resolution: 'fixed', resolvedHoursAgo: 30, assignee: rahul._id, createdBy: monika._id, createdHoursAgo: 60 }),
    make({ title: 'Share button opens blank page on iOS', priority: 'medium', status: 'closed', resolution: 'cant-reproduce', resolvedHoursAgo: 100, assignee: priya._id, createdBy: rahul._id, createdHoursAgo: 120 }),
    make({ title: 'Event count badge shows negative number', priority: 'low', status: 'in-progress', assignee: priya._id, createdBy: monika._id, createdHoursAgo: 22 }),
    make({ title: 'Typo in event registration confirmation', priority: 'low', status: 'closed', resolution: 'fixed', resolvedHoursAgo: 150, assignee: rahul._id, createdBy: priya._id, createdHoursAgo: 160 }),
    make({ title: 'Filter by department resets on page refresh', priority: 'medium', status: 'open', assignee: rahul._id, createdBy: monika._id, createdHoursAgo: 18 }),
    make({ title: 'Organiser dashboard loads slowly with 500+ registrations', priority: 'medium', status: 'open', createdBy: rahul._id, createdHoursAgo: 3 }),
    make({ title: 'Notifications toggle does not save', priority: 'medium', status: 'resolved', resolution: 'duplicate', resolvedHoursAgo: 10, assignee: monika._id, createdBy: priya._id, createdHoursAgo: 35 }),
  ];

  // insertMany skips the pre('validate') hook, so set priorityRank here.
  const RANK = { low: 1, medium: 2, high: 3, critical: 4 };
  await Issue.insertMany(issues.map((i) => ({ ...i, priorityRank: RANK[i.priority] })), { timestamps: false });

  console.log('[seed] Done. Log in with monika@devlog.dev / Password123 (owner) or rahul@devlog.dev / Password123 (member).');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('[seed] Failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
