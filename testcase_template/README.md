# testcase_template

## what it is

a test case sheet for Google Sheets, with a small Apps Script that keeps the numbering of the steps tidy. you write the steps of a test case in one cell, one line per step. after you add, delete or move a step the numbers are wrong: `1. 2. 4. 5.` or two `1.` in a row. the script renumbers the cell for you, so you never fix numbers by hand.

- `testcase_template.csv`: the columns and three filled-in example cases (login and a missing user, against the reqres clone)
- `apps_script/Renumber.gs`: the numbering rules, no Google calls in it
- `apps_script/Code.gs`: the "Test cases" menu and the edit trigger
- `apps_script/appsscript.json`: the script manifest (V8, time zone Asia/Jakarta)
- `test/`: 24 tests for the rules and for the menu and trigger logic

## what the numbering does

| you type | you get |
|---|---|
| `open the page` and `click Login` on two lines | `1. open the page` and `2. click Login` |
| `1. a`, `2. b`, `4. c` (a step was deleted) | `1. a`, `2. b`, `3. c` |
| `1. a`, `1. new`, `2. b` (a step was inserted) | `1. a`, `2. new`, `3. b` |
| `1) a` and `2) b` | `1. a` and `2. b` |
| a blank line between steps | the blank line is removed |
| a line that starts with `-`, `*` or a bullet | a sub-line: indented under the step above, not numbered |
| `10 users are shown`, `3.5 seconds pass` | kept as text, they get a step number in front, nothing is cut off |

running it twice gives the same result as running it once.

## install (once per sheet)

1. in Google Sheets: File > Import > Upload `testcase_template.csv`, "Replace spreadsheet" or "Insert new sheet". the first row must keep the header `Steps`.
2. Extensions > Apps Script. delete the empty `Code.gs` that is there.
3. add two files and paste the content: `Renumber.gs` (File > New > Script) and `Code.gs`. optional: Project Settings > "Show appsscript.json manifest file" and paste `appsscript.json`.
4. save, close the Apps Script tab and reload the sheet. a menu **Test cases** appears.
5. check it once: in a Steps cell type `1. a`, new line, `1. b`, and press Enter somewhere else. the cell becomes `1. a` and `2. b`.

the edit trigger (`onEdit`) is a simple trigger: it needs no authorization. the menu items ask you to authorize the script the first time (it only reads and writes the open sheet).

## settings

at the top of `Code.gs`:

| setting | default | meaning |
|---|---|---|
| `headerRow` | `1` | the row that holds the column names |
| `columnsToNumber` | `["Steps"]` | the headers of the columns to renumber; add `"Expected result"` to number that column too |
| `renumberOnEdit` | `true` | `false`: only the menu renumbers |

columns are found by their header text (ignoring case and spaces), so you can move or add columns freely.

## run the tests

```bash
node --test testcase_template/test/renumber.test.js testcase_template/test/code.test.js
```

needs node 18 or newer, nothing to install. `renumber.test.js` tests the rules and checks that the template csv is already tidy. `code.test.js` runs `Code.gs` against a small fake of the Google Sheets calls it uses. the fake follows how those calls are documented; it does not prove Google's real API behaves the same, which is why step 5 of the install is there.
