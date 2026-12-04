import chalk from 'chalk';
import semver from 'semver';
import installPackages from './install-packages.js';
import {buildUpdateBatches} from './update-args.js';
import emoji from './emoji.js';

export default function updateAll(currentState) {
    const packages = currentState.get('packages');

    if (currentState.get('debug')) {
        console.log('packages', packages);
    }

    const candidates = packages.filter(packageEntry => packageEntry.mismatch || packageEntry.notInstalled || packageEntry.bump);

    // Without a version from the registry we would install `name@undefined`,
    // which fails the whole batch, so skip those and say why.
    const packagesToUpdate = [];
    for (const packageEntry of candidates) {
        if (semver.valid(packageEntry.latest)) {
            packagesToUpdate.push(packageEntry);
        } else {
            console.log(chalk.yellow(`[npm-check] Skipping ${packageEntry.moduleName}: ${packageEntry.regError || 'no version found in the registry'}`));
        }
    }

    if (candidates.length > 0 && packagesToUpdate.length === 0) {
        console.log(chalk.yellow('[npm-check] Nothing could be updated.'));
        return;
    }

    if (packagesToUpdate.length === 0) {
        console.log(`${emoji(':heart:  ')}Your modules look ${chalk.bold('amazing')}. Keep up the great work.${emoji(' :heart:')}`);
        return;
    }

    const {saveDependencies, saveDevDependencies, updatedPackages} = buildUpdateBatches(packagesToUpdate, currentState);

    return installPackages(saveDependencies, currentState)
        .then(state => installPackages(saveDevDependencies, state))
        .then(state => {
            console.log('');
            console.log(chalk.green('[npm-check] Update complete!'));
            console.log(chalk.green('[npm-check] ' + updatedPackages));
            console.log(chalk.green('[npm-check] You should re-run your tests to make sure everything works with the updates.'));
            return state;
        });
}
