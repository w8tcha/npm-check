import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import checkUnused from '../../lib/in/get-unused-packages.js';
import readPackageJson from '../../lib/in/read-package-json.js';
import createFakeState from '../helpers/fake-state.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureCwd = path.join(dirname, '..', 'fixtures', 'unused-project');
const cwdPackageJson = readPackageJson(path.join(fixtureCwd, 'package.json'));

test('flags a dependency depcheck cannot find any usage of', async () => {
    const state = createFakeState({cwd: fixtureCwd, cwdPackageJson});

    await checkUnused(state);

    assert.deepEqual(state.get('unusedDependencies'), ['unused-fixture']);
});

test('skips the scan when --skip-unused is set', async () => {
    const state = createFakeState({
        cwd: fixtureCwd,
        cwdPackageJson,
        skipUnused: true,
        unusedDependencies: 'untouched',
    });

    await checkUnused(state);

    assert.equal(state.get('unusedDependencies'), 'untouched');
});

test('skips the scan during --update-all, same as --update', async () => {
    const state = createFakeState({
        cwd: fixtureCwd,
        cwdPackageJson,
        updateAll: true,
        unusedDependencies: 'untouched',
    });

    await checkUnused(state);

    assert.equal(state.get('unusedDependencies'), 'untouched');
});

test('reads .npmcheckrc from the checked directory, not process.cwd()', async () => {
    const rcCwd = path.join(dirname, '..', 'fixtures', 'rc-project');
    const state = createFakeState({cwd: rcCwd, cwdPackageJson: readPackageJson(path.join(rcCwd, 'package.json'))});

    await checkUnused(state);

    assert.deepEqual(state.get('unusedDependencies'), ['unused-fixture']);
});

test('still scans a package.json that has no "name" field', async () => {
    const {name, ...namelessPackageJson} = cwdPackageJson;
    const state = createFakeState({cwd: fixtureCwd, cwdPackageJson: namelessPackageJson});

    await checkUnused(state);

    assert.deepEqual(state.get('unusedDependencies'), ['unused-fixture']);
});

test('passes the requested depcheck specials through', async () => {
    const state = createFakeState({cwd: fixtureCwd, cwdPackageJson, specials: 'bin,not-a-special'});

    await checkUnused(state);

    assert.deepEqual(state.get('unusedDependencies'), ['unused-fixture']);
});

test('carries on with defaults when .npmcheckrc.json cannot be parsed', async t => {
    const errorMock = t.mock.method(console, 'error', () => {});
    const badRcCwd = path.join(dirname, '..', 'fixtures', 'bad-rc-project');
    const state = createFakeState({cwd: badRcCwd, cwdPackageJson: readPackageJson(path.join(badRcCwd, 'package.json'))});

    await checkUnused(state);

    t.assert.deepStrictEqual(state.get('unusedDependencies'), []);
    t.assert.match(errorMock.mock.calls[0].arguments[0], /Error parsing rc file; skipping it/v);
});

test('reports an extensionless .npmcheckrc that cannot be parsed instead of silently skipping it', async t => {
    const errorMock = t.mock.method(console, 'error', () => {});
    const badRcCwd = path.join(dirname, '..', 'fixtures', 'bad-extensionless-rc-project');
    const state = createFakeState({cwd: badRcCwd, cwdPackageJson: readPackageJson(path.join(badRcCwd, 'package.json'))});

    await checkUnused(state);

    t.assert.strictEqual(errorMock.mock.callCount(), 1);
    t.assert.match(errorMock.mock.calls[0].arguments[0], /Error parsing rc file; skipping it; error: Cannot read config file: .*\.npmcheckrc/v);
    t.assert.deepStrictEqual(state.get('unusedDependencies'), ['unused-fixture']);
});

// Builds a throwaway project under a parent folder whose own .npmcheckrc ignores
// "parent-ignored", so a test can see whether the parent's rc file was picked up.
function makeRcProject(t, files) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-check-rc-'));
    t.after(() => fs.rmSync(root, {recursive: true, force: true}));
    fs.writeFileSync(path.join(root, '.npmcheckrc'), '{"depcheck": {"ignoreMatches": ["parent-ignored"]}}');

    const project = path.join(root, 'project');
    fs.mkdirSync(project);
    const packageJson = {name: 'p', dependencies: {'parent-ignored': '^1.0.0', 'unused-fixture': '^1.0.0'}};
    fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify(packageJson));
    for (const [name, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(project, name), content);
    }

    return createFakeState({cwd: project, cwdPackageJson: readPackageJson(path.join(project, 'package.json'))});
}

test('a broken extensionless .npmcheckrc does not fall back to the rc file of a parent folder', async t => {
    const errorMock = t.mock.method(console, 'error', () => {});
    const state = makeRcProject(t, {'.npmcheckrc': 'depcheck: [unclosed'});

    await checkUnused(state);

    t.assert.strictEqual(errorMock.mock.callCount(), 1);
    t.assert.deepStrictEqual(state.get('unusedDependencies').toSorted((a, b) => a.localeCompare(b)), ['parent-ignored', 'unused-fixture']);
});

test('a valid .npmcheckrc.json next to a broken extensionless one wins without an error', async t => {
    const errorMock = t.mock.method(console, 'error', () => {});
    const state = makeRcProject(t, {
        '.npmcheckrc': '{"depcheck": ',
        '.npmcheckrc.json': '{"depcheck": {"ignoreMatches": ["unused-fixture"]}}',
    });

    await checkUnused(state);

    t.assert.strictEqual(errorMock.mock.callCount(), 0);
    t.assert.deepStrictEqual(state.get('unusedDependencies'), ['parent-ignored']);
});

test('a valid YAML .npmcheckrc, as in the README, is still loaded', async t => {
    const errorMock = t.mock.method(console, 'error', () => {});
    const state = makeRcProject(t, {'.npmcheckrc': ['depcheck:', '  ignoreMatches: ["unused-fixture"]', ''].join('\n')});

    await checkUnused(state);

    t.assert.strictEqual(errorMock.mock.callCount(), 0);
    t.assert.deepStrictEqual(state.get('unusedDependencies'), ['parent-ignored']);
});

test('without any rc file in the project, the rc file of a parent folder is used', async t => {
    const state = makeRcProject(t, {});

    await checkUnused(state);

    t.assert.deepStrictEqual(state.get('unusedDependencies'), ['unused-fixture']);
});
