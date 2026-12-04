import path from 'node:path';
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
