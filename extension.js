const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const os = require('os');

// ─── Supported formats ──────────────────────────────────────────────────────
const SUPPORTED_FORMATS = {
  '.zip':    { label: 'ZIP Archive',       icon: '🗜️' },
  '.tar':    { label: 'TAR Archive',       icon: '📦' },
  '.tar.gz': { label: 'GZipped TAR',       icon: '📦' },
  '.tgz':    { label: 'GZipped TAR',       icon: '📦' },
  '.tar.bz2':{ label: 'BZipped TAR',       icon: '📦' },
  '.tbz2':   { label: 'BZipped TAR',       icon: '📦' },
  '.tar.xz': { label: 'XZ TAR',            icon: '📦' },
  '.txz':    { label: 'XZ TAR',            icon: '📦' },
  '.gz':     { label: 'GZip File',         icon: '🗜️' },
  '.bz2':    { label: 'BZip2 File',        icon: '🗜️' },
  '.xz':     { label: 'XZ File',           icon: '🗜️' },
  '.7z':     { label: '7-Zip Archive',     icon: '🗜️' },
  '.rar':    { label: 'RAR Archive',       icon: '🗜️' },
  '.zst':    { label: 'Zstandard Archive', icon: '🗜️' },
  '.lz4':    { label: 'LZ4 Archive',       icon: '🗜️' },
};

// ─── Get file extension (handles .tar.gz etc.) ───────────────────────────────
function getArchiveExtension(filePath) {
  const base = path.basename(filePath).toLowerCase();
  const compound = ['.tar.gz', '.tar.bz2', '.tar.xz', '.tar.zst', '.tar.lz4'];
  for (const ext of compound) {
    if (base.endsWith(ext)) return ext;
  }
  return path.extname(base);
}

// ─── Check if a file is a supported archive ──────────────────────────────────
function isSupportedArchive(filePath) {
  return !!SUPPORTED_FORMATS[getArchiveExtension(filePath)];
}

// ─── Decompress logic ────────────────────────────────────────────────────────
function buildDecompressCommand(archivePath, outputDir, ext) {
  const quoted = `"${archivePath}"`;
  const outQ   = `"${outputDir}"`;

  switch (ext) {
    case '.zip':
      return `unzip -o ${quoted} -d ${outQ}`;
    case '.tar':
      return `tar -xf ${quoted} -C ${outQ}`;
    case '.tar.gz': case '.tgz':
      return `tar -xzf ${quoted} -C ${outQ}`;
    case '.tar.bz2': case '.tbz2':
      return `tar -xjf ${quoted} -C ${outQ}`;
    case '.tar.xz': case '.txz':
      return `tar -xJf ${quoted} -C ${outQ}`;
    case '.tar.zst':
      return `tar -x --zstd -f ${quoted} -C ${outQ}`;
    case '.gz':
      return `gunzip -c ${quoted} > ${outQ}/${path.basename(archivePath, '.gz')}`;
    case '.bz2':
      return `bunzip2 -c ${quoted} > ${outQ}/${path.basename(archivePath, '.bz2')}`;
    case '.xz':
      return `xz -dk ${quoted} -c > ${outQ}/${path.basename(archivePath, '.xz')}`;
    case '.7z':
      return `7z x ${quoted} -o${outQ} -y`;
    case '.rar':
      return `unrar x ${quoted} ${outQ}`;
    case '.zst':
      return `zstd -d ${quoted} -o ${outQ}/${path.basename(archivePath, '.zst')}`;
    case '.lz4':
      return `lz4 -d ${quoted} ${outQ}/${path.basename(archivePath, '.lz4')}`;
    default:
      return null;
  }
}

async function decompressFile(archivePath, outputDir) {
  const ext = getArchiveExtension(archivePath);
  const cmd = buildDecompressCommand(archivePath, outputDir, ext);

  if (!cmd) {
    throw new Error(`Unsupported archive format: ${ext}`);
  }

  return new Promise((resolve, reject) => {
    exec(cmd, { maxBuffer: 1024 * 1024 * 100 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Decompression failed: ${stderr || error.message}`));
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

// ─── List archive contents ───────────────────────────────────────────────────
async function listArchiveContents(archivePath) {
  const ext = getArchiveExtension(archivePath);
  let cmd;

  switch (ext) {
    case '.zip':
      cmd = `unzip -l "${archivePath}"`;
      break;
    case '.tar': case '.tar.gz': case '.tgz': case '.tar.bz2':
    case '.tbz2': case '.tar.xz': case '.txz':
      cmd = `tar -tf "${archivePath}"`;
      break;
    case '.7z':
      cmd = `7z l "${archivePath}"`;
      break;
    case '.rar':
      cmd = `unrar l "${archivePath}"`;
      break;
    default:
      return null;
  }

  return new Promise((resolve) => {
    exec(cmd, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout) => {
      resolve(error ? null : stdout);
    });
  });
}

// ─── Output directory picker ─────────────────────────────────────────────────
async function pickOutputDirectory(archivePath) {
  const config = vscode.workspace.getConfiguration('decompressor');
  const behavior = config.get('outputDirectory', 'ask');

  if (behavior === 'sameFolder') {
    return path.dirname(archivePath);
  }

  if (behavior === 'subFolder') {
    const name = path.basename(archivePath, getArchiveExtension(archivePath));
    const subDir = path.join(path.dirname(archivePath), name);
    if (!fs.existsSync(subDir)) fs.mkdirSync(subDir, { recursive: true });
    return subDir;
  }

  // 'ask' — show quick pick
  const choices = [
    { label: '$(folder) Same folder as archive', value: 'same' },
    { label: '$(folder-opened) New subfolder (archive name)', value: 'sub' },
    { label: '$(file-directory) Choose custom location...', value: 'custom' },
  ];

  const pick = await vscode.window.showQuickPick(choices, {
    placeHolder: 'Where should the files be extracted?',
    title: '📦 Decompressor — Choose Output Location',
  });

  if (!pick) return null;

  if (pick.value === 'same') {
    return path.dirname(archivePath);
  }

  if (pick.value === 'sub') {
    const name = path.basename(archivePath).replace(/\.(tar\.\w+|\w+)$/, '');
    const subDir = path.join(path.dirname(archivePath), name);
    if (!fs.existsSync(subDir)) fs.mkdirSync(subDir, { recursive: true });
    return subDir;
  }

  if (pick.value === 'custom') {
    const uri = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: 'Extract Here',
      title: 'Select Output Folder',
    });
    return uri?.[0]?.fsPath ?? null;
  }

  return null;
}

// ─── Main decompress command ─────────────────────────────────────────────────
async function runDecompressCommand(uri) {
  const filePath = uri?.fsPath ?? vscode.window.activeTextEditor?.document?.uri?.fsPath;

  if (!filePath) {
    vscode.window.showErrorMessage('No file selected for decompression.');
    return;
  }

  if (!fs.existsSync(filePath)) {
    vscode.window.showErrorMessage(`File not found: ${filePath}`);
    return;
  }

  if (!isSupportedArchive(filePath)) {
    vscode.window.showErrorMessage(
      `Unsupported format. Supported: ${Object.keys(SUPPORTED_FORMATS).join(', ')}`
    );
    return;
  }

  // Preview contents
  const config = vscode.workspace.getConfiguration('decompressor');
  const showPreview = config.get('showContentsPreview', true);

  if (showPreview) {
    vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'Reading archive…', cancellable: false },
      async () => {
        const contents = await listArchiveContents(filePath);
        if (contents) {
          const lines = contents.split('\n').filter(Boolean);
          const preview = lines.slice(0, 20).join('\n') + (lines.length > 20 ? `\n… and ${lines.length - 20} more` : '');
          const proceed = await vscode.window.showInformationMessage(
            `📦 ${path.basename(filePath)} — ${lines.length} entries\n\n${preview}`,
            { modal: true },
            'Extract',
            'Cancel'
          );
          if (proceed !== 'Extract') return;
        }
        await performExtraction(filePath);
      }
    );
  } else {
    await performExtraction(filePath);
  }
}

async function performExtraction(filePath) {
  const outputDir = await pickOutputDirectory(filePath);
  if (!outputDir) return;

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `🗜️ Extracting ${path.basename(filePath)}…`,
      cancellable: false,
    },
    async (progress) => {
      progress.report({ message: 'Decompressing…' });
      try {
        await decompressFile(filePath, outputDir);
        progress.report({ message: 'Done!', increment: 100 });

        const action = await vscode.window.showInformationMessage(
          `✅ Extracted to: ${outputDir}`,
          'Open Folder',
          'Reveal in Explorer'
        );

        if (action === 'Open Folder') {
          vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(outputDir), true);
        } else if (action === 'Reveal in Explorer') {
          vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(outputDir));
        }
      } catch (err) {
        vscode.window.showErrorMessage(`❌ Extraction failed: ${err.message}`);
      }
    }
  );
}

// ─── Batch decompress command ────────────────────────────────────────────────
async function runBatchDecompressCommand() {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders) {
    vscode.window.showErrorMessage('No workspace open.');
    return;
  }

  const uris = await vscode.window.showOpenDialog({
    canSelectMany: true,
    filters: {
      'Archives': ['zip', 'tar', 'gz', 'bz2', 'xz', '7z', 'rar', 'tgz', 'tbz2'],
    },
    openLabel: 'Select Archives to Extract',
    title: '📦 Batch Decompressor',
  });

  if (!uris || uris.length === 0) return;

  const outputDir = await pickOutputDirectory(uris[0].fsPath);
  if (!outputDir) return;

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `🗜️ Batch extracting ${uris.length} archives…`,
      cancellable: false,
    },
    async (progress) => {
      let done = 0;
      const errors = [];

      for (const uri of uris) {
        progress.report({
          message: `${path.basename(uri.fsPath)} (${done + 1}/${uris.length})`,
          increment: (1 / uris.length) * 100,
        });
        try {
          await decompressFile(uri.fsPath, outputDir);
        } catch (err) {
          errors.push(`${path.basename(uri.fsPath)}: ${err.message}`);
        }
        done++;
      }

      if (errors.length > 0) {
        vscode.window.showWarningMessage(
          `⚠️ Extracted ${done - errors.length}/${done}. ${errors.length} failed.`,
          'Show Errors'
        ).then(a => {
          if (a === 'Show Errors') {
            vscode.window.showErrorMessage(errors.join('\n'), { modal: true });
          }
        });
      } else {
        vscode.window.showInformationMessage(`✅ All ${done} archives extracted to: ${outputDir}`);
      }
    }
  );
}

// ─── Activation ──────────────────────────────────────────────────────────────
function activate(context) {
  console.log('🗜️ Decompressor extension activated');

  context.subscriptions.push(
    vscode.commands.registerCommand('decompressor.decompress', runDecompressCommand),
    vscode.commands.registerCommand('decompressor.batchDecompress', runBatchDecompressCommand),
  );

  // Status bar quick-access button
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.text = '$(archive) Decompress';
  statusBar.tooltip = 'Open Batch Decompressor';
  statusBar.command = 'decompressor.batchDecompress';
  statusBar.show();
  context.subscriptions.push(statusBar);

  // Auto-detect archives opened in editor
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(editor => {
      if (!editor) return;
      const fp = editor.document.uri.fsPath;
      if (isSupportedArchive(fp)) {
        vscode.window.showInformationMessage(
          `📦 ${path.basename(fp)} is a supported archive. Extract it?`,
          'Extract Now'
        ).then(a => {
          if (a === 'Extract Now') runDecompressCommand(editor.document.uri);
        });
      }
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
