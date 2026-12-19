import { readFile, writeFile } from 'node:fs/promises';
const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const template = await read('page.html');
const core = await read('core.cjs');
const app = await read('browser.js');
if ([core, app].some(s => /<\/script/i.test(s))) throw new Error('Unexpected script end tag');
const html = template.replace('<!-- APP -->', () => '<script>\n' + core + '\n' + app + '\n</script>');
if (process.argv.includes('--check')) {
  if (html !== await read('FolderProof.html')) throw new Error('Run node build.mjs before publishing');
} else {
  await writeFile(new URL('FolderProof.html', import.meta.url), html);
}
