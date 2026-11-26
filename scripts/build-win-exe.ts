import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const ASSET_GEN_PATH = path.join(ROOT, 'src', 'desktop', 'embeddedAssets.generated.ts');
const BUILD_WIN_DIR = path.join(ROOT, '.build-win');
const DOWNLOADS_DIR = path.join(ROOT, 'downloads');
const EXE_OUT = path.join(BUILD_WIN_DIR, 'ZeroPointArena.exe');
const ZIP_OUT = path.join(DOWNLOADS_DIR, 'ZeroPointArena-Windows.zip');

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function walkFiles(dir: string, baseDir: string, out: { urlPath: string; filePath: string }[] = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, baseDir, out);
    } else if (entry.isFile()) {
      const rel = '/' + path.relative(baseDir, full).split(path.sep).join('/');
      out.push({ urlPath: rel, filePath: full });
    }
  }
  return out;
}

function writeStubManifest() {
  fs.writeFileSync(
    ASSET_GEN_PATH,
    `export interface EmbeddedAsset {\n  mime: string;\n  base64: string;\n}\n\n// Populated automatically during \`npm run build:win\` before \`bun build --compile\`.\nexport const EMBEDDED_ASSETS: Record<string, EmbeddedAsset> = {};\n`,
    'utf8'
  );
}

async function main() {
  console.log('[1/4] Building production client bundle (vite build)...');
  execSync('npx vite build', { stdio: 'inherit', cwd: ROOT });

  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ directory not found after vite build.');
  }

  console.log('[2/4] Embedding dist/ assets into desktop bundle...');
  const files = walkFiles(DIST_DIR, DIST_DIR);
  const manifestLines: string[] = [
    'export interface EmbeddedAsset { mime: string; base64: string; }',
    'export const EMBEDDED_ASSETS: Record<string, EmbeddedAsset> = {',
  ];
  for (const f of files) {
    const ext = path.extname(f.filePath).toLowerCase();
    const mime = MIME_MAP[ext] ?? 'application/octet-stream';
    const b64 = fs.readFileSync(f.filePath).toString('base64');
    manifestLines.push(`  ${JSON.stringify(f.urlPath)}: { mime: ${JSON.stringify(mime)}, base64: ${JSON.stringify(b64)} },`);
  }
  manifestLines.push('};');
  fs.writeFileSync(ASSET_GEN_PATH, manifestLines.join('\n') + '\n', 'utf8');

  fs.mkdirSync(BUILD_WIN_DIR, { recursive: true });
  fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

  try {
    console.log('[3/4] Compiling standalone Windows x64 executable (ZeroPointArena.exe)...');
    execSync(
      `bun build --compile --target=bun-windows-x64 --windows-hide-console src/desktop/winEntry.ts --outfile "${EXE_OUT}"`,
      { stdio: 'inherit', cwd: ROOT }
    );

    console.log('[4/4] Compressing ZeroPointArena.exe into ZeroPointArena-Windows.zip...');
    const tmpZip = ZIP_OUT + '.tmp';
    execSync(
      `python3 -c "import zipfile; z=zipfile.ZipFile('${tmpZip}','w',zipfile.ZIP_DEFLATED,compresslevel=6); z.write('${EXE_OUT}','ZeroPointArena.exe'); z.close()"`,
      { stdio: 'inherit', cwd: ROOT }
    );
    fs.renameSync(tmpZip, ZIP_OUT);

    const zipSizeMb = (fs.statSync(ZIP_OUT).size / (1024 * 1024)).toFixed(1);
    console.log(`Done! Created ${ZIP_OUT} (${zipSizeMb} MB)`);
  } finally {
    writeStubManifest();
    if (fs.existsSync(EXE_OUT)) {
      fs.rmSync(EXE_OUT, { force: true });
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
