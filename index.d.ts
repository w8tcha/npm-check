declare namespace NpmCheck {
  interface INpmCheckOptions {
    global?: boolean;
    update?: boolean;
    updateAll?: boolean;
    skipUnused?: boolean;
    devOnly?: boolean;
    ignoreDev?: boolean;
    cwd?: string;
    saveExact?: boolean;
    ignore?: string | string[];
    specials?: string;
    debug?: boolean;
    emoji?: boolean;
    spinner?: boolean;
    installer?: string;
  }

  type INpmCheckGetSetValues = "packages" | "debug" | "global" | "cwd" | "cwdPackageJson" | "emoji"
    | "update" | "updateAll" | "skipUnused" | "ignoreDev" | "devOnly" | "saveExact" | "specials"
    | "spinner" | "installer" | "ignore" | "globalPackages" | "unusedDependencies" | "missingFromPackageJson";

  type INpmVersionBumpType = "patch" | "minor" | "major" | "prerelease" | "premajor" | "preminor" | "prepatch" | "build" | "nonSemver" | null;

  interface INpmCheckCurrentState {
    get(key: "packages"): INpmCheckPackage[];
    get(key: INpmCheckGetSetValues): any;
    set: (key: INpmCheckGetSetValues, val: any) => void;
  }

  interface INpmCheckPackage {
    moduleName: string;                  // name of the module. 
    homepage: string;                    // url to the home page. 
    regError: any;                       // error communicating with the registry 
    pkgError: any;                       // error reading the package.json 
    latest: string;                      // latest according to the registry. 
    installed: string;                   // version installed 
    isInstalled: boolean;                // Is it installed? 
    notInstalled: boolean;               // Is it installed? 
    packageWanted: string;               // Requested version from the package.json. 
    packageJson: string;                 // Version or range requested in the parent package.json. 
    devDependency: boolean;              // Is this a devDependency? 
    usedInScripts: undefined | string;   // Name of the first `scripts` entry in package.json that uses this module. 
    mismatch: boolean;                   // Does the version installed not match the range in package.json? 
    semverValid: string;                 // Is the installed version valid semver? 
    easyUpgrade: boolean;                // Will running just `npm install` upgrade the module? 
    bump: INpmVersionBumpType;           // What kind of bump is required to get the latest 
    unused: boolean;                     // Is this module used in the code? 
  }

  // The default export resolves to the current state.
  type INpmCheck = (options?: INpmCheckOptions) => Promise<INpmCheckCurrentState>;
}

declare module "@w8tcha/npm-check" {
    const npmCheck: NpmCheck.INpmCheck;
    export default npmCheck;
}
