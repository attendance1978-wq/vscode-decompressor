# ⚡ Decompressor — Archive Extractor for VS Code

> Extract any archive format directly from the VS Code Explorer — with a custom icon, smart output selection, and batch support.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🗜️ **Multi-format support** | ZIP, TAR, TAR.GZ, TAR.BZ2, TAR.XZ, GZ, BZ2, XZ, 7Z, RAR, ZST, LZ4 |
| 📂 **Smart output** | Same folder, auto-subfolder, or custom destination |
| 👁️ **Contents preview** | See what's inside before extracting |
| 📦 **Batch extract** | Extract multiple archives at once |
| 🎨 **Custom file icons** | Compressed file types get a distinct purple archive icon |
| ⌨️ **Keybindings** | `Ctrl+Shift+E` to extract, `Ctrl+Shift+B` for batch |
| 🔔 **Auto-detect** | Get prompted to extract when you open an archive |

---

## 🚀 Usage

### Right-click in Explorer
Right-click any archive file → **⚡ Extract Archive Here**

### Command Palette
`Ctrl+Shift+P` → **Decompressor: Extract Archive Here**

### Keyboard Shortcut
- `Ctrl+Shift+E` (Windows/Linux) or `Cmd+Shift+E` (Mac) — extract focused file
- `Ctrl+Shift+B` (Windows/Linux) or `Cmd+Shift+B` (Mac) — open batch extractor

### Status Bar
Click the `$(archive) Decompress` button in the bottom-right status bar for batch mode.

---

## 🎨 Custom Icons

Enable the **Decompressor File Icons** theme to get a distinct archive icon for all compressed file types:

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run **Preferences: File Icon Theme**
3. Select **Decompressor File Icons**

---

## ⚙️ Configuration

| Setting | Default | Description |
|---|---|---|
| `decompressor.outputDirectory` | `ask` | `ask` / `sameFolder` / `subFolder` |
| `decompressor.showContentsPreview` | `true` | Show file list before extracting |
| `decompressor.autoDetectOnOpen` | `true` | Prompt when an archive is opened |

---

## 📦 Supported Formats

| Extension | Format |
|---|---|
| `.zip` | ZIP Archive |
| `.tar` | TAR Archive |
| `.tar.gz` / `.tgz` | GZipped TAR |
| `.tar.bz2` / `.tbz2` | BZipped TAR |
| `.tar.xz` / `.txz` | XZ Compressed TAR |
| `.gz` | GZip |
| `.bz2` | BZip2 |
| `.xz` | XZ |
| `.7z` | 7-Zip |
| `.rar` | RAR Archive |
| `.zst` | Zstandard |
| `.lz4` | LZ4 |

---

## 🛠️ Requirements

The extension uses native OS tools. Ensure these are available in your `PATH`:

| Format | Tool needed |
|---|---|
| ZIP | `unzip` |
| TAR | `tar` (built-in on macOS/Linux) |
| 7Z | `7z` (p7zip) |
| RAR | `unrar` |
| ZST | `zstd` |
| LZ4 | `lz4` |

On **Windows**, install [Git Bash](https://git-scm.com/), [WSL](https://docs.microsoft.com/en-us/windows/wsl/), or [7-Zip](https://www.7-zip.org/) and ensure the tools are in your PATH.

---

## 📄 License

MIT © 2024
