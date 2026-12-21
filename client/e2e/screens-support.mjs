// What the scripts that capture the app's screens share: the sample workspace
// that fills it, and how a picture of it is taken and saved.
import { chromium, request } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

export const client = fileURLToPath(new URL('..', import.meta.url));
const log = join(client, 'e2e', '.output', 'server.log');
const baseURL = `http://localhost:${process.env.E2E_PORT ?? '8766'}`;
const password = 'e2e-Password-123!';
export const themes = ['light', 'dark'];
export const DESKTOP = { width: 1280, height: 720 };
export const PHONE = { width: 390, height: 500 };
const SCALE = 1.75;

export async function call(context, method, path, data) {
  const token = async () =>
    (await context.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN');
  if (!(await token())) {
    await context.get('/api/me', { headers: { Accept: 'application/json' } });
  }
  const response = await context.fetch(path, {
    method,
    data,
    headers: {
      Accept: 'application/json',
      'X-XSRF-TOKEN': decodeURIComponent((await token())?.value ?? ''),
    },
  });
  const body = await response.text();
  if (!response.ok()) {
    throw new Error(`${method} ${path}: ${response.status()} ${body}`);
  }
  return body ? JSON.parse(body) : undefined;
}

export async function register(firstName, lastName, invitation) {
  const context = await request.newContext({ baseURL });
  const email = `${firstName.toLowerCase()}@example.com`;
  await call(context, 'POST', '/api/register', {
    firstName,
    lastName,
    email,
    password,
    password_confirmation: password,
    invitation,
  });
  const { id } = await call(context, 'GET', '/api/me');
  return { context, id, email };
}

/** The token in the invitation the server logged for `email`. */
async function invitationFor(email) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const mail = readFileSync(log, 'utf8')
      .split('\n')
      .filter((l) => l.includes(email) && l.includes('/invitations/'))
      .at(-1);
    const token = mail?.match(/\/invitations\/([A-Za-z0-9._~-]+)/)?.[1];
    if (token) return token;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No invitation for ${email}`);
}

export async function seed() {
  const maya = await register('Maya', 'Santos');
  const workspace = await call(maya.context, 'POST', '/api/workspaces', {
    name: 'Studio',
    description: 'Product team',
  });
  const api = `/api/workspaces/${workspace.id}`;
  const post = (user, path, data) =>
    call(user.context, 'POST', `${api}/${path}`, data);

  const team = await post(maya, 'teams', {
    name: 'Web',
    teamCode: 'WEB',
    description: 'The web app',
    memberIds: [],
  });
  for (const [name, teamCode] of [
    ['Mobile', 'MOB'],
    ['Design', 'DES'],
  ]) {
    await post(maya, 'teams', {
      name,
      teamCode,
      description: `${name} team`,
      memberIds: [],
    });
  }

  await post(maya, 'invitations', {
    emails: ['jon@example.com', 'priya@example.com', 'sam@example.com'],
    role: 'member',
  });
  const join_ = async (firstName, lastName, role) => {
    const email = `${firstName.toLowerCase()}@example.com`;
    const user = await register(
      firstName,
      lastName,
      await invitationFor(email),
    );
    await post(maya, `teams/${team.id}/members`, { userId: user.id, role });
    return user;
  };
  const jon = await join_('Jon', 'Kim', 'member');
  const priya = await join_('Priya', 'Rao', 'member');
  const sam = await join_('Sam', 'Lee', 'reporter');

  const byName = async (path) =>
    Object.fromEntries(
      (await call(maya.context, 'GET', `${api}/${path}`)).map((item) => [
        item.name,
        item.id,
      ]),
    );
  const status = await byName('statuses');
  const priority = await byName('priority-levels');
  const tag = await byName('tags');
  const sprintStatus = await byName('sprint-statuses');

  // Dates around today, so the sprint is running and the Gantt has bars.
  const day = (offset) =>
    new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

  const sprint = await post(maya, `teams/${team.id}/sprints`, {
    title: 'Sprint 14',
    description: 'Sign-in and invitations',
    startDate: day(-6),
    endDate: day(7),
    capacity: 40,
    sprintStatusId: sprintStatus.Active,
  });
  const project = await post(maya, 'projects', {
    name: 'Sign-in refresh',
    description: 'Make signing in dependable',
    teamId: team.id,
    startDate: day(-13),
    dueDate: day(19),
    priorityLevelId: priority.High,
  });

  const rows = [
    [
      'Invite several people at once',
      'Done',
      'Medium',
      priya,
      -6,
      -4,
      'Feature',
      3,
    ],
    ['Due date shows one day early', 'Backlog', 'High', jon, -2, 2, 'Bug', 2],
    [
      'Export a sprint as a spreadsheet',
      'Backlog',
      'Low',
      maya,
      2,
      8,
      'Request',
      5,
    ],
    [
      'Board scrolls sideways on small phones',
      'In Progress',
      'Immediate',
      priya,
      -4,
      1,
      'Bug',
      3,
    ],
    [
      'Let reporters attach screenshots',
      'Backlog',
      'Medium',
      jon,
      1,
      5,
      'Feature',
      2,
    ],
    [
      'Password reset email arrives twice',
      'In Progress',
      'High',
      maya,
      -5,
      0,
      'Bug',
      3,
    ],
  ];
  const issues = {};
  let order = 0;
  const newIssue = (user, fields) =>
    post(user, 'issues', {
      description: '<p>Details</p>',
      order: `m${String(++order).padStart(4, '0')}`,
      teamId: team.id,
      sprintId: sprint.id,
      projectId: project.id,
      ...fields,
    });
  for (const [title, state, level, who, start, due, label, points] of rows) {
    const issue = await newIssue(maya, {
      title,
      statusId: status[state],
      priorityLevelId: priority[level],
      assigneeId: who.id,
      startDate: day(start),
      dueDate: day(due),
      tagIds: [tag[label]],
    });
    await call(maya.context, 'PATCH', `${api}/issues/${issue.id}`, {
      storyPoints: points,
    });
    issues[issue.issueKey] = issue;
  }

  const main = issues['WEB-6'];
  await call(jon.context, 'PATCH', `${api}/issues/${main.id}`, {
    priorityLevelId: priority.Immediate,
  });
  await post(priya, `issues/${main.id}/comments`, {
    content:
      '<p>Reproduced on Safari and Chrome. It only happens when the first send times out.</p>',
    attachments: [],
  });
  await post(jon, `issues/${main.id}/comments`, {
    content:
      '<p>A fix is in review. The job now checks whether the mail already went.</p>',
    attachments: [],
  });

  const page = await post(maya, 'pages', {
    title: 'Release checklist',
    content:
      '<h2>Before we ship</h2><p>Run through this list on the day of a release.</p><ul><li><p>All issues in the sprint are done or moved.</p></li><li><p>Migrations have run on staging.</p></li><li><p>The queue worker has been restarted.</p></li></ul><h2>After we ship</h2><p>Watch the error log for an hour and note anything new here.</p>',
  });

  return {
    workspace,
    project,
    sprint,
    sprintStatus,
    priority,
    tag,
    day,
    maya,
    jon,
    priya,
    sam,
    api,
    team,
    issues,
    status,
    main,
    page,
    newIssue,
  };
}

/** Takes pictures of the app into public/<folder>/<theme>/. */
export async function camera(folder) {
  const images = join(client, 'public', folder);
  rmSync(images, { recursive: true, force: true });
  for (const theme of themes) {
    mkdirSync(join(images, theme), { recursive: true });
  }

  const browser = await chromium.launch();
  const encoder = await browser.newPage();

  /** Writes a PNG screenshot as WebP, which is a fraction of the size. */
  async function save(theme, name, png) {
    const webp = await encoder.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', 0.86).split(',')[1];
    }, png.toString('base64'));
    writeFileSync(
      join(images, theme, `${name}.webp`),
      Buffer.from(webp, 'base64'),
    );
  }

  async function open(theme, user, viewport, path) {
    const context = await browser.newContext({
      baseURL,
      viewport,
      deviceScaleFactor: SCALE,
      colorScheme: theme,
      storageState: await user.context.storageState(),
    });
    const page = await context.newPage();
    await page.goto(path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    return page;
  }

  const shots = {};
  async function shoot(theme, name, page, clip) {
    const size = clip ?? { ...page.viewportSize() };
    shots[name] = {
      width: Math.round(size.width),
      height: Math.round(size.height),
    };
    await save(theme, name, await page.screenshot({ clip }));
  }

  return { browser, shots, save, open, shoot };
}

/** Writes a generated source file, formatted as the rest of the project. */
export async function writeManifest(file, source) {
  writeFileSync(
    file,
    await format(source, {
      ...(await resolveConfig(file)),
      filepath: file,
    }),
  );
}
