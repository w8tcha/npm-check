import process from 'node:process';
import stripAnsi from 'strip-ansi';

// Silences console.log for the rest of the test and returns a function that gives
// everything logged so far as one plain-text string. It also restores
// process.exitCode, which several outputs set, so it does not fail the test run.
export default function captureConsole(t) {
    const {exitCode} = process;
    const logMock = t.mock.method(console, 'log', () => {});
    t.after(() => {
        process.exitCode = exitCode;
    });

    return () => stripAnsi(logMock.mock.calls.map(call => call.arguments.join(' ')).join('\n'));
}
