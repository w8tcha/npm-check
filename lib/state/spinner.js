import ora from 'ora';

// A progress spinner that honours the `spinner` option. When it is off (the API
// default, --no-spinner, CI) the spinner is silent: ora would otherwise still print
// each message as a plain "- text" line.
export default function createSpinner(text, currentState) {
    return ora({text, isSilent: !currentState.get('spinner')});
}
