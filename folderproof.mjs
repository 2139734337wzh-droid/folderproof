#!/usr/bin/env node
import { lstat, readdir, readFile, open } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import fp from './core.cjs';

const help = [
  'FolderProof 1.0.0 — local folder comparison (Node.js 20+)',
  '  node folderproof.mjs snapshot SOURCE_DIR > manifest.json',
  '  node folderproof.mjs check SOURCE_DIR|MANIFEST.json COPY_DIR [--json|--csv]',
  'Keep the manifest and output files outside both folders.',
  'Exit codes: 0 = success or equal, 1 = differences, 2 = incomplete scan or invalid input.'
].join('\n');

async function hashFile(full, path, start) {
  const file = await open(full, 'r');
  try {
    const hash = createHash('sha256');
    for await (const buf of file.createReadStream({autoClose: false})) hash.update(buf);
    const end = await file.stat();
    if (['dev', 'ino', 'size', 'mtimeMs', 'ctimeMs'].some(k => start[k] !== end[k])) {
      throw new Error('File changed during scan: ' + path);
    }
    return { path, size: end.size, sha256: hash.digest('hex') };
  } finally { await file.close(); }
}

async function scan(root) {
  if (!(await lstat(root)).isDirectory()) throw new Error('Expected a directory (no symlinks): ' + root);
  const files = [];
  async function walk(dir, prefix) {
    for (const name of await readdir(dir)) {
      if (fp.ignored(name)) continue;
      const path = fp.relative(prefix + name), full = join(dir, name);
      const info = await lstat(full);
      if (info.isDirectory()) await walk(full, path + '/');
      else if (info.isFile()) files.push(await hashFile(full, path, info));
      else throw new Error('Symlink or special file: ' + path);
    }
  }
  await walk(root, '');
  return fp.manifest(files);
}

async function reference(path) {
  const info = await lstat(path);
  if (info.isDirectory()) return scan(path);
  if (!info.isFile() || info.size > fp.MAX_LIST_BYTES) throw new Error('Invalid or oversized manifest: ' + path);
  return fp.parse(await readFile(path, 'utf8'));
}

async function main(args) {
  const [command, source, target, format] = args;
  if (command === '--help' || command === '-h') { console.log(help); return; }
  if (command === 'snapshot' && args.length === 2) {
    const data = JSON.stringify(await scan(source), null, 2) + '\n';
    if (Buffer.byteLength(data) > fp.MAX_LIST_BYTES) throw new Error('Manifest exceeds 32 MiB. Split the folder.');
    process.stdout.write(data);
    return;
  }
  if (command !== 'check' || !target || args.length > 4 || ![undefined, '--json', '--csv'].includes(format)) {
    throw new Error(help);
  }
  const result = fp.report(await reference(source), await scan(target));
  if (format === '--json') console.log(JSON.stringify(result, null, 2));
  else if (format === '--csv') process.stdout.write(fp.csv(result));
  else {
    for (const r of result.rows) {
      const flags = [r.status === 'same' ? '' : r.status, r.empty ? 'empty' : '',
        r.group ? 'duplicate #' + r.group : ''].filter(Boolean);
      if (flags.length) console.log('[' + flags.join(', ') + '] ' + r.path);
    }
    const t = result.totals;
    console.log('same ' + t.same + ' | missing ' + t.missing + ' | changed ' + t.changed +
      ' | added ' + t.added + ' | empty ' + t.empty + ' | duplicate groups ' + t.groups);
  }
  if (result.different) process.exitCode = 1;
}
main(process.argv.slice(2)).catch(err => { console.error(err.message); process.exitCode = 2; });
