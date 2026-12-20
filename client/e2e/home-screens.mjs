// Retakes the homepage's screenshots of the app, filled with sample data:
// the images in public/home and their sizes in src/app/home/screens.ts.
//
//   node e2e/server.mjs          # leave running; it starts with an empty database
//   node e2e/home-screens.mjs
import { chromium, request } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

const client = fileURLToPath(new URL('..', import.meta.url));
const images = join(client, 'public', 'home');
const manifest = join(client, 'src', 'app', 'home', 'screens.ts');
const log = join(client, 'e2e', '.output', 'server.log');
const baseURL = `http://localhost:${process.env.E2E_PORT ?? '8766'}`;
const password = 'e2e-Password-123!';
const themes = ['light', 'dark'];
const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 500 };
const SCALE = 1.75;

async function call(context, method, path, data) {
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

async function register(firstName, lastName, invitation) {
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

async function seed() {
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

const data = await seed();
const { maya, sam, api, team, issues, status, main, page: wiki } = data;
const app = `/workspaces/${api.split('/').pop()}`;
const teamUrl = `${app}/teams/${team.id}`;

rmSync(images, { recursive: true, force: true });
for (const theme of themes) mkdirSync(join(images, theme), { recursive: true });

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

// The board in pieces: what is behind the cards, and each card by itself, so
// that the homepage can move a card to where the app put it.
async function board(theme, frame) {
  const page = await open(theme, maya, DESKTOP, `${teamUrl}/issues?view=board`);
  const cards = [];
  const saved = new Set();
  for (const card of await page.locator('vel-issue-card article').all()) {
    const key = (await card.locator('a').first().innerText()).trim();
    const state = await call(
      maya.context,
      'GET',
      `${api}/issues/${issues[key].id}`,
    );
    const name = Object.entries(status).find(
      ([, id]) => id === state.statusId,
    )[0];
    const image = `card-${key}-${name.replace(' ', '-')}`.toLowerCase();
    const box = await card.boundingBox();
    const clip = {
      x: box.x - 3,
      y: box.y - 3,
      width: box.width + 6,
      height: box.height + 6,
    };
    if (!saved.has(image)) {
      saved.add(image);
      await save(theme, image, await page.screenshot({ clip }));
    }
    cards.push({ key, image, ...clip });
  }
  await page.addStyleTag({
    content: 'vel-issue-card { opacity: 0 !important }',
  });
  await save(theme, `board-${frame}`, await page.screenshot());
  await page.context().close();
  return cards;
}

const changes = [
  {
    by: data.jon,
    key: 'WEB-2',
    to: 'In Progress',
    caption: 'Jon started WEB-2',
  },
  {
    by: data.priya,
    key: 'WEB-6',
    to: 'Done',
    caption: 'Priya completed WEB-6',
  },
  {
    by: data.jon,
    key: 'WEB-5',
    to: 'In Progress',
    caption: 'Jon started WEB-5',
  },
];
const frames = [];
for (let frame = 0; frame <= changes.length; frame++) {
  const change = changes[frame - 1];
  if (change) {
    await call(
      change.by.context,
      'PATCH',
      `${api}/issues/${issues[change.key].id}`,
      {
        statusId: status[change.to],
      },
    );
  }
  // Both themes at once: they only read.
  const [cards] = await Promise.all(
    themes.map(async (theme) => {
      const cards = await board(theme, frame);
      const phone = await open(
        theme,
        maya,
        PHONE,
        `${teamUrl}/issues?view=list`,
      );
      await shoot(theme, `phone-${frame}`, phone);
      await phone.context().close();

      if (frame === 0) {
        for (const view of ['list', 'table', 'gantt']) {
          const page = await open(
            theme,
            maya,
            DESKTOP,
            `${teamUrl}/issues?view=${view}`,
          );
          await shoot(theme, view, page);
          await page.context().close();
        }
      }
      return cards;
    }),
  );
  frames.push({
    caption: change?.caption ?? 'Jon and Priya are working in it too',
    cards,
  });
}

// Narrow is what a phone is shown instead: the app's own phone layout.
async function details(theme, narrow) {
  const suffix = narrow ? '-narrow' : '';
  const around = narrow ? 8 : 16;
  const width = narrow ? PHONE.width : DESKTOP.width;

  const home = await open(
    theme,
    maya,
    { width, height: narrow ? 1200 : DESKTOP.height },
    teamUrl,
  );
  const sprint = await home.locator('vel-active-sprints').boundingBox();
  const projects = await home.locator('vel-team-projects').boundingBox();
  await shoot(theme, `sprint${suffix}`, home, {
    x: sprint.x - around,
    y: sprint.y - around,
    width: sprint.width + around * 2,
    height: projects.y + projects.height - sprint.y + around * 2,
  });
  await home.context().close();

  const issue = await open(
    theme,
    maya,
    { width, height: narrow ? 1600 : 1100 },
    `${teamUrl}/issues/${main.id}`,
  );
  const feed = await issue.locator('vel-issue-activity-feed').boundingBox();
  await shoot(theme, `activity${suffix}`, issue, {
    x: feed.x - around,
    y: feed.y - 8,
    width: feed.width + around * 2,
    height: Math.min(feed.height + 16, narrow ? 620 : 540),
  });
  await issue.context().close();

  const page = await open(
    theme,
    maya,
    { width, height: DESKTOP.height },
    `${app}/pages/${wiki.id}`,
  );
  const area = narrow ? await page.locator('vel-page').boundingBox() : null;
  await shoot(
    theme,
    `page${suffix}`,
    page,
    area
      ? { x: area.x, y: area.y, width: area.width, height: 460 }
      : { x: 432, y: 88, width: 608, height: 400 },
  );
  if (!narrow) {
    // Over a page, so that nothing shows at the panel's rounded corners.
    await page
      .getByRole('button', { name: /notification/i })
      .first()
      .click();
    const popover = page.locator('[data-slot="popover-content"]').first();
    await popover.waitFor();
    await page.waitForTimeout(500);
    await shoot(theme, 'notifications', page, await popover.boundingBox());
  }
  await page.context().close();
}
await Promise.all(
  themes.flatMap((theme) => [details(theme, false), details(theme, true)]),
);

// Last, because this issue shows in everyone's list from here on.
await data.newIssue(sam, {
  title: 'Checkout button does nothing',
  statusId: status.Backlog,
  tagIds: [],
});
await Promise.all(
  themes.map(async (theme) => {
    for (const [name, user] of [
      ['member', data.jon],
      ['reporter', sam],
    ]) {
      const page = await open(
        theme,
        user,
        { width: 720, height: 560 },
        `${teamUrl}/issues?view=list`,
      );
      await shoot(theme, name, page, { x: 0, y: 136, width: 720, height: 384 });
      await page.context().close();

      const phone = await open(
        theme,
        user,
        { width: PHONE.width, height: 720 },
        `${teamUrl}/issues?view=list`,
      );
      const search = await phone
        .getByPlaceholder('Search issues')
        .boundingBox();
      await shoot(theme, `${name}-narrow`, phone, {
        x: 0,
        y: search.y + search.height + 8,
        width: PHONE.width,
        height: 368,
      });
      await phone.context().close();
    }
  }),
);
await browser.close();

const phones = Object.keys(shots).filter((name) => name.startsWith('phone-'));
const sizes = {
  ...Object.fromEntries(
    Object.entries(shots).filter(([name]) => !phones.includes(name)),
  ),
  phone: shots['phone-0'],
};
const source = `// Written by e2e/home-screens.mjs. Do not edit.
export const SHOTS = ${JSON.stringify(sizes)} as const;

export const BOARD_SIZE = ${JSON.stringify(DESKTOP)};

export const FRAMES = ${JSON.stringify(frames)};
`;
writeFileSync(
  manifest,
  await format(source, {
    ...(await resolveConfig(manifest)),
    filepath: manifest,
  }),
);
console.log('captured', Object.keys(shots).join(' '));
process.exit(0);
