'use strict';
(() => {
  const fp = FolderProof;
  const $ = id => document.getElementById(id);
  const text = {
    zh: {
      local:'只在本机处理', title:'文件夹核对', lead:'交付、备份或换机后，查出漏传、改动和多出的文件。',
      demo:'试用示例', reset:'重新开始', stepA:'01  /  SOURCE', stepB:'02  /  COPY',
      source:'原始文件', target:'交付副本', pick:'选择文件夹', replace:'更换文件夹', load:'导入 JSON 清单',
      hintA:'将文件夹拖到这里，或导入此前导出的清单。', hintB:'拖入收到的文件夹，自动与原始文件核对。',
      clear:'移除副本', cancel:'取消', guide1:'交付前，留一份清单', body1:'选好原始文件夹就能导出 JSON，保存在待核对的目录外。',
      guide2:'收到后，逐个核对', body2:'有清单就不必保留两份原件。按相对路径、大小和 SHA-256 比对。',
      guide3:'文件留在本机', body3:'浏览器可能显示“上传”提示。这一页离线运行，不发送或修改文件。',
      save:'导出原始清单', csv:'导出全部 CSV', path:'相对路径', status:'状态', srcBytes:'原始大小', dstBytes:'副本大小', notes:'检查提示',
      noRows:'没有符合条件的文件', prev:'上一页', next:'下一页', search:'搜索文件路径', all:'全部', listed:'已记录',
      added:'多出', missing:'缺少', changed:'改动', same:'一致', duplicate:'重复', empty:'空文件', group:'重复组',
      rules:'核对规则、隐私及限制', rule1:'清单和 CSV 会列出相对文件名，请确认可以分享。文件内容不写入报告，工具也不会上传、删除或改写你的文件。',
      rule2:'只比较文件，忽略顶层目录名、时间戳、空目录、.git、.DS_Store、Thumbs.db、desktop.ini、__MACOSX 和以 ._ 开头的项目。路径区分大小写，按 Unicode NFC 规范化。改名计为缺少一个、多出一个。',
      rule3:'重复和空文件只统计副本，单独扫描时统计原始目录。重复组按非空文件的相同大小和摘要判定，组内所有文件都会标记。空文件和重复提示不影响一致性结论。',
      rule4:'浏览器只检查所选文件，可能省略链接和无法访问的项目。浏览器单文件上限 128 MiB，清单上限 32 MiB。大文件请用命令行版。核对只代表与清单相符，请从可信来源取得清单。',
      foot:'离线使用 · 不修改源文件', count:' 个文件', example:'示例 · ', result:' 处差异', match:'文件一致', overview:'原始文件概览',
      none:'没有可供核对的文件', noSource:'请先选择原始文件夹或导入清单。', unsupported:'请使用新版 Chrome 或 Edge 打开本地 HTML 文件。',
      limit:'单个文件超过 128 MiB。请使用命令行版核对：', tooBig:'清单超过 32 MiB，请分批处理。', one:'请只拖入一个文件夹，或使用“选择文件夹”。',
      read:'读取失败，未完成核对。请确认文件可访问且未被修改。', work:'正在读取', demoA:'设计交付 / 原稿', demoB:'设计交付 / 副本',
      ignored:'已忽略', caution:'含文件相对路径，分享前请检查。', warnings:'空文件和重复标记针对', aLabel:'原始文件', bLabel:'副本', noFiles:'未读取到文件，请重新选择。'
    },
    en: {
      local:'On-device only', title:'Compare folders', lead:'Find missing, changed and extra files after a handoff, backup or migration.',
      demo:'Try a sample', reset:'Start over', stepA:'01  /  SOURCE', stepB:'02  /  COPY', source:'Original files', target:'Delivered copy',
      pick:'Choose folder', replace:'Replace folder', load:'Load JSON manifest', hintA:'Drop the original folder here, or load a saved manifest.',
      hintB:'Drop the received folder here to compare it with the original.', clear:'Remove copy', cancel:'Cancel',
      guide1:'Keep a record', body1:'Select the original folder and save its JSON manifest outside both folders.',
      guide2:'Verify a delivery', body2:'A manifest replaces the original. Compare relative paths, byte counts and SHA-256.',
      guide3:'Stay offline', body3:'A browser may say “Upload”. This page reads files locally and never sends or changes them.',
      save:'Save source manifest', csv:'Export all CSV', path:'Relative path', status:'Status', srcBytes:'Source', dstBytes:'Copy', notes:'Flags',
      noRows:'No matching files', prev:'Previous', next:'Next', search:'Search paths', all:'All', listed:'Listed', added:'Extra', missing:'Missing',
      changed:'Changed', same:'Equal', duplicate:'Duplicates', empty:'Empty', group:'Group',
      rules:'Comparison rules, privacy & limits',
      rule1:'Manifests and reports expose relative file names. Review them before sharing. No file bodies are included. This tool never sends, deletes or edits your files.',
      rule2:'Only files are checked. Root names, timestamps, empty folders, .git, .DS_Store, Thumbs.db, desktop.ini, __MACOSX and names beginning with ._ are ignored. Paths use Unicode NFC and are case-sensitive. Renames appear as missing and extra paths.',
      rule3:'Duplicate and empty flags describe the copy, or the original in single-folder mode. All nonempty files with matching size and digest share a duplicate group. These flags do not change the equality result.',
      rule4:'Browsers can omit links and inaccessible files. The browser checks files up to 128 MiB each. Use the CLI for larger files. Manifests are limited to 32 MiB. Compare only against a trusted reference.',
      foot:'Offline · Read-only', count:' files', example:'Sample · ', result:' differences', match:'Files match', overview:'Original inventory',
      none:'No files to compare', noSource:'Choose the original folder or load a manifest first.', unsupported:'Open the downloaded page in recent Chrome or Edge.',
      limit:'File larger than 128 MiB. Use the CLI: ', tooBig:'Manifest exceeds 32 MiB. Split the folder.', one:'Drop a single folder or use Choose folder.',
      read:'Could not finish the scan. Check that all files are readable and stable.', work:'Reading', demoA:'Design / original', demoB:'Design / copy',
      ignored:'ignored', caution:'Review paths before sharing.', warnings:'Empty and duplicate flags refer to the', aLabel:'original', bLabel:'copy', noFiles:'No files received. Select a folder again.'
    }
  };
  let lang = 'zh', A = null, B = null, result = null, sample = false, job = null;
  let filter = 'all', page = 0;
  const t = key => text[lang][key];
  const perPage = 50;
  const bytes = value => {
    if (value == null) return '—';
    const i = Math.min(5, Math.floor(Math.log2(Math.max(value,1)) / 10));
    return (value / (1024 ** i)).toFixed(i ? 1 : 0) + ' ' + ['B','KiB','MiB','GiB','TiB','PiB'][i];
  };
  function label(tag, value, style = '') {
    const el = document.createElement(tag);
    el.textContent = value;
    el.className = style;
    return el;
  }
  function error(message = '') {
    $('message').hidden = !message;
    $('message').textContent = message;
  }
  function summary(side, item) {
    const box = $('summary' + side);
    box.replaceChildren();
    if (!item) box.textContent = t('hint' + side);
    else {
      const list = item.data.files;
      box.append(label('div', sample ? t('demo' + side) : item.name, 'name'),
        label('span', list.length + t('count') + ' · ' + bytes(list.reduce((s, f) => s + f.size, 0)) +
        (item.skipped ? ' · ' + t('ignored') + ' ' + item.skipped : '')));
    }
    $('pick' + side).textContent = t(item ? 'replace' : 'pick');
  }
  function redraw() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = 'FolderProof · ' + t('title');
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    $('language').textContent = lang === 'zh' ? 'English' : '中文';
    $('search').placeholder = t('search');
    $('search').setAttribute('aria-label', t('search'));
    summary('A', A); summary('B', B);
    $('reset').hidden = !A && !B;
    $('clearB').hidden = !B || sample;
    $('demo').hidden = !!A || !!B;
    $('panel').hidden = !result;
    $('guide').hidden = !!result;
    if (!result) return;
    const {rows, totals, different} = result;
    $('resultTitle').textContent = (sample ? t('example') : '') + (!rows.length ? t('none') :
      !B ? t('overview') : different ? different + t('result') : t('match'));
    $('resultSub').textContent = t('warnings') + (lang === 'en' ? ' ' : '') + t(B ? 'bLabel' : 'aLabel') + ' · ' + t('caution');
    $('dstHead').hidden = !B;
    $('tabs').replaceChildren();
    for (const key of ['all', ...(B ? ['missing','changed','added','same'] : []), 'duplicate', 'empty']) {
      const btn = label('button', t(key));
      btn.append(label('span', String(key === 'all' ? rows.length : totals[key]), 'num'));
      btn.dataset.key = key;
      btn.onclick = () => { filter = key; page = 0; drawTable(); };
      $('tabs').append(btn);
    }
    drawTable();
  }
  function drawTable() {
    if (!result) return;
    for (const btn of $('tabs').children) btn.setAttribute('aria-pressed', String(btn.dataset.key === filter));
    const query = $('search').value.normalize('NFC').toLowerCase();
    const list = result.rows.filter(r => (filter === 'all' || r.status === filter ||
      (filter === 'empty' && r.empty) || (filter === 'duplicate' && r.group)) && r.path.toLowerCase().includes(query));
    if (filter === 'duplicate') list.sort((a,b) => a.group - b.group);
    const start = page * perPage, end = Math.min(start + perPage, list.length);
    const frag = document.createDocumentFragment();
    for (const r of list.slice(start, end)) {
      const tr = document.createElement('tr');
      const status = label('td', '', 'status');
      status.append(label('span', t(r.status), 'badge ' + r.status));
      tr.append(label('td', r.path), status);
      for (const [f, side] of [[r.before, 'srcBytes'], ...(B ? [[r.after,'dstBytes']] : [])]) {
        const td = label('td', bytes(f?.size), 'bytes');
        td.dataset.label = t(side);
        if (f) td.title = f.size + ' B · SHA-256: ' + f.sha256;
        tr.append(td);
      }
      const notes = label('td', '', 'notes');
      if (r.empty) notes.append(label('span', t('empty'), 'badge attention'));
      if (r.group) notes.append(label('span', t('group') + ' ' + r.group, 'badge'));
      tr.append(notes);
      frag.append(tr);
    }
    $('rows').replaceChildren(frag);
    $('noRows').hidden = !!list.length;
    $('range').textContent = (list.length ? start + 1 : 0) + '–' + end + ' / ' + list.length;
    $('pager').hidden = list.length <= perPage;
    $('prev').disabled = !page;
    $('next').disabled = end >= list.length;
  }

  function refresh() {
    page = 0; filter = 'all'; $('search').value = '';
    result = A ? fp.report(A.data, B?.data) : null;
    redraw();
  }
  function tick(signal, label, value, total) {
    signal.throwIfAborted();
    $('meter').max = Math.max(1,total); $('meter').value = value;
    $('workLabel').textContent = t('work') + ' ' + label;
  }
  async function digest(buffer) {
    if (!window.crypto?.subtle) throw new Error(t('unsupported'));
    const hash = await crypto.subtle.digest('SHA-256',buffer);
    return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2,'0')).join('');
  }
  async function fromFiles(name, items, signal) {
    const out = [];
    let skipped = 0;
    if (!items.length) throw new Error(t('noFiles'));
    for (const [index, entry] of items.entries()) {
      const { file, path } = entry;
      signal.throwIfAborted();
      if (path.split('/').some(fp.ignored)) { skipped++; continue; }
      if (file.size > 128 * 1024 * 1024) throw new Error(t('limit') + path);
      tick(signal, (index+1) + ' / ' + items.length, index, items.length);
      const buf = await file.arrayBuffer();
      if (buf.byteLength !== file.size) throw new Error(t('read'));
      out.push({ path, size:file.size, sha256:await digest(buf) });
    }
    return { name, data:fp.manifest(out), skipped };
  }

  // readEntries returns batches, not the whole directory on all browsers.
  async function fromDrop(root, signal) {
    if (!root?.isDirectory) throw new Error(t('one'));
    const items = [];
    async function walk(dir, prefix) {
      const reader = dir.createReader();
      while (true) {
        signal.throwIfAborted();
        const batch = await new Promise((ok, fail) => reader.readEntries(ok, fail));
        if (!batch.length) break;
        for (const child of batch) {
          signal.throwIfAborted();
          const path = prefix + child.name;
          if (fp.ignored(child.name)) continue;
          if (child.isDirectory) await walk(child, path + '/');
          else if (child.isFile) items.push({path, file:await new Promise((ok, fail) => child.file(ok, fail))});
          else throw new Error(t('read'));
        }
      }
    }
    await walk(root, '');
    return fromFiles(root.name, items, signal);
  }

  async function run(side, load) {
    if (job) return;
    job = new AbortController();
    const signal = job.signal;
    error();
    if (sample) { A = B = null; sample = false; }
    if (side === 'A') A = null;
    if (side === 'B') B = null;
    result = null;
    redraw();
    $('progress').hidden = false;
    document.querySelectorAll('button:not(#cancel)').forEach(b => { b.disabled = true; });
    tick(signal, '…',0,1);
    try {
      const item = await load(signal);
      signal.throwIfAborted();
      if (side === 'demo') { [A,B] = item; sample = true; }
      else if (side === 'A') A = item;
      else B = item;
      if (B && !A) error(t('noSource'));
    } catch (err) {
      if (!signal.aborted) error(err.name === 'Error' ? err.message : t('read'));
    } finally {
      $('progress').hidden = true;
      document.querySelectorAll('button').forEach(b => { b.disabled = false; });
      job = null;
      refresh();
    }
  }
  for (const side of ['A','B']) {
    const input = $('input' + side), card = $('card' + side);
    $('pick' + side).onclick = () => {
      if (!('webkitdirectory' in input)) return error(t('unsupported'));
      input.click();
    };
    input.onchange = () => {
      const files = [...input.files];
      input.value = '';
      if (!files.length) return;
      run(side, signal => {
        const name = files[0].webkitRelativePath.split('/')[0];
        if (!name || files.some(f => !f.webkitRelativePath.startsWith(name + '/'))) throw new Error(t('one'));
        return fromFiles(name, files.map(file => ({file,path:file.webkitRelativePath.slice(name.length + 1)})), signal);
      });
    };
    card.ondragover = e => { e.preventDefault(); if (!job) card.classList.add('drag'); };
    card.ondragleave = e => { if (!card.contains(e.relatedTarget)) card.classList.remove('drag'); };
    card.ondrop = e => {
      e.preventDefault();
      card.classList.remove('drag');
      const entries = [...e.dataTransfer.items].filter(i => i.kind === 'file');
      const root = entries.length === 1 ? entries[0].webkitGetAsEntry?.() : null;
      if (!root?.isDirectory) return error(t('one'));
      run(side, signal => fromDrop(root, signal));
    };
  }
  for (const type of ['drop','dragover']) window.addEventListener(type, e => e.preventDefault());
  $('cancel').onclick = () => job?.abort();
  $('load').onclick = () => $('json').click();
  $('json').onchange = () => {
    const file = $('json').files[0];
    $('json').value = '';
    if (!file) return;
    run('A', async () => {
      if (file.size > fp.MAX_LIST_BYTES) throw new Error(t('tooBig'));
      return { name:file.name, data:fp.parse(await file.text()) };
    });
  };
  $('demo').onclick = () => run('demo', async signal => {
    const file = (path, body) => ({path, file:new File([body],path.split('/').pop())});
    const keep = file('01/cover.svg','<svg></svg>'), table = file('03/items.csv','name,count\npaper,6');
    const a = [keep, file('02/info.txt','v1'), table, file('04/readme.md','Instructions')];
    const b = [keep, file('02/info.txt','v2'), table, file('05/notes.txt',''), file('backup/items.csv','name,count\npaper,6')];
    return [await fromFiles('original',a,signal), await fromFiles('copy',b,signal)];
  });
  $('reset').onclick = () => { A = B = null; sample = false; error(); refresh(); };
  $('clearB').onclick = () => { B = null; error(); refresh(); };
  $('language').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; redraw(); };
  $('search').oninput = () => { page = 0; drawTable(); };
  $('prev').onclick = () => { page--; drawTable(); };
  $('next').onclick = () => { page++; drawTable(); };

  function download(data, type, filename) {
    const blob = new Blob([data], { type });
    if (type === 'application/json' && blob.size > fp.MAX_LIST_BYTES) return error(t('tooBig'));
    const link = label('a','');
    link.download = (sample ? 'sample-' : '') + filename;
    link.href = URL.createObjectURL(blob);
    document.body.append(link);
    link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  $('save').onclick = () => download(JSON.stringify(A.data,null,2) + '\n','application/json','folderproof-manifest.json');
  $('csv').onclick = () => download(fp.csv(result),'text/csv;charset=utf-8','folderproof-report.csv');
  redraw();
})();
