import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import fp from './core.cjs';

const file = (path, value = 'a', size = 1) => ({ path, size, sha256: value.repeat(64) });
const list = (...items) => fp.manifest(items);
const invoke = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('folderproof.mjs', import.meta.url)), ...args], {encoding:'utf8'});

test('snapshot sort order is reproducible; BOM imports are allowed', () => {
  const input = list(file('z'), file('A'), file('a'));
  assert.deepEqual(input.files.map(f => f.path), ['A','a','z']);
  assert.deepEqual(fp.parse('\ufeff' + JSON.stringify(input)), input);
});
test('a byte change at equal length counts as a change', () => {
  const r = fp.report(list(file('x')), list(file('x','b')));
  assert.equal(r.totals.changed,1);
  assert.equal(r.different,1);
});
test('a rename is reported on both paths', () => {
  const r = fp.report(list(file('1')), list(file('2')));
  assert.deepEqual(r.rows.map(f => f.status), ['missing','added']);
  assert.equal(r.different,2);
});
test('empty files are flagged separately from repeated non-empty content', () => {
  const a = list(file('a'),file('b'),file('c','b',0),file('d','b',0),file('e','d'),file('f','d'));
  const r = fp.report(a,a);
  assert.equal(r.different,0);
  assert.deepEqual(r.totals,{same:6,changed:0,missing:0,added:0,empty:2,duplicate:4,groups:2});
  assert.deepEqual(r.rows.map(f => f.group),[1,1,0,0,2,2]);
});
test('only the delivered side contributes warnings during comparison', () => {
  const a = list(file('a'),file('b'),file('e','f',0));
  const b = list(file('a'));
  assert.equal(fp.report(a,b).totals.duplicate,0);
  assert.equal(fp.report(a,b).totals.empty,0);
  assert.equal(fp.report(a).totals.duplicate,2);
});
test('Chinese paths work and NFC-equivalent paths match; ambiguity fails', () => {
  const a = file('合集/é.png'), b = file('合集/e\u0301.png');
  assert.equal(fp.report(list(a),list(b)).different,0);
  assert.throws(() => list(a,b),/duplicate/);
  assert.throws(() => list(a,a),/duplicate/);
});
test('untrusted path components and ignored entries are rejected', () => {
  for (const path of ['/root','c:/x','a/../b','./name','a//b','a\\b','x/','\n','N\0UL','.git/x','a/._foo']) {
    assert.throws(() => list(file(path)),/path/);
  }
});
test('unrecognized schema and malformed numbers and hashes fail closed', () => {
  for (const json of ['not json','{}','null','{"format":"folderproof/1"}','{"format":"v2","files":[]}']) {
    assert.throws(() => fp.parse(json));
  }
  for (const item of [null,file('f','g'),file('f','f',-1),file('f','a',0.5),file('f','a',2**54),{path:'x',size:1,sha256:'a'}]) {
    assert.throws(() => list(item));
  }
});
test('CSV quotes paths, includes a BOM, and neutralizes spreadsheet formulas', () => {
  const input = list(file(' =1+1'),file('@evil'),file('x,"a".txt'),file('＋注'));
  const csv = fp.csv(fp.report(input));
  assert.ok(csv.startsWith('\ufeff"path"'));
  assert.ok(csv.includes('"x,""a"".txt"'));
  for (const name of [' =1+1','@evil','＋注']) assert.ok(csv.includes('"\'' + name + '"'));
  assert.equal(input.files[0].path,' =1+1');
});
test('empty manifests compare without inventing files', () => {
  assert.equal(fp.report(list(),list()).rows.length,0);
  assert.equal(fp.report(list(file('a')),list()).totals.missing,1);
});

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(),'folderproof-'));
  t.after(() => rm(root,{recursive:true,force:true}));
  const a = join(root,'A'), b = join(root,'other');
  for (const dir of [a,b]) {
    await mkdir(join(dir,'图'),{recursive:true});
    await writeFile(join(dir,'图','1.txt'),'abc');
  }
  return {root,a,b};
}
test('CLI reads nested files, ignores system entries, uses a standard SHA-256, and round trips', async t => {
  const {root,a,b} = await fixture(t);
  await mkdir(join(a,'.git')); await writeFile(join(a,'.git','HEAD'),'private');
  for (const name of ['.DS_Store','._data','Thumbs.db','desktop.ini']) await writeFile(join(a,name),'ignored');
  const snap = invoke('snapshot',a);
  assert.equal(snap.status,0,snap.stderr);
  const x = fp.parse(snap.stdout);
  assert.deepEqual(x.files,[{path:'图/1.txt',size:3,sha256:'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'}]);
  const ref = join(root,'snapshot.json');
  await writeFile(ref,snap.stdout);
  assert.equal(invoke('check',ref,b).status,0);
  assert.equal(invoke('check',a,b).status,0);
  await writeFile(join(b,'图','1.txt'),'xyz');
  await writeFile(join(b,'extra'),'');
  const result = invoke('check',ref,b,'--json');
  assert.equal(result.status,1);
  const data = JSON.parse(result.stdout);
  assert.equal(data.totals.changed,1);
  assert.equal(data.totals.added,1);
  assert.equal(data.totals.empty,1);
  assert.equal(invoke('check',a,b,'--csv').stdout,fp.csv(data));
});
test('a symlink or missing source aborts the CLI without a partial snapshot', async t => {
  const {root,a,b} = await fixture(t);
  if (process.platform !== 'win32') {
    await symlink(b,join(a,'link'));
    const res = invoke('snapshot',a);
    assert.equal(res.status,2);
    assert.equal(res.stdout,'');
  }
  assert.equal(invoke('check',join(root,'absent'),b).status,2);
  assert.equal(invoke('check',a,b,'--bad').status,2);
});
test('browser build is current, self-contained and uses a restrictive default CSP', async () => {
  const check = spawnSync(process.execPath,[fileURLToPath(new URL('build.mjs',import.meta.url)),'--check']);
  assert.equal(check.status,0);
  const html = await readFile(new URL('FolderProof.html',import.meta.url),'utf8');
  assert.ok(html.includes("default-src 'none'"));
  assert.doesNotMatch(html,/\b(?:src|href)=["']https?:/);
  assert.doesNotMatch(html,/<!-- APP -->/);
});
