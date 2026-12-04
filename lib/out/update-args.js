// Yarn and pnpm save the version spec exactly as given, so a caret has to be
// added for them unless --save-exact. npm adds the caret itself.
const CARET_INSTALLERS = new Set(['yarn', 'pnpm']);

export function buildPackageToUpdate(moduleName, version, installer, saveExact) {
    const caret = !saveExact && CARET_INSTALLERS.has(installer) ? '^' : '';
    return `${moduleName}@${caret}${version}`;
}

// Returns the package specs (plus save flags) for the dependencies and
// devDependencies install batches, and a human-readable summary.
export function buildUpdateBatches(packagesToUpdate, currentState) {
    const installer = currentState.get('installer');
    const saveExact = currentState.get('saveExact');
    const toSpec = pkg => buildPackageToUpdate(pkg.moduleName, pkg.latest, installer, saveExact);

    const saveDependencies = packagesToUpdate.filter(pkg => !pkg.devDependency).map(pkg => toSpec(pkg));
    const saveDevDependencies = packagesToUpdate.filter(pkg => pkg.devDependency).map(pkg => toSpec(pkg));
    const updatedPackages = packagesToUpdate.map(pkg => toSpec(pkg)).join(', ');

    if (!currentState.get('global')) {
        // Yarn and pnpm save to dependencies by default and reject `--save`.
        if (!CARET_INSTALLERS.has(installer) && saveDependencies.length > 0) {
            saveDependencies.push('--save');
        }

        if (saveDevDependencies.length > 0) {
            saveDevDependencies.push(installer === 'yarn' ? '--dev' : '--save-dev');
        }
    }

    return {saveDependencies, saveDevDependencies, updatedPackages};
}
