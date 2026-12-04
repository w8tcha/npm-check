import {test, mock} from 'node:test';
import assert from 'node:assert/strict';
import chalk from 'chalk';
import createFakeState from '../helpers/fake-state.js';
import captureConsole from '../helpers/capture-console.js';

// Fake execa so install() can be tested without running a real installer.
// The process-wide mock.module has to be registered before install-packages.js is imported.
const execaCalls = [];
let execaResult;
// eslint-disable-next-line node-test/prefer-context-mock -- must be registered before the dynamic import below
mock.module('execa', {
    namedExports: {
        async execa(...args) {
            execaCalls.push(args);
            return execaResult();
        },
    },
});

const {default: install, buildInstallArgs} = await import('../../lib/out/install-packages.js');

// BuildInstallArgs is the pure command-building step used before install-packages.js
// shells out via execa. Asserting on its output lets us test "what command would we
// have run" without actually running npm/yarn install against a real project.
function withoutColorFlag(args) {
    return args.filter(arg => arg !== '--color=always');
}

test('npm local install', () => {
    const state = createFakeState({installer: 'npm'});

    const args = withoutColorFlag(buildInstallArgs(['left-pad@2.0.0'], state));

    assert.deepEqual(args, ['install', 'left-pad@2.0.0']);
});

test('npm global install uses --global', () => {
    const state = createFakeState({installer: 'npm', global: true});

    const args = withoutColorFlag(buildInstallArgs(['left-pad@2.0.0'], state));

    assert.deepEqual(args, ['install', '--global', 'left-pad@2.0.0']);
});

test('yarn local install', () => {
    const state = createFakeState({installer: 'yarn'});

    const args = withoutColorFlag(buildInstallArgs(['left-pad@2.0.0'], state));

    assert.deepEqual(args, ['add', 'left-pad@2.0.0']);
});

test('yarn global install uses "yarn global add", not "yarn add global"', () => {
    const state = createFakeState({installer: 'yarn', global: true});

    const args = withoutColorFlag(buildInstallArgs(['left-pad@2.0.0'], state));

    assert.deepEqual(args, ['global', 'add', 'left-pad@2.0.0']);
});

test('saveExact adds --save-exact for npm and --exact for yarn', () => {
    const npmState = createFakeState({installer: 'npm', saveExact: true});
    const yarnState = createFakeState({installer: 'yarn', saveExact: true});

    assert.deepEqual(withoutColorFlag(buildInstallArgs(['a@1.0.0'], npmState)), ['install', '--save-exact', 'a@1.0.0']);
    assert.deepEqual(withoutColorFlag(buildInstallArgs(['a@1.0.0'], yarnState)), ['add', '--exact', 'a@1.0.0']);
});

test('installs multiple packages in one command', () => {
    const state = createFakeState({installer: 'npm'});

    const args = withoutColorFlag(buildInstallArgs(['a@1.0.0', 'b@2.0.0'], state));

    assert.deepEqual(args, ['install', 'a@1.0.0', 'b@2.0.0']);
});

test('pnpm uses "add", not "install"', () => {
    const state = createFakeState({installer: 'pnpm'});

    assert.deepEqual(withoutColorFlag(buildInstallArgs(['a@^1.0.0'], state)), ['add', 'a@^1.0.0']);
});

test('adds --color=always only for known installers when the terminal supports color', () => {
    const custom = buildInstallArgs(['a@1.0.0'], createFakeState({installer: 'my-installer'}));
    const npm = buildInstallArgs(['a@1.0.0'], createFakeState({installer: 'npm'}));

    assert.equal(custom.includes('--color=always'), false);
    assert.equal(npm.includes('--color=always'), chalk.level > 0);
});

test('install() does nothing for an empty package list', async () => {
    execaCalls.length = 0;
    const state = createFakeState();

    assert.equal(await install([], state), state);
    assert.deepEqual(execaCalls, []);
});

test('install() runs the installer in the project directory and prints its output', async t => {
    execaCalls.length = 0;
    execaResult = () => ({stdout: 'added 1 package', stderr: ''});
    const output = captureConsole(t);
    const state = createFakeState({installer: 'npm', cwd: '/project'});

    t.assert.strictEqual(await install(['a@1.0.0', '--save'], state), state);
    const [[command, args, options]] = execaCalls;
    t.assert.strictEqual(command, 'npm');
    t.assert.deepStrictEqual(withoutColorFlag(args), ['install', 'a@1.0.0', '--save']);
    t.assert.deepStrictEqual(options, {cwd: '/project'});
    t.assert.match(output(), /added 1 package/v);
});

test('install() passes installer failures on', async t => {
    execaResult = () => {
        throw new Error('npm ERR! ETARGET');
    };

    captureConsole(t);

    await t.assert.rejects(install(['a@9.9.9'], createFakeState({spinner: true})), /ETARGET/v);
});

test('adds --color=always when color output is on', t => {
    const {level} = chalk;
    t.after(() => {
        chalk.level = level;
    });
    chalk.level = 1;

    t.assert.deepStrictEqual(buildInstallArgs(['a@1.0.0'], createFakeState({installer: 'npm'})), ['install', 'a@1.0.0', '--color=always']);
});
