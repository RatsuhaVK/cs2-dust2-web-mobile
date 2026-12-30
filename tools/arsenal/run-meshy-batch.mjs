#!/usr/bin/env node
/**
 * Parallel Meshy AI v2 Batch Generator for all 30 Arsenal Assets.
 * - Skips any asset already present in assets/arsenal/raw/<id>.glb unless --force is passed.
 * - Concurrency limited to 4 concurrent Meshy tasks to stay friendly with rate limits.
 * - Automatically post-processes & texture-compresses each finished weapon into assets/arsenal/glb/<id>.glb.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { postprocessWeapon } from './postprocess-glb.mjs';

const PROMPTS_PATH = path.resolve('tools/arsenal/meshy-prompts.json');
const RAW_DIR = path.resolve('assets/arsenal/raw');
const COMPRESS_SCRIPT = path.resolve('tools/arsenal/compress-glb-textures.py');

const API_KEY = process.env.MESHY_API_KEY;
if (!API_KEY) {
  console.error('ERROR: MESHY_API_KEY env var is required.');
  process.exit(1);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const idArg = args.find((a) => a.startsWith('--ids='));
const concArg = args.find((a) => a.startsWith('--concurrency='));
const concurrency = concArg ? Math.max(1, Number(concArg.slice(14))) : 4;

const cfg = JSON.parse(fs.readFileSync(PROMPTS_PATH, 'utf8'));
const allIds = Object.keys(cfg.weapons);
const targetIds = idArg ? idArg.slice(6).split(',').filter(Boolean) : allIds;

const queue = [];
for (const id of targetIds) {
  const rawPath = path.join(RAW_DIR, `${id}.glb`);
  if (!force && fs.existsSync(rawPath)) {
    console.log(`[Batch] SKIP ${id} (already exists in raw/)`);
    continue;
  }
  queue.push(id);
}

console.log(`[Batch] Queued ${queue.length} weapons (concurrency=${concurrency}): ${queue.join(', ')}`);

function runOne(id) {
  return new Promise((resolve, reject) => {
    const spec = cfg.weapons[id];
    const child = spawn(
      process.execPath,
      [
        'tools/arsenal/meshy-arsenal.mjs',
        `--id=${id}`,
        '--mode=text',
        `--model=${spec.model}`,
        `--polycount=${spec.polycount}`,
        '--resolution=2k',
        `--prompt=${spec.prompt}`
      ],
      { env: process.env, stdio: 'inherit' }
    );
    child.on('exit', (code) => {
      if (code === 0) {
        try {
          const { outPath } = postprocessWeapon(id);
          execFileSync('python3', [COMPRESS_SCRIPT, outPath], { stdio: 'inherit' });
          resolve({ id, ok: true });
        } catch (err) {
          reject(err);
        }
      } else {
        reject(new Error(`meshy-arsenal failed for ${id} (exit ${code})`));
      }
    });
  });
}

async function main() {
  const failed = [];
  let idx = 0;
  async function worker() {
    while (idx < queue.length) {
      const id = queue[idx++];
      try {
        await runOne(id);
      } catch (err) {
        console.error(`[Batch] ERROR on ${id}:`, err.message);
        failed.push({ id, error: err.message });
      }
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, () => worker());
  await Promise.all(workers);

  console.log(`\n[Batch] Finished. Succeeded: ${queue.length - failed.length}/${queue.length}, Failed: ${failed.length}`);
  if (failed.length) {
    console.error(JSON.stringify(failed, null, 2));
    process.exit(1);
  }
}

main();
