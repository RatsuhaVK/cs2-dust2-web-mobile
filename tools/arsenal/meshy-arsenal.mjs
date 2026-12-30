#!/usr/bin/env node
/**
 * Meshy AI v2 Arsenal Generator
 * - Reads MESHY_API_KEY from environment (never hardcoded).
 * - Supports multi-image-to-3d (1-4 images), image-to-3d, and text-to-3d on Meshy API v2.
 * - Downloads raw textured PBR .glb into assets/arsenal/raw/<id>.glb and logs task metadata.
 */
import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://api.meshy.ai/openapi/v2';
const API_KEY = process.env.MESHY_API_KEY;
if (!API_KEY) {
  console.error('ERROR: MESHY_API_KEY environment variable is required.');
  process.exit(1);
}

function parseArgs(argv) {
  const args = { images: [], model: 'meshy-7.5', polycount: 18000, resolution: '2k', mode: 'multi-image', id: '', prompt: '' };
  for (const a of argv) {
    if (a.startsWith('--id=')) args.id = a.slice(5);
    else if (a.startsWith('--image=')) args.images.push(a.slice(8));
    else if (a.startsWith('--model=')) args.model = a.slice(8);
    else if (a.startsWith('--polycount=')) args.polycount = Number(a.slice(12));
    else if (a.startsWith('--resolution=')) args.resolution = a.slice(13);
    else if (a.startsWith('--mode=')) args.mode = a.slice(7);
    else if (a.startsWith('--prompt=')) args.prompt = a.slice(9);
  }
  return args;
}

function toDataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

async function apiJson(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    throw new Error(`Meshy ${method} ${url} failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function runSingle(args) {
  if (!args.id) throw new Error('--id=<weapon_id> is required');
  const rawDir = path.resolve('assets/arsenal/raw');
  fs.mkdirSync(rawDir, { recursive: true });

  let endpoint = `${API_BASE}/multi-image-to-3d`;
  let payload;

  if (args.mode === 'text' || (args.images.length === 0 && args.prompt)) {
    endpoint = `${API_BASE}/text-to-3d`;
    payload = {
      prompt: args.prompt,
      ai_model: args.model,
      should_texture: true,
      texture_model: 'meshy-7',
      enable_pbr: true,
      texture_resolution: args.resolution,
      should_remesh: true,
      topology: 'triangle',
      target_polycount: args.polycount,
      target_formats: ['glb']
    };
  } else if (args.mode === 'image' || args.images.length === 1) {
    endpoint = `${API_BASE}/image-to-3d`;
    payload = {
      image_url: toDataUri(args.images[0]),
      ai_model: args.model,
      should_texture: true,
      texture_model: 'meshy-7',
      enable_pbr: true,
      texture_resolution: args.resolution,
      should_remesh: true,
      topology: 'triangle',
      target_polycount: args.polycount,
      target_formats: ['glb'],
      ...(args.model !== 'meshy-6-lite' ? { image_enhancement: false } : {})
    };
  } else {
    endpoint = `${API_BASE}/multi-image-to-3d`;
    payload = {
      image_urls: args.images.map(toDataUri),
      ai_model: args.model,
      should_texture: true,
      texture_model: 'meshy-7',
      enable_pbr: true,
      texture_resolution: args.resolution,
      should_remesh: true,
      topology: 'triangle',
      target_polycount: args.polycount,
      target_formats: ['glb'],
      ...(args.model !== 'meshy-6-lite' ? { image_enhancement: false } : {})
    };
  }

  console.log(`[Meshy] Submitting ${args.id} -> ${endpoint} (model=${args.model}, poly=${args.polycount}, res=${args.resolution}, images=${args.images.length})`);
  const created = await apiJson('POST', endpoint, payload);
  const taskId = created.id || created.result;
  console.log(`[Meshy] ${args.id} task=${taskId} status=${created.status} credits=${created.consumed_credits ?? '?'}`);

  let task = created;
  const startedAt = Date.now();
  while (task.status !== 'SUCCEEDED' && task.status !== 'FAILED' && task.status !== 'CANCELED') {
    await new Promise((r) => setTimeout(r, 6000));
    task = await apiJson('GET', `${API_BASE}/tasks/${taskId}`);
    const elapsed = Math.round((Date.now() - startedAt) / 1000);
    console.log(`[Meshy] ${args.id} (${elapsed}s) status=${task.status} progress=${task.progress ?? 0}%`);
    if (elapsed > 600) throw new Error(`Timeout waiting for task ${taskId}`);
  }

  if (task.status !== 'SUCCEEDED') {
    throw new Error(`Meshy task ${taskId} ended with ${task.status}: ${JSON.stringify(task.task_error)}`);
  }

  const glbUrl = task.output?.model_urls?.glb || task.model_urls?.glb;
  if (!glbUrl) throw new Error(`No GLB url in task output: ${JSON.stringify(task.output)}`);

  const outGlb = path.join(rawDir, `${args.id}.glb`);
  const resp = await fetch(glbUrl);
  if (!resp.ok) throw new Error(`Failed downloading GLB (${resp.status})`);
  const arrBuf = await resp.arrayBuffer();
  fs.writeFileSync(outGlb, Buffer.from(arrBuf));

  const metaPath = path.join(rawDir, `${args.id}.meshy.json`);
  fs.writeFileSync(metaPath, JSON.stringify({
    id: args.id,
    task_id: taskId,
    ai_model: args.model,
    consumed_credits: task.consumed_credits,
    face_count: task.output?.face_count,
    bytes: arrBuf.byteLength,
    thumbnail_url: task.output?.thumbnail_url || null,
    finished_at: task.finished_at
  }, null, 2));

  console.log(`[Meshy] DONE ${args.id}: ${outGlb} (${(arrBuf.byteLength / 1024 / 1024).toFixed(2)} MB, faces=${task.output?.face_count}, credits=${task.consumed_credits})`);
}

const args = parseArgs(process.argv.slice(2));
runSingle(args).catch((err) => {
  console.error(err);
  process.exit(1);
});
