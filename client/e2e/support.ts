import {
  type APIRequestContext,
  type BrowserContext,
  expect,
  type Page,
  test as base,
} from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const reverbPort = process.env['E2E_REVERB_PORT'] ?? '8767';
const serverLog = join(__dirname, '.output', 'server.log');
const databaseUrl = join(__dirname, '.output', 'database-url');

/** The suite signs up far more often than the app lets one address. */
export function clearRateLimits(): void {
  execFileSync('psql', [
    readFileSync(databaseUrl, 'utf8'),
    '-qc',
    "delete from cache where key like '%rate_limit:%'",
  ]);
}

export const password = 'e2e-Password-123!';

export type Account = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
};

export type Named = { id: string; name: string };

export type Issue = {
  id: string;
  issueKey: string;
  title: string;
};

export type Workspace = {
  id: string;
  team: Named & { teamCode: string };
  status: Record<string, string>;
  priority: Record<string, string>;
  tag: Record<string, string>;
  sprintStatus: Record<string, string>;
  /** An app URL inside this workspace. */
  url(path: string): string;
  /** An app URL inside this workspace's team. */
  teamUrl(path?: string): string;
};

/** Calls the JSON API with the context's session cookie. */
export async function call<T = unknown>(
  request: APIRequestContext,
  method: string,
  path: string,
  data?: unknown,
): Promise<T> {
  const xsrf = async () =>
    (await request.storageState()).cookies.find(
      (cookie) => cookie.name === 'XSRF-TOKEN',
    );

  if (!(await xsrf())) {
    await request.get('/api/me', { headers: { Accept: 'application/json' } });
  }

  const response = await request.fetch(path, {
    method,
    data: data as object | undefined,
    headers: {
      Accept: 'application/json',
      'X-XSRF-TOKEN': decodeURIComponent((await xsrf())?.value ?? ''),
    },
  });

  if (!response.ok()) {
    throw new Error(
      `${method} ${path}: ${response.status()} ${await response.text()}`,
    );
  }

  const body = await response.text();
  return (body ? JSON.parse(body) : undefined) as T;
}

let accounts = 0;

export function newAccount(firstName = 'Ada', lastName = 'Tester') {
  accounts += 1;
  const email = `e2e-${process.pid}-${Date.now()}-${accounts}@example.com`;

  return { firstName, lastName, email };
}

/** Signs up a user. The request's context is signed in afterwards. */
export async function register(
  request: APIRequestContext,
  details: Partial<Account> & { invitation?: string } = {},
): Promise<Account> {
  const account = { ...newAccount(), ...details };

  clearRateLimits();
  await call(request, 'POST', '/api/register', {
    ...account,
    password,
    password_confirmation: password,
  });
  const me = await call<{ id: string }>(request, 'GET', '/api/me');

  return { ...account, id: me.id };
}

export async function createWorkspace(
  request: APIRequestContext,
  name = 'Acme',
): Promise<Workspace> {
  const workspace = await call<{ id: string }>(
    request,
    'POST',
    '/api/workspaces',
    { name, description: `${name} workspace` },
  );
  const api = `/api/workspaces/${workspace.id}`;
  const team = await call<Workspace['team']>(request, 'POST', `${api}/teams`, {
    name: 'Development',
    teamCode: 'DEV',
    description: 'Builds things',
    memberIds: [],
  });

  const byName = async (path: string) =>
    Object.fromEntries(
      (await call<Named[]>(request, 'GET', `${api}/${path}`)).map((item) => [
        item.name,
        item.id,
      ]),
    );

  const url = (path: string) => `/workspaces/${workspace.id}/${path}`;

  return {
    id: workspace.id,
    team,
    status: await byName('statuses'),
    priority: await byName('priority-levels'),
    tag: await byName('tags'),
    sprintStatus: await byName('sprint-statuses'),
    url,
    teamUrl: (path = '') => url(`teams/${team.id}${path ? `/${path}` : ''}`),
  };
}

export function createIssue(
  request: APIRequestContext,
  workspace: Workspace,
  title: string,
  fields: Record<string, unknown> = {},
): Promise<Issue> {
  return call<Issue>(
    request,
    'POST',
    `/api/workspaces/${workspace.id}/issues`,
    {
      title,
      description: '<p>Details</p>',
      teamId: workspace.team.id,
      statusId: workspace.status['Backlog'],
      tagIds: [],
      ...fields,
    },
  );
}

/** The newest link to `path` in a mail the server logged for `email`. */
export async function mailLink(email: string, path: string): Promise<string> {
  let link = '';

  await expect
    .poll(
      () => {
        // One mail to a line. Another may name the address without linking.
        const mail = readFileSync(serverLog, 'utf8')
          .split('\n')
          .filter((line) => line.includes(email) && line.includes(`/${path}/`))
          .at(-1);
        const pattern = `/${path}/[A-Za-z0-9._~-]+(\\?[\\w.~%=&+-]+)?`;
        link = mail?.match(new RegExp(pattern))?.[0] ?? '';
        return link;
      },
      { message: `a /${path} mail for ${email}`, timeout: 15_000 },
    )
    .not.toBe('');

  return link;
}

/** Invites someone into the workspace and signs them up from the mail. */
export async function addMember(
  owner: APIRequestContext,
  member: APIRequestContext,
  workspace: Workspace,
): Promise<Account> {
  const account = newAccount('Grace', 'Hopper');
  await call(owner, 'POST', `/api/workspaces/${workspace.id}/invitations`, {
    emails: [account.email],
    role: 'member',
  });
  const link = await mailLink(account.email, 'invitations');

  return register(member, {
    ...account,
    invitation: link.split('/').pop(),
  });
}

/** Invites someone who is in the workspace to its team. Returns the link. */
export async function inviteToTeam(
  owner: APIRequestContext,
  email: string,
  workspace: Workspace,
): Promise<string> {
  // The log still holds the link that brought them into the workspace.
  const earlier = await mailLink(email, 'invitations');
  await call(
    owner,
    'POST',
    `/api/workspaces/${workspace.id}/teams/${workspace.team.id}/invitations`,
    { emails: [email], role: 'member' },
  );

  return newerMailLink(email, 'invitations', earlier);
}

/** The first link to `path` mailed to `email` after the `earlier` one. */
export async function newerMailLink(
  email: string,
  path: string,
  earlier: string,
): Promise<string> {
  let link = earlier;
  await expect
    .poll(async () => (link = await mailLink(email, path)), { timeout: 15_000 })
    .not.toBe(earlier);

  return link;
}

/** Sends the app's WebSocket to the tests' Reverb instead of the dev one. */
export async function isolate(context: BrowserContext): Promise<void> {
  await context.addInitScript((port) => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(String(url).replace(':8080/', `:${port}/`), protocols);
      }
    };
  }, reverbPort);
}

/**
 * Opens an app page and waits for its requests to be answered, the realtime
 * channel's authorisation among them. A response that arrives after
 * `clearCookies()` sets the session cookie again.
 */
export async function gotoSettled(page: Page, url: string): Promise<void> {
  const authorized = page.waitForResponse(/broadcasting\/auth/);
  await page.goto(url);
  await authorized;
  await page.waitForLoadState('networkidle');
}

/** Collects what should never happen in a working app. */
export function watch(page: Page, problems: string[]): void {
  page.on('pageerror', (error) => problems.push(`page: ${error.message}`));
  page.on('console', (message) => {
    // A refused request logs too; the tests that expect one check the screen.
    if (
      message.type() === 'error' &&
      !message.text().startsWith('Failed to load resource')
    ) {
      problems.push(`console: ${message.text()}`);
    }
  });
  page.on('response', (response) => {
    if (response.status() >= 500) {
      problems.push(`${response.status()}: ${response.url()}`);
    }
  });
}

type Fixtures = {
  problems: string[];
  user: Account;
  workspace: Workspace;
  /** A second person in the workspace, not in the team, in their own browser. */
  member: { account: Account; context: BrowserContext; page: Page };
};

export const test = base.extend<Fixtures>({
  context: async ({ context }, use) => {
    await isolate(context);
    await use(context);
  },
  problems: [
    async ({ context }, use) => {
      const problems: string[] = [];
      context.on('page', (page) => watch(page, problems));
      await use(problems);
      expect(problems, 'errors while the test ran').toEqual([]);
    },
    { auto: true },
  ],
  user: async ({ context }, use) => {
    await use(await register(context.request));
  },
  workspace: async ({ context, user }, use) => {
    void user;
    await use(await createWorkspace(context.request));
  },
  member: async ({ browser, context, workspace, problems }, use) => {
    const other = await browser.newContext();
    await isolate(other);
    other.on('page', (page) => watch(page, problems));
    const account = await addMember(context.request, other.request, workspace);

    await use({ account, context: other, page: await other.newPage() });
    await other.close();
  },
});

export { expect };
