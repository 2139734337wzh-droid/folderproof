# FolderProof

**交付文件、备份或换机后，核对两个文件夹里每个文件的内容。**

[下载单文件版](https://github.com/2139734337wzh-droid/folderproof/raw/refs/heads/main/FolderProof.html) · [English guide](#english) · [命令行](#cli) · [MIT](LICENSE)

例如，原件和副本都叫 `海报/01.png`，大小也一样。只要内容不同，FolderProof 就会标记为「改动」。你还可以用原件生成清单，带到另一台电脑上核对副本。整个过程可以断网完成。

## 双击使用

1. 下载 [FolderProof.html](FolderProof.html)。如果看到源代码，点击 GitHub 文件页右上角的 **Download raw file**，保留 `.html` 后缀。
2. 用新版 Chrome 或 Edge 打开。点击「试用示例」可以先看一份有 4 处差异的报告。点击「重新开始」后再选自己的文件。
3. 「原始文件」选发送前的文件夹。「交付副本」选接收后的文件夹。同一台电脑可以直接比较。
4. 如果原件在另一台电脑上，在那边只选原件，点「导出原始清单」。将清单保存在待核对目录**外面**。接收方在左栏点「导入 JSON 清单」，右栏选副本。
5. 点状态标签筛选，再用文件名搜索。CSV 导出包含全部结果，方便逐项补传。补传后重新选择文件夹复查。

> 浏览器的文件夹选择器可能显示“上传”字样。单文件版没有联网请求，也不会修改源文件。清单及 CSV 含相对路径、文件大小和摘要，分享前请检查文件名中是否有隐私信息。

| 标记 | 怎么处理 |
| --- | --- |
| 缺少 | 按相对路径从原件补传 |
| 改动 | 核对版本，保留双方文件再决定用哪一份 |
| 多出 | 确认是否改名、误放或意外打包 |
| 重复组 | 同组的非空文件大小和摘要相同，可能是有意备份 |
| 空文件 | 文件为 0 字节，检查它是否只是占位符 |

「重复组」和「空文件」仅作提示。有副本时检查副本，只有原件时检查原件。一组重复文件中的所有成员都会标记。移动或改名会同时显示旧路径缺少、新路径多出。

## English

**Compare two folders offline, or check a delivery against a portable manifest.** No package install, server or account is required. The browser app and the Node.js CLI share the same path, digest and report rules.

1. Download [FolderProof.html](https://github.com/2139734337wzh-droid/folderproof/raw/refs/heads/main/FolderProof.html) and open it in a recent desktop Chrome or Edge. Select **English** at the top.
2. Try the built-in sample. It has one missing path, one changed file and two extras. Try the duplicate filter, then click **Start over**.
3. Choose the original folder on the left. To check it elsewhere, save the source manifest outside the folder and load it on the receiving computer.
4. Choose the delivered folder on the right. Filter by status or search a relative path. **Export all CSV** always exports the whole report. Reselect the folder after making corrections.

The browser may describe choosing a folder as an upload. The standalone page does all processing locally. Reports contain relative file names, lengths and SHA-256 digests. Review paths before sharing a report. A manifest checks consistency with a reference you trust. It does not establish authorship or authenticity.

## CLI

Use Node.js 20 or newer. No dependencies. Run from the repository root with your data in separate directories. Keep output files **outside** both trees.

```sh
node folderproof.mjs snapshot ../original > ../manifest.json
node folderproof.mjs check ../manifest.json ../delivery
node folderproof.mjs check ../original ../delivery --csv > ../report.csv
node folderproof.mjs check ../original ../delivery --json > ../report.json
```

| Exit code | Meaning |
| --- | --- |
| `0` | Snapshot written or no path/content differences |
| `1` | Missing, changed or extra files |
| `2` | Invalid input or incomplete scan. Discard any redirected output |

For example, if the original has `1.txt` and `2.txt` while the delivery has a modified `1.txt` and a new `3.txt`, the normal check prints the following.

```text
[changed] 1.txt
[missing] 2.txt
[added] 3.txt
same 0 | missing 1 | changed 1 | added 1 | empty 0 | duplicate groups 0
```

### Rules and limits / 使用限制

- **Paths** are relative to each root. They are case-sensitive and use Unicode NFC and `/` separators. Normalization collisions, control characters, backslashes, absolute paths and parent traversal in manifests are errors. Renames count as missing plus extra.
- **Scope** includes regular files, including hidden files, except `.git`, `.DS_Store`, `Thumbs.db`, `desktop.ini`, `__MACOSX` and names beginning with `._`. Directory names above the root, timestamps, permissions, empty directories and extended attributes are outside the comparison.
- **Browser** hashes one file at a time, up to 128 MiB per file. A browser may omit inaccessible entries, symlinks or folders without files. Use the CLI for larger files or strict handling of special entries. The CLI streams regular files and stops on encountered symlinks or special files. Keep both directories stable during a scan.
- **Manifest** format `folderproof/1` stores a sorted `files` array with `path`, `size` in bytes and lowercase hex `sha256`. The 32 MiB limit applies to manifest import and export. A JSON report has a different schema. Use `snapshot` or **Save source manifest** for a reusable reference.
- **CSV** is UTF-8 with BOM. Formula-like path cells receive a leading apostrophe for spreadsheets. Use JSON for exact normalized paths. Duplicate groups exclude empty files. Empty and duplicate flags alone never produce exit code 1.

### Development

Edit `core.cjs` for shared rules, `browser.js` for interaction and `page.html` for the interface. Open the generated `FolderProof.html` for normal use. No build step is needed to run a downloaded copy.

```sh
node build.mjs
node --test test.mjs
node build.mjs --check
```

Bug reports are welcome. Please include the OS, browser or Node.js version, minimal steps and invented file names. Keep real customer files and private manifests out of public issues.

[MIT license](LICENSE)
