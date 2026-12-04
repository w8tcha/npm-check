import path from 'node:path';
import process from 'node:process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {test, mock, afterEach} from 'node:test';
import {execa} from 'execa';
import captureConsole from '../helpers/capture-console.js';

// End-to-end through the public API (lib/index.js -> state -> lib/in), with the
// npm registry faked so no network call is made. The process-wide mock has to be
// registered before the API is imported.
// eslint-disable-next-line node-test/prefer-context-mock -- must be registered before the dynamic import below
mock.module('package-json', {
    defaultExport(name) {
        const fixture = {
            'left-pad-fixture': {versions: {'1.0.0': {}, '1.1.0': {}}, 'dist-tags': {latest: '1.1.0'}},
            'missing-fixture': {versions: {'2.0.0': {}}, 'dist-tags': {latest: '2.0.0'}},
            'loose-version-fixture': {versions: {'18.2.0': {}}, 'dist-tags': {latest: '18.2.0'}},
        }[name];

        return fixture ? Promise.resolve(fixture) : Promise.reject(new Error(`no registry fixture for "${name}"`));
    },
});

const {default: npmCheck} = await import('../../lib/index.js');

const dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(dirname, '..', 'fixtures');
const outdatedProject = path.join(fixtures, 'outdated-project');

// The global-mode tests point NODE_PATH at a fixture; put it back after every test.
const originalNodePath = process.env.NODE_PATH;
afterEach(() => {
    if (originalNodePath === undefined) {
        delete process.env.NODE_PATH;
    } else {
        process.env.NODE_PATH = originalNodePath;
    }
});

function setNodePath(value) {
    process.env.NODE_PATH = value;
}

function byName(packages) {
    return Object.fromEntries(packages.map(pkg => [pkg.moduleName, pkg]));
}

test('summarizes every dependency of a project', async t => {
    const state = await npmCheck({cwd: outdatedProject, skipUnused: true});
    const packages = byName(state.get('packages'));

    t.assert.deepStrictEqual(Object.keys(packages).toSorted((a, b) => a.localeCompare(b)), ['left-pad-fixture', 'missing-fixture']);
    t.assert.strictEqual(packages['left-pad-fixture'].bump, 'minor');
    t.assert.strictEqual(packages['missing-fixture'].notInstalled, true);
});

test('ignoreDev and devOnly pick the matching dependency lists', async t => {
    const production = await npmCheck({cwd: outdatedProject, skipUnused: true, ignoreDev: true});
    const devOnly = await npmCheck({cwd: outdatedProject, skipUnused: true, devOnly: true});

    t.assert.strictEqual(production.get('packages').length, 2);
    t.assert.deepStrictEqual(devOnly.get('packages'), []);
});

test('ignore skips matching packages', async t => {
    const state = await npmCheck({cwd: outdatedProject, skipUnused: true, ignore: 'left-*'});

    t.assert.deepStrictEqual(state.get('packages').map(pkg => pkg.moduleName), ['missing-fixture']);
});

test('rejects --production together with --dev-only', async t => {
    await t.assert.rejects(npmCheck({cwd: outdatedProject, ignoreDev: true, devOnly: true}), /Cannot use --production and --dev-only together/v);
});

test('rejects a directory without a package.json', async t => {
    await t.assert.rejects(npmCheck({cwd: path.join(fixtures, 'does-not-exist')}), /A package.json was not found/v);
});

test('rejects an invalid package.json', async t => {
    await t.assert.rejects(npmCheck({cwd: path.join(fixtures, 'invalid-json')}), /is not valid/v);
});

test('rejects an unknown option', async t => {
    await t.assert.rejects(npmCheck({cwd: outdatedProject, currentState: {}}), /unknown option "currentState"/v);
});

test('the API writes nothing to the terminal by default', async t => {
    // Run in a child process so the test runner's own output isn't in the way.
    // Both fixtures have no dependencies, so no registry call is made.
    const emptyProject = path.join(fixtures, 'empty-project');
    const script = `
        const {default: npmCheck} = await import(${JSON.stringify(pathToFileURL(path.join(dirname, '..', '..', 'lib', 'index.js')).href)});
        await npmCheck({cwd: ${JSON.stringify(emptyProject)}});
        await npmCheck({global: true});
    `;

    const result = await execa(process.execPath, ['--input-type=module', '--eval', script], {
        env: {NODE_PATH: emptyProject, FORCE_COLOR: '0'},
    });

    t.assert.strictEqual(result.stdout, '');
    t.assert.strictEqual(result.stderr, '');
});

test('global mode checks the packages installed in NODE_PATH', async t => {
    setNodePath(path.join(outdatedProject, 'node_modules'));

    const state = await npmCheck({global: true});
    const packages = byName(state.get('packages'));

    t.assert.strictEqual(state.get('cwd'), path.join(outdatedProject, 'node_modules'));
    t.assert.deepStrictEqual(state.get('globalPackages'), {'left-pad-fixture': '1.0.0', 'loose-version-fixture': '18.2', 'private-fixture': '1.0.0'});
    t.assert.strictEqual(packages['left-pad-fixture'].bump, 'minor');
});

test('global mode uses the first of several NODE_PATH entries and warns on stderr', async t => {
    const warnMock = t.mock.method(console, 'warn', () => {});
    setNodePath([path.join(outdatedProject, 'node_modules'), path.join(fixtures, 'nowhere')].join(path.delimiter));

    const state = await npmCheck({global: true, skipUnused: true});

    t.assert.strictEqual(state.get('cwd'), path.join(outdatedProject, 'node_modules'));
    t.assert.match(warnMock.mock.calls[0].arguments[0], /Using the first of multiple paths specified in NODE_PATH/v);
});

test('global mode rejects a NODE_PATH that does not exist', async t => {
    setNodePath(path.join(fixtures, 'nowhere'));

    await t.assert.rejects(npmCheck({global: true}), /does not exist\. Please check the NODE_PATH environment variable/v);
});

test('debug mode logs state changes and can dump the whole state', async t => {
    const output = captureConsole(t);

    const state = await npmCheck({cwd: outdatedProject, skipUnused: true, debug: true});
    state.inspectIfDebugMode();

    t.assert.match(output(), /\[npm-check\] debug\nset key cwd to value/v);
    t.assert.match(output(), /current state/v);
    t.assert.throws(() => state.get('nope'), /Can't get unknown option "nope"/v);
});
