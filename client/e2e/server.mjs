// Runs the whole app for the end-to-end tests: its own database, build,
// server, queue worker and Reverb, so neither the dev database nor the dev
// servers are touched. Everything it creates is removed when it stops.
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const client = fileURLToPath(new URL('..', import.meta.url));
const root = join(client, '..');
const output = join(client, 'e2e', '.output');
const log = join(output, 'server.log');

const port = process.env.E2E_PORT ?? '8766';
const reverbPort = process.env.E2E_REVERB_PORT ?? '8767';
const adminUrl = process.env.E2E_DATABASE_URL ?? dotEnv('DATABASE_URL');

const database = `velocity_e2e_${process.pid}`;
const databaseUrl = new URL(adminUrl);
databaseUrl.pathname = `/${database}`;

const dir = mkdtempSync(join(tmpdir(), 'velocity-e2e-'));
const binary = join(dir, 'velocity');
const children = [];
let stopping = false;
let databaseCreated = false;

const env = {
  ...process.env,
  APP_ENV: 'local',
  APP_DEBUG: 'true',
  APP_KEY: `base64:${randomBytes(32).toString('base64')}`,
  APP_URL: `http://localhost:${port}`,
  APP_BASE_PATH: dir,
  DATABASE_URL: databaseUrl.href,
  BCRYPT_ROUNDS: '4',
  CACHE_STORE: 'database',
  SESSION_DRIVER: 'database',
  QUEUE_CONNECTION: 'database',
  BROADCAST_CONNECTION: 'reverb',
  REVERB_APP_ID: 'velocity',
  REVERB_APP_KEY: 'velocity-key',
  REVERB_APP_SECRET: 'velocity-secret',
  REVERB_HOST: 'localhost',
  REVERB_PORT: reverbPort,
  REVERB_SCHEME: 'http',
  MAIL_MAILER: 'log',
  MAIL_FROM_ADDRESS: 'e2e@example.com',
  FILESYSTEM_DISK: 'local',
  LOG_CHANNEL: 'stderr',
  LOG_LEVEL: 'info',
};

function dotEnv(key) {
  const line = readFileSync(join(root, '.env'), 'utf8')
    .split('\n')
    .find((entry) => entry.startsWith(`${key}=`));

  if (!line) {
    throw new Error(`Set E2E_DATABASE_URL, or ${key} in .env`);
  }

  return line.slice(key.length + 1).replace(/^["']|["']$/g, '');
}

function sql(statement) {
  execFileSync('psql', [adminUrl, '-v', 'ON_ERROR_STOP=1', '-qc', statement], {
    stdio: 'inherit',
  });
}

function run(command, args, cwd) {
  execFileSync(command, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function start(args) {
  const child = spawn(binary, args, { cwd: dir, env });
  const record = (chunk) => appendFileSync(log, chunk);
  child.stdout.on('data', record);
  child.stderr.on('data', record);
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`${args[0]} exited with ${code}, see ${log}`);
      stop(1);
    }
  });
  children.push(child);
}

function stop(code) {
  if (stopping) {
    return;
  }
  stopping = true;
  for (const child of children) {
    child.kill('SIGKILL');
  }
  if (databaseCreated) {
    sql(`drop database ${database} with (force)`);
  }
  rmSync(dir, { recursive: true, force: true });
  process.exit(code);
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

try {
  mkdirSync(output, { recursive: true });
  writeFileSync(log, '');

  run('npx', ['ng', 'build', `--output-path=${join(dir, 'build')}`], client);
  renameSync(join(dir, 'build', 'browser'), join(dir, 'public'));
  run(process.env.GO ?? 'go', ['build', '-o', binary, '.'], root);

  sql(`create database ${database}`);
  databaseCreated = true;
  run(binary, ['migrate', '--no-interaction'], dir);
  writeFileSync(join(output, 'database-url'), databaseUrl.href);

  start(['reverb:start', '--port', reverbPort]);
  start(['queue:work']);
  start(['serve', '--port', port]);
} catch (error) {
  console.error(error.message);
  stop(1);
}
