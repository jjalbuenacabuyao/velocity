// Retakes the homepage's screenshots of the app, filled with sample data:
// the images in public/home and their sizes in src/app/home/screens.ts.
//
//   node e2e/server.mjs          # leave running; it starts with an empty database
//   node e2e/home-screens.mjs
import { join } from 'node:path';
import {
  DESKTOP,
  PHONE,
  call,
  camera,
  client,
  seed,
  themes,
  writeManifest,
} from './screens-support.mjs';

const manifest = join(client, 'src', 'app', 'home', 'screens.ts');

const data = await seed();
const { maya, sam, api, team, issues, status, main, page: wiki } = data;
const app = `/workspaces/${api.split('/').pop()}`;
const teamUrl = `${app}/teams/${team.id}`;

const { browser, shots, save, open, shoot } = await camera('home');

// What moves in each view, and so is taken apart from what is behind it.
const VIEWS = {
  board: {
    piece: 'vel-issue-card article',
    hidden: 'vel-issue-card',
  },
  list: { piece: '.cdk-drag', hidden: '.cdk-drag' },
  table: { piece: '.cdk-drag', hidden: '.cdk-drag' },
  gantt: {
    piece: '.gantt-left > div > *',
    hidden:
      '.gantt-left > div > *, .gantt-body > a, .gantt-body > div.border-b',
  },
};

async function statusOf(key) {
  const issue = await call(
    maya.context,
    'GET',
    `${api}/issues/${issues[key].id}`,
  );
  return Object.entries(status).find(([, id]) => id === issue.statusId)[0];
}

// A view in pieces: what is behind its cards or rows, and each of those by
// itself, so that the homepage can move one to where the app put it.
async function apart(theme, view, frame) {
  const path = `${teamUrl}/issues?view=${view}`;
  const page = await open(theme, maya, DESKTOP, path);
  // A Gantt row runs across the whole chart, so that its bar moves with it.
  const chart =
    view === 'gantt' ? await page.locator('.gantt-scroll').boundingBox() : null;
  const pieces = [];
  for (const element of await page.locator(VIEWS[view].piece).all()) {
    const text = (await element.innerText()).trim();
    let key = text.match(/WEB-\d+/)?.[0];
    let look;
    if (key) {
      look = await statusOf(key);
    } else {
      // A group's header: its name, and how many issues are in it.
      [, key, look] = text.match(/^(\D+?)\s*(\d+)/);
    }
    const image = `${view}-${key}-${look}`.toLowerCase().replaceAll(' ', '-');
    const box = await element.boundingBox();
    // Room for a card's shadow.
    const around = view === 'board' ? 3 : 0;
    const clip = {
      x: (chart?.x ?? box.x) - around,
      y: box.y - around,
      width: (chart?.width ?? box.width) + around * 2,
      height: box.height + around * 2,
    };
    await save(theme, image, await page.screenshot({ clip }));
    pieces.push({ key, image, ...clip });
  }
  // The first frame whole, which stands in until all of its pieces are loaded.
  if (frame === 0) await save(theme, view, await page.screenshot());
  await page.addStyleTag({
    content: `${VIEWS[view].hidden} { opacity: 0 !important; transition: none !important }`,
  });
  await save(theme, `${view}-${frame}`, await page.screenshot());
  await page.context().close();
  return pieces;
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
  const [views] = await Promise.all(
    themes.map(async (theme) => {
      const views = {};
      for (const view of Object.keys(VIEWS)) {
        views[view] = await apart(theme, view, frame);
      }
      const phone = await open(
        theme,
        maya,
        PHONE,
        `${teamUrl}/issues?view=list`,
      );
      await shoot(theme, `phone-${frame}`, phone);
      await phone.context().close();
      return views;
    }),
  );
  frames.push({
    caption: change?.caption ?? 'Jon and Priya are working in it too',
    moved: change?.key ?? null,
    views,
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
  const feed = await issue.locator('vel-activity-feed').boundingBox();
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

export const WINDOW_SIZE = ${JSON.stringify(DESKTOP)};

export const FRAMES = ${JSON.stringify(frames)};
`;
await writeManifest(manifest, source);
console.log('captured', Object.keys(shots).join(' '));
process.exit(0);
