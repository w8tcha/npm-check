import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildUpdateBatches} from '../../lib/out/update-args.js';
import createFakeState from '../helpers/fake-state.js';

const packages = [
    {moduleName: 'a', latest: '1.2.3', devDependency: false},
    {moduleName: 'b', latest: '4.5.6', devDependency: true},
];

test('npm: --save / --save-dev, no caret (npm adds it)', () => {
    const batches = buildUpdateBatches(packages, createFakeState({installer: 'npm'}));

    assert.deepEqual(batches.saveDependencies, ['a@1.2.3', '--save']);
    assert.deepEqual(batches.saveDevDependencies, ['b@4.5.6', '--save-dev']);
});

test('yarn: caret, no --save, --dev for devDependencies', () => {
    const batches = buildUpdateBatches(packages, createFakeState({installer: 'yarn'}));

    assert.deepEqual(batches.saveDependencies, ['a@^1.2.3']);
    assert.deepEqual(batches.saveDevDependencies, ['b@^4.5.6', '--dev']);
});

test('pnpm: caret, no --save (pnpm rejects it), --save-dev for devDependencies', () => {
    const batches = buildUpdateBatches(packages, createFakeState({installer: 'pnpm'}));

    assert.deepEqual(batches.saveDependencies, ['a@^1.2.3']);
    assert.deepEqual(batches.saveDevDependencies, ['b@^4.5.6', '--save-dev']);
});

test('pnpm with saveExact: no caret', () => {
    const batches = buildUpdateBatches(packages, createFakeState({installer: 'pnpm', saveExact: true}));

    assert.deepEqual(batches.saveDependencies, ['a@1.2.3']);
});

test('global: no save flags', () => {
    const batches = buildUpdateBatches(packages, createFakeState({installer: 'npm', global: true}));

    assert.deepEqual(batches.saveDependencies, ['a@1.2.3']);
    assert.deepEqual(batches.saveDevDependencies, ['b@4.5.6']);
    assert.equal(batches.updatedPackages, 'a@1.2.3, b@4.5.6');
});
