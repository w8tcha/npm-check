import path from 'node:path';
import {existsSync} from 'node:fs';
import depcheck from 'depcheck';
import ora from 'ora';
import _ from 'lodash';
import {rcFile, loadConfigFile} from 'rc-config-loader';

function skipUnused(currentState) {
    return currentState.get('skipUnused') // Manual option to ignore this
        || currentState.get('global') // global modules
        || currentState.get('update') // In the process of doing an update
        || currentState.get('updateAll'); // In the process of doing an update
}

// The nearest extensionless `.<name>rc`, searching up from cwd the way rcFile does.
function findExtensionlessRc(rcFileName, cwd) {
    let dir = path.resolve(cwd);
    for (;;) {
        const candidate = path.join(dir, `.${rcFileName}rc`);
        if (existsSync(candidate)) {
            return candidate;
        }

        const parent = path.dirname(dir);
        if (parent === dir) {
            return undefined;
        }

        dir = parent;
    }
}

// Whether rcFile passed over the extensionless file. In its own directory it only
// loses to the files with an extension; package.json there, any file in a parent
// directory or no result at all means it was skipped.
function wasSkipped(extensionlessRc, results) {
    if (!results) {
        return true;
    }

    const rcDir = path.dirname(extensionlessRc);
    const resultDir = path.dirname(results.filePath);
    if (resultDir === rcDir) {
        return path.basename(results.filePath) === 'package.json';
    }

    const relative = path.relative(rcDir, resultDir);
    return relative.startsWith('..') || path.isAbsolute(relative);
}

function loadRcFile(rcFileName, cwd) {
    try {
        // Look next to the project being checked, not wherever npm-check was started.
        const results = rcFile(rcFileName, {cwd});

        // An extensionless rc file may be JSON, YAML or JS, so when none of them parses,
        // rcFile skips it without an error and may even fall back to a parent directory's
        // rc file. Load it directly to surface the real parse error instead.
        const extensionlessRc = findExtensionlessRc(rcFileName, cwd);
        if (extensionlessRc && wasSkipped(extensionlessRc, results)) {
            return loadConfigFile(extensionlessRc).config ?? {};
        }

        return results ? results.config : {};
    } catch (error) {
        console.error(`Error parsing rc file; skipping it; error: ${error.message}`);
        return {}; // Default value
    }
}

function getSpecialParsers(currentState) {
    const specialsInput = currentState.get('specials');
    if (!specialsInput) {
        return;
    }

    return specialsInput
        .split(',')
        .map(special => depcheck.special[special])
        .filter(Boolean);
}

export default async function checkUnused(currentState) {
    const spinner = ora('Checking for unused packages. --skip-unused if you don\'t want this.');
    // Ora's switch is `isEnabled`; there is no `enabled` property.
    if (!currentState.get('spinner')) {
        spinner.isEnabled = false;
    }

    spinner.start();

    if (skipUnused(currentState)) {
        spinner.stop();
        return currentState;
    }

    const depcheckDefaults = {
        ignoreDirs: [
            'sandbox',
            'dist',
            'generated',
            '.generated',
            'build',
            'fixtures',
            'jspm_packages',
        ],
        ignoreMatches: [
            'gulp-*',
            'grunt-*',
            'karma-*',
            'angular-*',
            'babel-*',
            'metalsmith-*',
            'eslint-plugin-*',
            '@types/*',
            'grunt',
            'mocha',
            'ava',
        ],
        specials: getSpecialParsers(currentState),
    };

    const npmCheckRc = loadRcFile('npmcheck', currentState.get('cwd'));

    const depcheckOptions = {
        ...depcheckDefaults,
        ...npmCheckRc.depcheck,
    };

    const depCheckResults = await new Promise(resolve => {
        depcheck(currentState.get('cwd'), depcheckOptions, resolve);
    });

    spinner.stop();
    const unusedDependencies = [...depCheckResults.dependencies, ...depCheckResults.devDependencies];
    currentState.set('unusedDependencies', unusedDependencies);

    const cwdPackageJson = currentState.get('cwdPackageJson');

    // Currently missing will return devDependencies that aren't really missing
    const missingFromPackageJson = _.omit(
        depCheckResults.missing || {},
        Object.keys(cwdPackageJson.dependencies),
        Object.keys(cwdPackageJson.devDependencies),
    );
    currentState.set('missingFromPackageJson', missingFromPackageJson);
    return currentState;
}
