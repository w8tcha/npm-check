import process from 'node:process';
import {test} from 'node:test';
import staticOutput from '../../lib/out/static-output.js';
import emoji from '../../lib/out/emoji.js';
import createFakeState from '../helpers/fake-state.js';
import captureConsole from '../helpers/capture-console.js';

emoji.enabled(false);

function run(t, packages, overrides = {}) {
    const output = captureConsole(t);
    staticOutput(createFakeState({packages, ...overrides}));
    return {text: output(), exitCode: process.exitCode};
}

test('reports nothing to do and exits 0 when every package is fine', t => {
    const {text, exitCode} = run(t, [{
        moduleName: 'a', installed: '1.0.0', latest: '1.0.0', bump: null,
    }]);

    t.assert.match(text, /look amazing/v);
    t.assert.strictEqual(exitCode, 0);
});

test('reports a missing package and exits 1', t => {
    const {text, exitCode} = run(t, [{moduleName: 'a', notInstalled: true, bump: null}]);

    t.assert.match(text, /MISSING! {2}Not installed\./v);
    t.assert.match(text, /npm-check -u for interactive update/v);
    t.assert.strictEqual(exitCode, 1);
});

test('an easy upgrade prints the npm install command', t => {
    const {text} = run(t, [{
        moduleName: 'a', installed: '1.0.0', latest: '1.0.1', bump: 'patch', easyUpgrade: true, homepage: 'https://a.example',
    }]);

    t.assert.match(text, /UPDATE! +Your local install is out of date\. https:\/\/a\.example/v);
    t.assert.match(text, /npm install a@1\.0\.1 --save to go from 1\.0\.0 to 1\.0\.1/v);
});

test('a hard upgrade names the bump type', t => {
    const {text} = run(t, [{
        moduleName: 'a', installed: '1.0.0', latest: '2.0.0', bump: 'major', devDependency: true,
    }]);

    t.assert.match(text, /MAJOR UP {2}Major update available\./v);
    t.assert.match(text, /npm install a@2\.0\.0 --save-dev/v);
});

test('a non-semver upgrade gets its own label', t => {
    const {text} = run(t, [{
        moduleName: 'a', installed: '0.1.0', latest: '0.2.0', bump: 'nonSemver',
    }]);

    t.assert.match(text, /NEW VER! {2}NonSemver update available\./v);
});

test('yarn commands use add and --dev', t => {
    const {text} = run(t, [
        {
            moduleName: 'a', installed: '1.0.0', latest: '2.0.0', bump: 'major', devDependency: true,
        },
        {
            moduleName: 'b', installed: '1.0.0', latest: '2.0.0', bump: 'major',
        },
        {moduleName: 'c', unused: true, devDependency: true},
    ], {installer: 'yarn'});

    t.assert.match(text, /yarn add a@2\.0\.0 --dev/v);
    t.assert.match(text, /yarn add b@2\.0\.0 {2}to go/v);
    t.assert.match(text, /yarn remove c --dev/v);
});

test('global mode uses --global and suggests -gu', t => {
    const {text} = run(t, [{
        moduleName: 'a', installed: '1.0.0', latest: '2.0.0', bump: 'major',
    }], {global: true});

    t.assert.match(text, /npm install --global a@2\.0\.0/v);
    t.assert.match(text, /npm-check -gu for interactive update/v);
});

test('yarn global mode uses "yarn global add"', t => {
    const {text} = run(t, [{
        moduleName: 'a', installed: '1.0.0', latest: '2.0.0', bump: 'major',
    }], {global: true, installer: 'yarn'});

    t.assert.match(text, /yarn global add a@2\.0\.0/v);
});

test('an unused package explains how to keep or remove it', t => {
    const {text} = run(t, [{moduleName: 'a', unused: true}]);

    t.assert.match(text, /NOTUSED\? {2}Still using a\?/v);
    t.assert.match(text, /npm uninstall a --save$/mv);
});

test('reports mismatches, registry errors, package errors and packages missing from package.json', t => {
    const {text} = run(t, [
        {
            moduleName: 'a', mismatch: true, bump: null, installed: '2.0.0', packageJson: '^1.0.0',
        },
        {moduleName: 'b', regError: 'Registry error 404'},
        {moduleName: 'c', pkgError: new Error('bad json')},
        {moduleName: 'd', notInPackageJson: 'Found in: /index.js'},
    ]);

    t.assert.match(text, /MISMATCH {2}Installed version does not match package\.json\. 2\.0\.0 ≠ \^1\.0\.0/v);
    t.assert.match(text, /NPM ERR! {2}Registry error 404/v);
    t.assert.match(text, /PKG ERR! {2}bad json/v);
    t.assert.match(text, /PKG ERR! {2}Not in the package\.json\. Found in: \/index\.js/v);
});
