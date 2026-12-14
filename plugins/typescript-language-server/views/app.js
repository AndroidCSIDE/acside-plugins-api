const $ = (id) => document.getElementById(id);

let themeUpdates = 0;

function applyTheme(theme) {
  if (!theme || !['light', 'dark'].includes(theme.colorScheme)) {
    return;
  }

  themeUpdates++;

  document.documentElement.dataset.theme = theme.colorScheme;

  console.log(
    '[TS/JS LSP] IDE theme:',
    theme.mode,
    '| Applied:',
    theme.colorScheme
  );
}

// Subscribe to theme changes.
// ACS also immediately provides the current theme.
const unsubscribeTheme = acs.ui.onDidChangeTheme((theme) => {
  applyTheme(theme);
});

// Fallback initial theme retrieval.
// Prevents an older initial response from overwriting
// a newer theme event.
acs.ui.getTheme()
  .then((theme) => {
    if (themeUpdates === 0) {
      applyTheme(theme);
    }
  })
  .catch((error) => {
    console.warn('[TS/JS LSP] Theme retrieval failed:', error);
  });


// INSTALLATION LOGIC
const LSP_BIN = '${pluginDataDir}/node_modules/.bin/typescript-language-server';
const TSSERVER = '${pluginDataDir}/node_modules/typescript/lib/tsserver.js';
const HTML_BIN = '${pluginDataDir}/node_modules/.bin/vscode-html-language-server';

const TS_JS_LANGUAGES = [
  { languageId: 'typescript', extensions: ['ts', 'tsx', 'mts', 'cts'] },
  { languageId: 'javascript', extensions: ['js', 'jsx', 'mjs', 'cjs'] }
];

const HTML_LANGUAGE = { languageId: 'html', extensions: ['html', 'htm'] };

const MAX_LOG_LINES = 1200;

function log(m, c) {
  const container = $('log');
  const s = document.createElement('div');
  if (c) s.className = c;
  s.textContent = m;
  container.appendChild(s);
  while (container.childElementCount > MAX_LOG_LINES) {
    container.removeChild(container.firstElementChild);
  }
  container.scrollTop = container.scrollHeight;
}

function logOutput(text, cls) {
  if (!text) return;
  String(text)
    .replace(/\r/g, '\n')
    .split('\n')
    .forEach(line => {
      if (line.length > 0) log(line, cls);
    });
}

function step(id, state, hint) {
  $('s-' + id).className = 'step ' + state;
  if (hint) $('h-' + id).textContent = hint;
}

function msg(text, cls) {
  $('msg').textContent = text;
  $('msg').className = cls || '';
}

async function run(executable, args, cwd) {
  log('$ ' + executable + ' ' + args.join(' '));
  log('Waiting for command approval...');

  let child;
  try {
    child = await acs.terminal.spawn({
      executable,
      args,
      cwd
    });
  } catch (e) {
    const m = e && e.message ? e.message : String(e);
    log('Could not start ' + executable + ': ' + m, 'err');
    throw new Error(
      /approval was cancelled/i.test(m)
        ? 'Command approval was cancelled. Tap Install and approve the command when the dialog appears.'
        : 'Could not start ' + executable + ': ' + m
    );
  }

  log('Started ' + executable + ' (pid ' + child.processId + ').', 'ok');

  let stderrText = '';
  child.onStdout(data => logOutput(data, 'out'));
  child.onStderr(data => {
    stderrText += String(data);
    logOutput(data, 'err');
  });

  child.closeStdin().catch(() => {});

  const exitCode = await new Promise(resolve => {
    child.onExit(code => resolve(code));
  });

  if (exitCode !== 0) {
    const status = exitCode == null ? 'unknown status' : String(exitCode);
    const detail = stderrText.trim().slice(-1200);
    log(executable + ' exited with ' + status, 'err');
    throw new Error(
      executable + ' exited with ' + status + (detail ? ': ' + detail : '')
    );
  }

  log(executable + ' finished.', 'ok');
  return { exitCode };
}

async function has(name) {
  try {
    return (await acs.terminal.resolve(name)).available;
  } catch (e) {
    return false;
  }
}

async function ensureNode() {
  step('node', 'active', 'Checking...');

  const nodeOk = await has('node');
  const npmOk = await has('npm');

  if (nodeOk && npmOk) {
    log('Node.js and npm found.', 'ok');
    step('node', 'done', 'Already installed');
    return;
  }

  step('node', 'active', 'Installing...');
  log('Node.js/npm missing, installing...');

  if (await has('pkg')) {
    await run('pkg', ['install', '-y', 'nodejs']);
  } else if (await has('apt-get')) {
    await run('apt-get', ['update']);
    await run('apt-get', ['install', '-y', 'nodejs', 'npm']);
  } else if (await has('apk')) {
    await run('apk', ['add', 'nodejs', 'npm']);
  } else if (await has('pacman')) {
    await run('pacman', ['-S', '--noconfirm', 'nodejs', 'npm']);
  } else if (await has('dnf')) {
    await run('dnf', ['install', '-y', 'nodejs', 'npm']);
  } else {
    throw new Error(
      'No supported package manager found. Install Node.js manually.'
    );
  }

  if (!(await has('node')) || !(await has('npm'))) {
    throw new Error(
      'Node.js still not found on PATH after install. Restart ACS and try again.'
    );
  }

  log('Node.js installed.', 'ok');
  step('node', 'done', 'Installed');
}

async function install() {
  const go = $('go');

  go.disabled = true;
  $('bar').classList.add('on');
  msg('');

  let current = 'node';

  try {
    await ensureNode();

    current = 'pkg';
    step('pkg', 'active', 'Installing...');

    await acs.fs.writeFile(
      'data:package.json',
      JSON.stringify({
        name: 'acs-ts-lsp-deps',
        private: true,
        dependencies: {
          typescript: '6.0.3'
        }
      })
    );

    // typescript provides tsserver, which the language server wraps.
    // Both are installed side by side so the server can resolve it.
    // TypeScript 7 no longer ships lib/tsserver.js, which typescript-language-server
    // and the LSP registration depend on. Pin the last compatible line.
    await run(
      'npm',
      [
        'install',
        'typescript@6.0.3',
        'typescript-language-server',
        'vscode-langservers-extracted'
      ],
      'data:'
    );

    const bin = 'data:node_modules/.bin/typescript-language-server';
    const htmlBin = 'data:node_modules/.bin/vscode-html-language-server';

    await acs.fs.stat(bin);
    await acs.fs.stat('data:node_modules/typescript/lib/tsserver.js');
    await acs.fs.stat(htmlBin);
    await acs.fs.setExecutable(bin, true).catch(() => {});
    await acs.fs.setExecutable(htmlBin, true).catch(() => {});

    step('pkg', 'done', 'Installed');

    current = 'reg';
    step('reg', 'active', 'Registering...');

    for (const lang of TS_JS_LANGUAGES) {
      await acs.lsp.registerServer({
        languageId: lang.languageId,
        extensions: lang.extensions,
        command: LSP_BIN,
        args: ['--stdio'],
        initializationOptions: {
          tsserver: {
            path: TSSERVER
          }
        }
      });
      log('Registered ' + lang.languageId + ' (' + lang.extensions.join(', ') + ').', 'ok');
    }

    await acs.lsp.registerServer({
      languageId: HTML_LANGUAGE.languageId,
      extensions: HTML_LANGUAGE.extensions,
      command: HTML_BIN,
      args: ['--stdio'],
      initializationOptions: {
        provideFormatter: true,
        embeddedLanguages: {
          css: true,
          javascript: true
        }
      }
    });
    log(
      'Registered ' + HTML_LANGUAGE.languageId +
      ' (' + HTML_LANGUAGE.extensions.join(', ') + ').',
      'ok'
    );

    await acs.fs.writeFile(
      'data:.installed',
      new Date().toISOString()
    );

    step('reg', 'done', 'Ready for .ts, .tsx, .js, .jsx and .html files');

    log('TypeScript, JavaScript and HTML language servers installed and registered.', 'ok');

    msg('All set. You can close this dialog.', 'ok');

    $('skip').textContent = 'Close';
    go.style.display = 'none';

  } catch (e) {
    const m = e && e.message ? e.message : String(e);

    log('Failed: ' + m, 'err');
    step(current, 'error', 'Failed');
    msg(m, 'err');

    go.textContent = 'Retry';
    go.disabled = false;

  } finally {
    $('bar').classList.remove('on');
  }
}

$('go').onclick = install;

$('skip').onclick = () => {
  msg('Skipped. This dialog will appear again next start.');
};
