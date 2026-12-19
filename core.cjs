/* FolderProof — the same comparison rules run in the CLI and the standalone page. */
'use strict';
const FolderProof = (() => {
  const FORMAT = 'folderproof/1';
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const MAX_LIST_BYTES = 32 * 1024 * 1024;
  const ignored = name => ['.DS_Store', 'Thumbs.db', 'desktop.ini', '.git', '__MACOSX'].includes(name) ||
    name.startsWith('._');

  function relative(name) {
    if (typeof name !== 'string' || !name || /[\\\u0000-\u001f\u007f]/u.test(name) ||
        /^[a-z]:/i.test(name) || name.split('/').some(n => !n || n === '.' || n === '..' || ignored(n))) {
      throw new Error('Invalid relative path / 无效相对路径: ' + String(name).slice(0, 250));
    }
    return name.normalize('NFC');
  }

  function manifest(files) {
    if (!Array.isArray(files)) throw new Error('Expected a file list / 清单缺少文件数组');
    const seen = new Set();
    const rows = files.map(item => {
      const path = relative(item?.path);
      if (seen.has(path)) throw new Error('Ambiguous or duplicate path / 路径重复或规范化后冲突: ' + path);
      seen.add(path);
      if (!Number.isSafeInteger(item.size) || item.size < 0 ||
          typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256)) {
        throw new Error('Invalid size or SHA-256 / 文件大小或摘要无效: ' + path);
      }
      return { path, size: item.size, sha256: item.sha256 };
    });
    return { format: FORMAT, files: rows.sort((a, b) => compare(a.path, b.path)) };
  }

  function parse(text) {
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw new Error('Invalid JSON / 清单不是有效的 JSON'); }
    if (data?.format !== FORMAT) throw new Error('Not a FolderProof v1 manifest / 清单格式或版本不符');
    return manifest(data.files);
  }

  // A path is always relative to the selected root. A rename is a missing path plus an addition.
  // Duplicate and empty flags describe the copy, or the source in single-folder mode.
  function report(source, copy) {
    const a = new Map(source.files.map(f => [f.path, f]));
    const b = copy ? new Map(copy.files.map(f => [f.path, f])) : a;
    const paths = [...new Set([...a.keys(), ...b.keys()])].sort(compare);
    const totals = { same: 0, missing: 0, changed: 0, added: 0, empty: 0, duplicate: 0, groups: 0 };
    const groups = new Map();
    const rows = paths.map(path => {
      const before = a.get(path) || null, after = b.get(path) || null;
      const status = !copy ? 'listed' : !before ? 'added' : !after ? 'missing' :
        before.size !== after.size || before.sha256 !== after.sha256 ? 'changed' : 'same';
      if (copy) totals[status]++;
      const empty = after?.size === 0;
      if (empty) totals.empty++;
      const row = { path, status, before, after, empty, group: 0 };
      if (after && !empty) {
        const key = after.size + ':' + after.sha256;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
      return row;
    });
    for (const members of groups.values()) {
      if (members.length < 2) continue;
      totals.groups++;
      totals.duplicate += members.length;
      for (const row of members) row.group = totals.groups;
    }
    return {
      mode: copy ? 'check' : 'inventory',
      different: totals.missing + totals.changed + totals.added,
      totals, rows
    };
  }

  // Quote all fields. Prefix potentially executable spreadsheet cells without changing JSON paths.
  function field(value) {
    let s = String(value ?? '');
    if (/^\s*[=+\-@＝＋－＠]/u.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  }
  function csv(result) {
    const out = [['path', 'status', 'source_bytes', 'copy_bytes', 'source_sha256', 'copy_sha256',
      'empty', 'duplicate_group']];
    const check = result.mode === 'check';
    for (const row of result.rows) {
      out.push([row.path, row.status, row.before?.size, check ? row.after?.size : '',
        row.before?.sha256, check ? row.after?.sha256 : '', row.empty ? 'yes' : '', row.group || '']);
    }
    return '\uFEFF' + out.map(row => row.map(field).join(',')).join('\r\n') + '\r\n';
  }

  return Object.freeze({ FORMAT, MAX_LIST_BYTES, ignored, relative, manifest, parse, report, csv });
})();
if (typeof module !== 'undefined') module.exports = FolderProof;
