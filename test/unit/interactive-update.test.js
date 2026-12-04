import {test, mock} from 'node:test';
import assert from 'node:assert/strict';
import createFakeState from '../helpers/fake-state.js';
import captureConsole from '../helpers/capture-console.js';

// Answer the checkbox prompt and record installs instead of asking a person and
// running an installer. The process-wide mocks have to be registered before
// interactive-update.js is imported.
// Stand-in for inquirer.Separator: interactive-update only constructs separators.
class Separator {
    type = 'separator';

    constructor(line) {
        this.separator = line;
    }
}

let answer;
let lastQuestions;
const installs = [];
// eslint-disable-next-line node-test/prefer-context-mock -- must be registered before the dynamic import below
mock.module('inquirer', {
    defaultExport: {
        Separator,
        async prompt(questions) {
            lastQuestions = questions;
            return answer(questions);
        },
    },
});
// eslint-disable-next-line node-test/prefer-context-mock -- must be registered before the dynamic import below
mock.module('../../lib/out/install-packages.js', {
    defaultExport(packages, currentState) {
        installs.push(packages);
        return Promise.resolve(currentState);
    },
});

const {default: interactive, UI_GROUPS, choice} = await import('../../lib/out/interactive-update.js');
const {default: emoji} = await import('../../lib/out/emoji.js');

emoji.enabled(false);

function groupsFor(pkg) {
    return UI_GROUPS.filter(group => group.matches(pkg)).length;
}

function selectableValues(questions) {
    return questions[0].choices.filter(item => item.value).map(item => item.value);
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

test('a package with nothing to do is not offered', () => {
    assert.equal(choice({moduleName: 'a', latest: '1.0.0', bump: null}), false);
});

test('does not prompt when there is nothing to update', async t => {
    const output = captureConsole(t);
    lastQuestions = undefined;

    await interactive(createFakeState({packages: [{moduleName: 'a', latest: '1.0.0', bump: null}]}));

    t.assert.strictEqual(lastQuestions, undefined);
    t.assert.match(output(), /look amazing/v);
});

test('offers every package that needs work, grouped, and installs the selection', async t => {
    const output = captureConsole(t);
    installs.length = 0;
    const packages = [
        {
            moduleName: 'missing', latest: '1.0.0', notInstalled: true, bump: null, homepage: 'https://missing.example',
        },
        {
            moduleName: 'mismatched', latest: '2.0.0', installed: '2.0.0', packageJson: '^1.0.0', mismatch: true, bump: null,
        },
        {
            moduleName: 'patchy', latest: '1.0.1', installed: '1.0.0', bump: 'patch', devDependency: true,
        },
        {
            moduleName: 'gone', latest: undefined, notInstalled: true, bump: null, regError: 'Registry error 404',
        },
        {
            moduleName: 'fine', latest: '1.0.0', installed: '1.0.0', bump: null,
        },
    ];
    answer = questions => ({packages: selectableValues(questions).filter(pkg => pkg.moduleName !== 'gone')});

    await interactive(createFakeState({debug: true, packages}));

    t.assert.deepStrictEqual(selectableValues(lastQuestions).map(pkg => pkg.moduleName), ['mismatched', 'missing', 'gone', 'patchy']);
    t.assert.deepStrictEqual(installs, [['mismatched@2.0.0', 'missing@1.0.0', '--save'], ['patchy@1.0.1', '--save-dev']]);
    t.assert.match(output(), /Update complete!/v);
});

test('installs nothing when nothing is selected', async t => {
    const output = captureConsole(t);
    installs.length = 0;
    answer = () => ({packages: []});

    const result = await interactive(createFakeState({
        packages: [{
            moduleName: 'a', latest: '1.0.1', installed: '1.0.0', bump: 'patch',
        }],
    }));

    t.assert.strictEqual(result, false);
    t.assert.deepStrictEqual(installs, []);
    t.assert.match(output(), /No packages selected for update\./v);
});
