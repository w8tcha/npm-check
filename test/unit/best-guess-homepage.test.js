import {test} from 'node:test';
import assert from 'node:assert/strict';
import bestGuessHomepage from '../../lib/in/best-guess-homepage.js';

function registryData(latestVersionData) {
    return {'dist-tags': {latest: '1.0.0'}, versions: {'1.0.0': latestVersionData}};
}

test('returns false without registry data', () => {
    assert.equal(bestGuessHomepage(undefined), false);
});

test('prefers the homepage field', () => {
    assert.equal(bestGuessHomepage(registryData({homepage: 'https://a.example', bugs: {url: 'https://github.com/o/a/issues'}})), 'https://a.example');
});

test('falls back to the bugs url, then the repository url', () => {
    assert.equal(bestGuessHomepage(registryData({bugs: {url: ' https://github.com/o/a/issues '}})), 'https://github.com/o/a');
    assert.equal(bestGuessHomepage(registryData({repository: {url: 'git+https://github.com/o/a.git'}})), 'https://github.com/o/a');
});

test('returns a falsy value when there is nothing to go on', () => {
    assert.ok(!bestGuessHomepage(registryData({})));
});
