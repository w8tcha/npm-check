import {test, mock} from 'node:test';
import createFakeState from '../helpers/fake-state.js';
import captureConsole from '../helpers/capture-console.js';

// Record what would be installed instead of running an installer.
// The process-wide mock.module has to be registered before update-all.js is imported.
const installs = [];
// eslint-disable-next-line node-test/prefer-context-mock -- must be registered before the dynamic import below
mock.module('../../lib/out/install-packages.js', {
    defaultExport(packages, currentState) {
        installs.push(packages);
        return Promise.resolve(currentState);
    },
});

const {default: updateAll} = await import('../../lib/out/update-all.js');
const {default: emoji} = await import('../../lib/out/emoji.js');

emoji.enabled(false);

function setup(t) {
    installs.length = 0;
    return captureConsole(t);
}

test('installs nothing when everything is up to date', async t => {
    const output = setup(t);

    await updateAll(createFakeState({packages: [{moduleName: 'a', latest: '1.0.0', bump: null}]}));

    t.assert.deepStrictEqual(installs, []);
    t.assert.match(output(), /look amazing/v);
});

test('installs dependencies and devDependencies in separate batches', async t => {
    const output = setup(t);

    await updateAll(createFakeState({
        packages: [
            {moduleName: 'a', latest: '1.1.0', bump: 'minor'},
            {
                moduleName: 'b', latest: '2.0.0', notInstalled: true, devDependency: true,
            },
            {moduleName: 'c', latest: '1.0.0', bump: null},
        ],
    }));

    t.assert.deepStrictEqual(installs, [['a@1.1.0', '--save'], ['b@2.0.0', '--save-dev']]);
    t.assert.match(output(), /Update complete!\n\[npm-check\] a@1\.1\.0, b@2\.0\.0/v);
});

test('skips packages the registry had no version for', async t => {
    const output = setup(t);

    await updateAll(createFakeState({
        packages: [
            {moduleName: 'a', latest: '1.1.0', bump: 'minor'},
            {
                moduleName: 'gone', latest: undefined, notInstalled: true, regError: 'Registry error 404',
            },
        ],
    }));

    t.assert.deepStrictEqual(installs, [['a@1.1.0', '--save'], []]);
    t.assert.match(output(), /Skipping gone: Registry error 404/v);
});

test('says nothing could be updated when every candidate was skipped', async t => {
    const output = setup(t);

    await updateAll(createFakeState({
        debug: true,
        packages: [{moduleName: 'gone', latest: undefined, mismatch: true}],
    }));

    t.assert.deepStrictEqual(installs, []);
    t.assert.match(output(), /Skipping gone: no version found in the registry/v);
    t.assert.match(output(), /Nothing could be updated\./v);
});
