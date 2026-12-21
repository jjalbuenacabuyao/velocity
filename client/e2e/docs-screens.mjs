// Retakes the documentation page's screenshots of the app, filled with sample
// data: the images in public/docs-shots and their sizes in
// src/app/docs/screens.ts.
//
//   node e2e/server.mjs          # leave running; it starts with an empty database
//   node e2e/docs-screens.mjs
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import {
  PHONE,
  call,
  camera,
  client,
  register,
  seed,
  themes,
  writeManifest,
} from './screens-support.mjs';

const manifest = join(client, 'src', 'app', 'docs', 'screens.ts');
const WIDTH = 1200;

const data = await seed();
const { maya, jon, api, team, issues, status, priority, tag, day, main } = data;
const app = `/workspaces/${data.workspace.id}`;
const teamUrl = `${app}/teams/${team.id}`;
const list = `${teamUrl}/issues?view=list`;

// What the homepage has no use for: more sprints and projects, issues waiting
// to be planned, sub-issues, links between issues and a saved view.
const post = (path, body) => call(maya.context, 'POST', `${api}/${path}`, body);

await post(`teams/${team.id}/sprints`, {
  title: 'Sprint 13',
  description: 'Invitations',
  startDate: day(-20),
  endDate: day(-7),
  capacity: 32,
  sprintStatusId: data.sprintStatus.Done,
});
const next = await post(`teams/${team.id}/sprints`, {
  title: 'Sprint 15',
  description: 'Exports and reporting',
  startDate: day(8),
  endDate: day(21),
  capacity: 40,
  sprintStatusId: data.sprintStatus.Planning,
});
for (const [name, description, level, due] of [
  ['Phone layout', 'Every screen works one-handed', 'Medium', 30],
  ['Reporting', 'Get the numbers out of Velocity', 'Low', 52],
]) {
  await post('projects', {
    name,
    description,
    teamId: team.id,
    startDate: day(-2),
    dueDate: day(due),
    priorityLevelId: priority[level],
  });
}

for (const [title, state, points, sprintId] of [
  ['Show the sprint goal on the team page', 'Backlog', 3, null],
  ['Remember the last view per team', 'Backlog', 2, null],
  ['Add a CSV download to the table view', 'Backlog', 5, next.id],
]) {
  const issue = await data.newIssue(maya, {
    title,
    statusId: status[state],
    priorityLevelId: priority.Medium,
    sprintId,
    projectId: null,
    tagIds: [tag.Feature],
  });
  await call(maya.context, 'PATCH', `${api}/issues/${issue.id}`, {
    storyPoints: points,
  });
}

for (const [title, state, who] of [
  ['Send the reset email only once per request', 'Done', maya],
  ['Cover the send timeout in the mail job', 'In Progress', jon],
]) {
  await data.newIssue(maya, {
    title,
    statusId: status[state],
    priorityLevelId: priority.High,
    assigneeId: who.id,
    parentIssueId: main.id,
    projectId: null,
    sprintId: null,
  });
}
await call(maya.context, 'PATCH', `${api}/issues/${main.id}`, {
  description:
    '<p>Some people receive <strong>two identical emails</strong> after asking to reset their password.</p><h3>Steps to reproduce</h3><ol><li><p>Open the sign-in page.</p></li><li><p>Choose <em>Forgot password</em> and submit your address.</p></li><li><p>Wait a minute, then check your inbox.</p></li></ol>',
});
await call(maya.context, 'PATCH', `${api}/issues/${main.id}/dependencies`, {
  blockedByIssueIds: [issues['WEB-2'].id],
  blockingIssueIds: [issues['WEB-3'].id],
});

await post(`sprints/${data.sprint.id}/comments`, {
  content:
    '<p>Sign-in fixes are on track. Invitations shipped early, so there is room for one more bug.</p>',
  attachments: [],
});

for (const [name, filters] of [
  ['Bugs', [{ field: 'tag', operator: 'is', values: [tag.Bug] }]],
  [
    'Urgent',
    [
      {
        field: 'priority',
        operator: 'is',
        values: [priority.Immediate, priority.High],
      },
    ],
  ],
]) {
  await post(`teams/${team.id}/views`, {
    name,
    type: 'issues',
    payload: JSON.stringify({ settings: { viewMode: 'list' }, filters }),
    isPrivate: false,
  });
}

const alex = await register('Alex', 'Cruz');

const { browser, shots, open, shoot } = await camera('docs-shots');

// A file on the issue, attached the way a person attaches one.
{
  const login = await browser.newPage({
    viewport: { width: 320, height: 320 },
  });
  await login.setContent(
    '<body style="font:18px sans-serif;margin:24px;background:#f4f4f5">' +
      '<b>Inbox (2)</b>' +
      '<p style="background:#fff;padding:20px;border-radius:8px">Reset your password<br><small>10:02</small></p>'.repeat(
        2,
      ) +
      '</body>',
  );
  const picture = await login.screenshot();
  await login.close();

  const page = await open(
    'light',
    maya,
    { width: WIDTH, height: 900 },
    `${teamUrl}/issues/${main.id}`,
  );
  const uploaded = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().endsWith(`/issues/${main.id}/attachments`) &&
      response.ok(),
  );
  await page.locator('vel-attachments input[type="file"]').setInputFiles({
    name: 'inbox.png',
    mimeType: 'image/png',
    buffer: picture,
  });
  await uploaded;
  await page.context().close();
}

const button = (page, name) => page.getByRole('button', { name }).first();
const dialog = (page) => page.getByRole('dialog').first();
const popover = (page) => page.locator('[data-slot="popover-content"]').first();

/** The box round an element, with `around` pixels of what surrounds it. */
async function box(page, locator, around = 0) {
  await locator.waitFor();
  await page.waitForTimeout(400);
  const found = await locator.boundingBox();
  const view = page.viewportSize();
  const x = Math.max(0, found.x - around);
  const y = Math.max(0, found.y - around);

  return {
    x,
    y,
    width: Math.min(view.width, found.x + found.width + around) - x,
    height: Math.min(view.height, found.y + found.height + around) - y,
  };
}

/** The box from the top of one element to the bottom of another. */
async function span(page, first, last = first) {
  const top = await box(page, page.locator(first), 16);
  const bottom = await box(page, page.locator(last), 16);

  return { ...top, height: bottom.y + bottom.height - top.y };
}

/** Beside the sidebar there's the page itself; a phone shows only that. */
const content = (page, phone) =>
  phone ? undefined : box(page, page.locator('main'));

/** Opens the sidebar of a phone, where it's out of sight. */
async function sidebar(page, phone) {
  if (!phone) return;
  await button(page, 'Toggle sidebar').click();
  await page.waitForTimeout(600);
}

// `height` and `tall` are the window's height on a desktop and on a phone.
const pictures = [
  {
    name: 'overview',
    path: list,
    height: 760,
    tall: 720,
    act: sidebar,
    // The whole window, to show the sidebar too.
    clip: () => undefined,
  },
  {
    name: 'onboarding',
    user: alex,
    path: '/onboarding',
    height: 720,
    tall: 720,
    act: async (page) => {
      await page.locator('#workspaceName').fill('Studio');
      await page.locator('#workspaceDescription').fill('Our product team');
    },
    clip: (page) => box(page, page.locator('main > div').first(), 24),
  },
  {
    name: 'invite',
    path: `${app}/members`,
    height: 640,
    tall: 720,
    act: async (page) => {
      await button(page, 'Invite').click();
      await page
        .locator('#invite-emails')
        .fill('ana@example.com, leo@example.com');
    },
    clip: (page) => box(page, dialog(page), 12),
  },
  { name: 'members', path: `${app}/members`, height: 420, tall: 720 },
  { name: 'team', path: teamUrl, height: 680, tall: 760 },
  {
    name: 'new-issue',
    path: list,
    height: 720,
    tall: 720,
    act: async (page) => {
      await button(page, 'New issue').click();
      await page
        .locator('#title')
        .fill('Sign-in link expires too soon on phones');
      await dialog(page).locator('[contenteditable="true"]').click();
      await page.keyboard.type(
        'Opening the link ten minutes later says it has expired.',
      );
    },
    clip: (page) => box(page, dialog(page), 12),
  },
  {
    name: 'issue',
    path: `${teamUrl}/issues/${main.id}`,
    height: 1180,
    tall: 1100,
  },
  { name: 'list', path: list, height: 620, tall: 720 },
  {
    name: 'board',
    path: `${teamUrl}/issues?view=board`,
    height: 620,
    tall: 720,
  },
  {
    name: 'table',
    path: `${teamUrl}/issues?view=table`,
    height: 600,
    tall: 720,
  },
  {
    name: 'gantt',
    path: `${teamUrl}/issues?view=gantt`,
    height: 600,
    tall: 720,
  },
  {
    name: 'filters',
    path: list,
    height: 420,
    tall: 640,
    act: async (page) => {
      await button(page, /^Urgent/).click();
      await page.waitForTimeout(800);
    },
  },
  {
    name: 'view-options',
    path: list,
    height: 620,
    tall: 720,
    act: (page) => button(page, 'View options').click(),
    // The menu fills a phone, so it's shown by itself there.
    clip: (page, phone) =>
      phone ? box(page, popover(page), 12) : content(page, phone),
  },
  {
    name: 'sprints',
    path: `${teamUrl}/sprints`,
    height: 500,
    tall: 720,
  },
  {
    name: 'sprint-page',
    path: `${teamUrl}/sprints/${data.sprint.id}`,
    height: 900,
    tall: 900,
  },
  {
    name: 'planning',
    path: `${teamUrl}/sprint-planning`,
    height: 640,
    tall: 760,
  },
  { name: 'projects', path: `${app}/projects`, height: 400, tall: 720 },
  {
    name: 'project',
    path: `${app}/projects/${data.project.id}`,
    height: 760,
    tall: 760,
  },
  {
    name: 'page',
    path: `${app}/pages/${data.page.id}`,
    height: 620,
    tall: 720,
    act: (page) =>
      page.getByText('Run through this list').dblclick({
        position: { x: 20, y: 8 },
      }),
  },
  {
    name: 'notifications',
    path: `${app}/pages/${data.page.id}`,
    height: 640,
    tall: 720,
    act: (page) => button(page, /notification/i).click(),
    clip: (page) => box(page, popover(page), 8),
  },
  {
    name: 'statuses',
    path: `${app}/settings`,
    height: 2000,
    tall: 2000,
    clip: (page) => span(page, 'vel-status-settings'),
  },
  {
    name: 'labels',
    path: `${app}/settings`,
    height: 2000,
    tall: 2000,
    clip: (page) => span(page, 'vel-priority-settings', 'vel-tag-settings'),
  },
  {
    name: 'account',
    path: list,
    height: 640,
    tall: 720,
    act: async (page, phone) => {
      await sidebar(page, phone);
      await button(page, /maya@example\.com/).click();
    },
    clip: async (page) => {
      const menu = await box(page, page.getByRole('menu').first());
      const who = await box(page, button(page, /maya@example\.com/));
      const x = Math.max(0, Math.min(menu.x, who.x) - 8);
      const y = menu.y - 8;

      return {
        x,
        y,
        width: Math.max(menu.x + menu.width, who.x + who.width) + 8 - x,
        height: Math.max(menu.y + menu.height, who.y + who.height) + 8 - y,
      };
    },
  },
];

const failures = [];

const jobs = themes.flatMap((theme) =>
  [false, true].flatMap((phone) =>
    pictures.map((picture) => ({ theme, phone, picture })),
  ),
);

async function take({ theme, phone, picture }) {
  const name = `${picture.name}${phone ? '-narrow' : ''}`;
  const viewport = phone
    ? { width: PHONE.width, height: picture.tall }
    : { width: WIDTH, height: picture.height };
  let page;
  try {
    page = await open(theme, picture.user ?? maya, viewport, picture.path);
    page.setDefaultTimeout(8000);
    await picture.act?.(page, phone);
    await page.waitForTimeout(400);
    const clip = await (picture.clip ?? content)(page, phone);
    await shoot(theme, name, page, clip);
  } catch (error) {
    failures.push(`${theme}/${name}: ${error.message.split('\n')[0]}`);
  } finally {
    await page?.context().close();
  }
}

// Every picture only reads, so several can be taken at once.
await Promise.all(
  Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await take(job);
  }),
);
await browser.close();

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

const sorted = Object.fromEntries(
  Object.entries(shots).sort(([a], [b]) => a.localeCompare(b)),
);
await writeManifest(
  manifest,
  `// Written by e2e/docs-screens.mjs. Do not edit.
export const SHOTS = ${JSON.stringify(sorted)} as const;
`,
);
console.log('captured', Object.keys(sorted).join(' '));
process.exit(0);
