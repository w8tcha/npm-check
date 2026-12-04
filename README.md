# npm-check

[![Build Status](https://github.com/w8tcha/npm-check/actions/workflows/tests.yml/badge.svg)](https://github.com/w8tcha/npm-check/actions)
[![npm version](https://badge.fury.io/js/@w8tcha%2Fnpm-check.svg)](https://badge.fury.io/js/@w8tcha%2Fnpm-check)
[![npm](https://img.shields.io/npm/dm/%40w8tcha%2Fnpm-check.svg?maxAge=2592000)](https://www.npmjs.com/package/@w8tcha/npm-check)

> Check for outdated, incorrect, and unused dependencies.

A maintained fork of [`dylang/npm-check`](https://github.com/dylang/npm-check), published as `@w8tcha/npm-check`.

<img width="796" alt="npm-check -u" src="https://cloud.githubusercontent.com/assets/51505/9569917/96947fea-4f48-11e5-9783-2d78077256f2.png">

## Features

* Tells you what's out of date, with a link to each package's homepage so you can decide whether to update.
* Tells you when a dependency isn't used in your code, or is used but missing from `package.json` (via [depcheck](https://github.com/depcheck/depcheck)).
* Flags packages that are missing from `node_modules` or don't match the range in `package.json`.
* **Interactive update** (`-u`) or update everything at once (`-y`).
* Updates with npm, pnpm or yarn, picked from your lockfile.
* Works on globally installed packages too (`-g`).
* Supports scoped packages and private registries configured in your project's `.npmrc`.
* Skips packages marked `"private": true` and dependencies installed from git or file URLs.
* Exits non-zero when something needs attention, so it fits into CI.
* Ships TypeScript types for the API.

## Requirements

* Node.js >= 24.18.0

## Install

```bash
npm install -g @w8tcha/npm-check
```

Or run it without installing:

```bash
npx @w8tcha/npm-check
```

## Usage

```bash
npm-check
```

<img width="882" alt="npm-check" src="https://cloud.githubusercontent.com/assets/51505/9569919/99c2412a-4f48-11e5-8c65-e9b6530ee991.png">

Each package that needs attention is listed with what's wrong and the command to fix it. When everything is up to date and in use, you get a short "looks amazing" message instead.

### Exit codes

| Code | When |
|---|---|
| `0` | Nothing to report, or an update (`-u` / `-y`) finished. |
| `1` | Something needs attention (outdated, missing, mismatched or unused packages), or npm-check failed, for example because `package.json` is missing or invalid. |

### Options

```text
Usage
  $ npm-check <path> <options>

Path
  Where to check. Defaults to current directory. Use -g for checking global modules.

Options
  -u, --update          Interactive update.
  -y, --update-all      Uninteractive update. Apply all updates without prompting.
  -g, --global          Look at global modules.
  -s, --skip-unused     Skip check for unused packages.
  -p, --production      Skip devDependencies.
  -d, --dev-only        Look at devDependencies only (skip dependencies).
  -i, --ignore          Ignore dependencies based on succeeding glob.
  -E, --save-exact      Save exact version (x.y.z) instead of caret (^x.y.z) in package.json.
  --specials            List of depcheck specials to include in check for unused dependencies.
  --no-color            Force or disable color output.
  --no-emoji            Remove emoji support. No emoji in default in CI environments.
  --no-spinner          Disable the progress spinner. No spinner in default in CI environments.
  --debug               Debug output. Throw in a gist when creating issues on github.

Examples
  $ npm-check           # See what can be updated, what isn't being used.
  $ npm-check ../foo    # Check another path.
  $ npm-check -gu       # Update globally installed modules by picking which ones to upgrade.
```

#### `-u, --update`

Shows an interactive list of the packages that need work, grouped as:

* package.json doesn't match the installed version
* missing (not installed)
* patch, minor and major updates
* non-semver updates (versions below 1.0.0)
* prerelease and build updates

Pick packages with Space and press Enter to install them. The versions in `package.json` are updated as well.

Packages the registry returned no version for (for example a private package without credentials) are shown but can't be selected.

![npm-check -u](https://cloud.githubusercontent.com/assets/51505/9569912/8c600cd8-4f48-11e5-8757-9387a7a21316.gif)

#### `-y, --update-all`

Like `--update`, but installs every available update without asking. Useful for automating dependency updates.

Packages the registry returned no version for are skipped with a message, so the other updates still go through.

#### `-g, --global`

Checks your globally installed packages instead of a project. Updates (`-gu`, `-gy`) always use npm.

The global folder comes from [`global-modules`](https://www.npmjs.com/package/global-modules). Set `NODE_PATH` to check another folder. If it lists several folders, the first one is used.

_Tip: `npm-check -gu` is a safe way to update global packages interactively, including npm itself._

#### `-s, --skip-unused`

Skips the check for unused dependencies. The check is skipped automatically with `-g`, `-u` and `-y`.

#### `-p, --production`

Only checks `dependencies` and ignores `devDependencies`. Can't be combined with `--dev-only`.

#### `-d, --dev-only`

Only checks `devDependencies` and ignores `dependencies`. Can't be combined with `--production`.

#### `-i, --ignore`

Ignores dependencies whose name matches the glob:

```bash
npm-check -i "babel-*"
```

Ignored packages are left out of both the outdated and the unused check. To keep checking a package for updates while ignoring it in the unused check, use the [config file](#config-file) instead.

#### `-E, --save-exact`

Saves exact versions (`1.2.3`) instead of caret ranges (`^1.2.3`) in `package.json` when updating. Applies to both `dependencies` and `devDependencies`.

#### `--specials`

Comma-separated list of [depcheck specials](https://github.com/depcheck/depcheck#special) to use when looking for unused dependencies, such as config files and `scripts`:

```bash
npm-check --specials=bin,webpack
```

#### `--color, --no-color`

Turns colored output on or off. By default, color is used when the terminal supports it.

#### `--emoji, --no-emoji`

Turns emoji on or off. Off by default in CI.

#### `--spinner, --no-spinner`

Turns the progress spinner on or off. Off by default in CI.

#### `--debug`

Prints the options, the full state and, on failure, where the error came from. Include this output when you open an issue.

### Choosing the installer

npm-check installs updates with the package manager your project uses, detected from its lockfile:

| Lockfile | Installer | Command for a dependency / devDependency |
|---|---|---|
| `package-lock.json` or none | npm | `npm install foo@1.2.3 --save` / `--save-dev` |
| `pnpm-lock.yaml` | pnpm | `pnpm add foo@^1.2.3` / `--save-dev` |
| `yarn.lock` | yarn | `yarn add foo@^1.2.3` / `--dev` |

With `-E`, the version is saved exactly: npm gets `--save-exact`, pnpm `--save-exact` and yarn `--exact`.

To choose the installer yourself, set `NPM_CHECK_INSTALLER`:

```bash
NPM_CHECK_INSTALLER=pnpm npm-check -u
```

This also works for a dry run, which only prints the commands:

```bash
NPM_CHECK_INSTALLER=echo npm-check -u
```

## Config file

To pass options to [depcheck](https://github.com/depcheck/depcheck#api), put them under a `depcheck` key in an npm-check config file. For example, to keep checking some packages for updates while leaving them out of the unused check:

```yaml
# .npmcheckrc
depcheck:
  ignoreMatches: ["replace-in-file", "snyk", "sonarqube-scanner"]
```

The file can be:

* `.npmcheckrc` (JSON, YAML or JavaScript)
* `.npmcheckrc.json`, `.npmcheckrc.yaml`, `.npmcheckrc.yml`, `.npmcheckrc.js` or `.npmcheckrc.ts`

npm-check looks in the project being checked first, then in each parent folder. If the file can't be parsed, npm-check prints the error and uses the defaults.

## API

```js
import npmCheck from '@w8tcha/npm-check';

const currentState = await npmCheck({cwd: './my-project'});
const packages = currentState.get('packages');

for (const pkg of packages.filter(pkg => pkg.bump)) {
    console.log(`${pkg.moduleName}: ${pkg.installed} -> ${pkg.latest} (${pkg.bump})`);
}
```

`npmCheck(options)` returns a promise for the current state. It only reports and never installs anything. If `package.json` is missing or invalid, or the options conflict, the promise rejects.

With the default options it writes nothing to the terminal. The only exceptions are warnings on stderr, for a config file that can't be parsed or a `NODE_PATH` with several folders. Set `spinner: true` to show progress, or `debug: true` for debug output.

Registry settings and credentials (`.npmrc`) are read relative to `process.cwd()`, not `cwd`. The command line switches to the checked folder for you; when using the API for a project with a private registry, run it from that project's folder.

TypeScript types are included (`index.d.ts`).

### Options

| Option | Default | Description |
|---|---|---|
| `cwd` | `process.cwd()` | Folder to check. |
| `global` | `false` | Check global packages instead. `cwd` is set to the global folder. |
| `skipUnused` | `false` | Skip the unused-dependency check. |
| `ignoreDev` | `false` | Ignore `devDependencies`. Called `--production` on the command line. |
| `devOnly` | `false` | Only check `devDependencies`. |
| `ignore` | `[]` | Glob, or array of globs, of package names to ignore. |
| `specials` | `''` | Comma-separated [depcheck specials](https://github.com/depcheck/depcheck#special). |
| `saveExact` | `false` | Saved in the state for update tools built on top. |
| `installer` | `'npm'` | Saved in the state for update tools built on top. |
| `update`, `updateAll` | `false` | Saved in the state; both also skip the unused check. |
| `emoji` | `true` | Use emoji in messages. |
| `spinner` | `false` | Show progress spinners. |
| `debug` | `false` | Log every state change. |

Unknown options make the promise reject.

### The current state

`currentState.get(key)` reads any of the options above, plus:

| Key | Description |
|---|---|
| `packages` | Array of package summaries, described below. |
| `cwdPackageJson` | The parsed `package.json` of the checked project. |
| `globalPackages` | In global mode, the installed global packages as `{name: version}`. |
| `unusedDependencies` | Names depcheck found no usage of, or `false` if the check was skipped. |
| `missingFromPackageJson` | Packages used in code but missing from `package.json`, mapped to the files using them. |

Each entry in `packages` looks like this:

```js
{
  moduleName: 'lodash',              // Package name.
  homepage: 'https://lodash.com/',   // Homepage, guessed from the registry data.
  regError: undefined,               // Error message if the registry lookup failed.
  pkgError: undefined,               // Error reading the installed package.json.
  latest: '4.17.21',                 // Latest version in the registry.
  installed: '4.17.20',              // Installed version (or the wanted one if not installed).
  isInstalled: true,                 // Found in node_modules?
  notInstalled: false,               // The opposite of isInstalled.
  packageWanted: '4.17.21',          // Highest registry version matching the package.json range.
  packageJson: '^4.17.20',           // Range from package.json.
  notInPackageJson: undefined,       // "Found in: <files>" if used in code but not in package.json.
  devDependency: false,              // Listed in devDependencies?
  usedInScripts: undefined,          // Name of the first package.json script that mentions it.
  mismatch: false,                   // Installed version outside the package.json range?
  semverValid: '4.17.20',            // The installed version if it's valid semver, otherwise null.
  easyUpgrade: true,                 // Would a plain `npm install` get the latest?
  bump: 'patch',                     // patch, minor, major, premajor, preminor, prepatch,
                                     // prerelease, build, nonSemver, or null if up to date.
  unused: false                      // Did depcheck find no usage?
}
```

`--debug` on the command line prints the same data.

## Development

```bash
npm test               # lint, unit tests, then run the CLI on this repo
npm run test:unit      # unit tests only
npm run test:coverage  # unit tests with a coverage report
```

## Credits

Created by [Dylan Greene](https://github.com/dylang) as [`npm-check`](https://github.com/dylang/npm-check) and maintained in this fork by [contributors](https://github.com/w8tcha/npm-check/graphs/contributors).

## License

Copyright (c) Dylan Greene, contributors.

Released under the [MIT license](license).

Screenshots are [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/) (Attribution-ShareAlike).
