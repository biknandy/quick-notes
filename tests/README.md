# Tests

The tests run on Node's built-in test runner and type stripping, so they need no extra packages:

```bash
node --import ./tests/setup.mjs --test "tests/**/*.test.ts"
```

Run it from the root of the repository, with Node 22.18 or later.

`setup.mjs` lets a test import the extension's TypeScript sources directly and swaps `@raycast/api` and `@raycast/utils` for the stand-ins in `mocks/`, because the real ones only work inside Raycast. Everything under `src/lib` and `src/storage` is written to run without Raycast. What the commands do when an action is taken lives in `src/services` and is tested against the stand-in, which records the toasts and alerts a command asks for. The React components only tie those together and are not rendered here.

## Recorded behavior

`fixtures/legacy-golden.json` holds what the version published in the Raycast Store produced for the inputs in `fixtures/legacy-input.ts`: the file name for each title, the exact bytes of each Markdown file, what the parser reads back, and the result of a folder sync. Tests compare the current code against it, so a change to any of these shows up as a failing test. Change that file only on purpose, and say why in the commit.

## Not part of the Store copy

This folder and `.prettierignore` live in this repository only. The Raycast Store asks for an extension's folder to hold what the extension needs to build and run, so both are left out of the copy in `raycast/extensions`, and `package.json` has no `test` script. `npm run publish` copies every file here, so take them out of the pull request it opens.
