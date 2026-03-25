import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const runtimeConfig = {
  apiBaseUrl: process.env.PUBLIC_API_BASE_URL ?? '',
  supabaseUrl: process.env.PUBLIC_SUPABASE_URL ?? '',
  supabasePublishableKey: process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
};

const outputPath = fileURLToPath(new URL('../public/env.js', import.meta.url));
const fileContents = `window.__env = ${JSON.stringify(runtimeConfig, null, 2)};\n`;

await writeFile(outputPath, fileContents, 'utf8');
