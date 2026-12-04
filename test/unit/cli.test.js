import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {execa} from 'execa';

// Runs the real CLI in a child process. The fixtures used here have no
// dependencies (or fail before any lookup), so no registry call is made.
const dirname = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.join(dirname, '..', '..', 'bin', 'cli.js');
const fixtures = path.join(dirname, '..', 'fixtures');

function runCli(args, options = {}) {
    return execa(process.execPath, [cliPath, ...args], {
        reject: false,
        all: true,
        env: {
            NO_UPDATE_NOTIFIER: '1', NPM_CHECK_INSTALLER: '', FORCE_COLOR: '0', ...options.env,
        },
        cwd: options.cwd,
    });
}

test('a project with nothing to report exits 0', async t => {
    const result = await runCli([path.join(fixtures, 'empty-project'), '--no-spinner', '--no-emoji']);

    t.assert.strictEqual(result.exitCode, 0);
    t.assert.match(result.all, /Your modules look amazing/v);
});

test('-g says which global folder it checks', async t => {
    // A folder with no packages in it, so nothing is looked up in the registry.
    const emptyModules = path.join(fixtures, 'empty-project');
    const result = await runCli(['-g', '--no-spinner'], {env: {NODE_PATH: emptyModules}});

    t.assert.strictEqual(result.exitCode, 0);
    t.assert.ok(result.all.includes(`The global path you are searching is: ${emptyModules}`), result.all);
});

test('--no-spinner prints no progress lines', async t => {
    const result = await runCli([path.join(fixtures, 'empty-project'), '--no-spinner']);

    t.assert.doesNotMatch(result.all, /Checking/v);
});

test('--update-all and --update have nothing to install in an empty project', async t => {
    const updateAll = await runCli(['-y', '--no-spinner'], {cwd: path.join(fixtures, 'empty-project')});
    const update = await runCli(['-u', '--no-spinner'], {cwd: path.join(fixtures, 'empty-project')});

    t.assert.strictEqual(updateAll.exitCode, 0);
    t.assert.match(updateAll.all, /Your modules look amazing/v);
    t.assert.strictEqual(update.exitCode, 0);
    t.assert.match(update.all, /Your modules look amazing/v);
});

test('an invalid package.json exits 1 with a hint about --debug', async t => {
    const result = await runCli([path.join(fixtures, 'invalid-json')]);

    t.assert.strictEqual(result.exitCode, 1);
    t.assert.match(result.all, /is not valid\.\nFor more detail, add `--debug` to the command/v);
});

test('--debug prints where the error came from', async t => {
    const result = await runCli([path.join(fixtures, 'invalid-json'), '--debug']);

    t.assert.strictEqual(result.exitCode, 1);
    t.assert.match(result.all, /\[npm-check\] debug/v);
    t.assert.match(result.all, /read-package-json\.js/v);
    t.assert.doesNotMatch(result.all, /TypeError/v);
});

test('--production with --dev-only is rejected', async t => {
    const result = await runCli([path.join(fixtures, 'empty-project'), '--production', '--dev-only']);

    t.assert.strictEqual(result.exitCode, 1);
    t.assert.match(result.all, /Cannot use --production and --dev-only together/v);
});

test('a path that does not exist reports the missing package.json', async t => {
    const result = await runCli([path.join(fixtures, 'nowhere')]);

    t.assert.strictEqual(result.exitCode, 1);
    t.assert.match(result.all, /A package\.json was not found/v);
});
