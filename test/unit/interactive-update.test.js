import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UI_GROUPS} from '../../lib/out/interactive-update.js';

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
    const counts = ['patch', 'minor', 'major', 'nonSemver'].map(bump => groupsFor({moduleName: 'a', bump}));
    assert.deepEqual(counts, [1, 1, 1, 1]);
});
