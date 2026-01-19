// Script to copy assets and manifest to dist directory

import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');
const distDir = join(rootDir, 'dist');

// Ensure dist directory exists
if (!existsSync(distDir)) {
  mkdirSync(distDir, { recursive: true });
}
if (!existsSync(join(distDir, 'src'))) {
  mkdirSync(join(distDir, 'src'), { recursive: true });
}
if (!existsSync(join(distDir, 'src', 'assets'))) {
  mkdirSync(join(distDir, 'src', 'assets'), { recursive: true });
}

// Files to copy
const filesToCopy = [
  { from: join(rootDir, 'src', 'manifest.json'), to: join(distDir, 'src', 'manifest.json') },
  { from: join(rootDir, 'src', 'popup.html'), to: join(distDir, 'src', 'popup.html') },
  { from: join(rootDir, 'assets', 'icon16.png'), to: join(distDir, 'src', 'assets', 'icon16.png') },
  { from: join(rootDir, 'assets', 'icon48.png'), to: join(distDir, 'src', 'assets', 'icon48.png') },
  { from: join(rootDir, 'assets', 'icon128.png'), to: join(distDir, 'src', 'assets', 'icon128.png') },
];

for (const { from, to } of filesToCopy) {
  try {
    copyFileSync(from, to);
    console.log(`Copied: ${from} -> ${to}`);
  } catch (error) {
    console.error(`Failed to copy ${from}:`, error);
  }
}

console.log('Assets copied successfully!');
