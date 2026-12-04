import {readFileSync} from 'node:fs';

export default function readPackageJson(filename) {
    let pkg;
    let error;
    try {
        // Strip a UTF-8 BOM (written by some Windows editors); npm accepts it, JSON.parse doesn't.
        const text = readFileSync(filename, 'utf8');
        pkg = JSON.parse(text.codePointAt(0) === 0xFE_FF ? text.slice(1) : text);
    } catch (error_) {
        error = new Error(error_.code === 'ENOENT' ? `A package.json was not found at ${filename}` : `A package.json was found at ${filename}, but it is not valid.`);
    }

    return {
        devDependencies: {}, dependencies: {}, error, ...pkg,
    };
}
