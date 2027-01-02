const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = __dirname;
const pluginName = 'DynamicBackgrounds.plugin.js';
const pluginPath = path.join(root, pluginName);

function build() {
  const source = path.join(root, 'src');
  const files = fs.readdirSync(source).filter(name => /^\d{2}-[a-z0-9-]+\.js$/.test(name)).sort();
  if (!files.length) throw new Error('No numbered source files found in src/');
  return Buffer.concat(files.map(name => fs.readFileSync(path.join(source, name))));
}

function head(cwd) {
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
}

function check(bytes) {
  const product = head(root);
  const committed = execFileSync('git', ['cat-file', 'blob', product + ':' + pluginName], {
    cwd: root,
    maxBuffer: Infinity,
  });
  if (!bytes.equals(committed) || !fs.existsSync(pluginPath) || !bytes.equals(fs.readFileSync(pluginPath))) {
    throw new Error(pluginName + ' is out of date. Run node build.js and commit the source and generated plugin together.');
  }

  const testsDir = path.join(root, 'tests');
  const tests = head(testsDir);
  const settings = head(path.resolve(root, '../Lewdelle-Settings'));
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dynbg-check-')), 'tests.log');
  console.log('Test log: ' + log);
  const result = spawnSync(process.execPath, [
    path.join(testsDir, 'run-all-tests.js'), log, product, tests, settings,
  ], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
    throw new Error('Usage: node build.js [--check]');
  }
  const bytes = build();
  if (args[0] === '--check') {
    process.exitCode = check(bytes);
  } else if (!fs.existsSync(pluginPath) || !bytes.equals(fs.readFileSync(pluginPath))) {
    fs.writeFileSync(pluginPath, bytes);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
