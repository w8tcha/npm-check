import ora from 'ora';
import getUnusedPackages from './get-unused-packages.js';
import createPackageSummary from './create-package-summary.js';

export default async function npmCheck(currentState) {
    await getUnusedPackages(currentState);

    const spinner = ora('Checking npm registries for updated packages.');
    // Ora's switch is `isEnabled`; there is no `enabled` property.
    if (!currentState.get('spinner')) {
        spinner.isEnabled = false;
    }

    spinner.start();

    const cwdPackageJson = currentState.get('cwdPackageJson');

    function dependencies(pkg) {
        if (currentState.get('global')) {
            return currentState.get('globalPackages');
        }

        if (currentState.get('ignoreDev')) {
            return pkg.dependencies;
        }

        return currentState.get('devOnly') ? pkg.devDependencies : {...pkg.dependencies, ...pkg.devDependencies};
    }

    const allDependencies = dependencies(cwdPackageJson);
    const allDependenciesIncludingMissing = Object.keys({...allDependencies, ...currentState.get('missingFromPackageJson')});

    const arrayOfPackageInfo = await Promise.all(allDependenciesIncludingMissing
        .map(moduleName => createPackageSummary(moduleName, currentState))
        .filter(Boolean));

    currentState.set('packages', arrayOfPackageInfo);

    spinner.stop();
    return currentState;
}
