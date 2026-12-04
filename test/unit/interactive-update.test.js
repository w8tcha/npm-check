import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UI_GROUPS, choice} from '../../lib/out/interactive-update.js';

function groupsFor(pkg) {
    return UI_GROUPS.filter(group => group.matches(pkg)).length;
}

test('a missing package with no bump lands in exactly one group', () => {
    assert.equal(groupsFor({moduleName: 'a', notInstalled: true, bump: null}), 1);
    assert.equal(groupsFor({moduleName: 'a', notInstalled: true, bump: undefined}), 1);
});

test('a mismatched package with no bump lands in exactly one group', () => {
    assert.equal(groupsFor({moduleName: 'a', mismatch: true, bump: undefined}), 1);
});

test('each bump type lands in exactly one group', () => {
    const bumps = ['patch', 'minor', 'major', 'nonSemver', 'prerelease', 'premajor', 'preminor', 'prepatch', 'build'];
    const counts = bumps.map(bump => groupsFor({moduleName: 'a', bump}));
    assert.deepEqual(counts, bumps.map(() => 1));
});

test('a package without a registry version cannot be selected', () => {
    const missing = {moduleName: 'a', notInstalled: true, latest: undefined};
    assert.equal(choice(missing).disabled, 'no version found in the registry');
    assert.equal(choice({moduleName: 'a', notInstalled: true, latest: '1.0.0'}).disabled, false);
});
