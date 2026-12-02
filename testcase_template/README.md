# testcase_template

## what it is

a test case sheet as an Excel file (`testcase_template.xlsx`) where the step numbers number themselves. one row is one step. you never type a step number: add, delete or move a step and the numbers stay right, with no gap and no repeat.

there is no macro in it. a plain `.xlsx` cannot carry one, and a macro file (`.xlsm`) is blocked by many mail filters and asks for a security click. the numbers come from a formula instead, which works the moment the file is opened.

- `testcase_template.xlsx`: the sheet, with three example cases (login and a missing user, against the reqres clone) and a "How to use" tab
- `build_template.py`: builds the file, so the layout and the formula are in code and not only in a binary
- `test_template.py`: 13 tests that really calculate the formula, see "run the tests"

## the sheet

| column | what goes in it |
|---|---|
| Case ID | `TC-001` on the first row of a test case, empty on the rows under it |
| Title, Priority, Preconditions, Status | on the first row of the case. Priority and Status are pick lists |
| Step | automatic, do not type |
| Action, Test data, Expected result | one row per step |

a case starts on the row that has a Case ID and runs until the next Case ID. case rows are shaded, Status is coloured (Pass green, Fail red, Blocked orange), the header row is frozen and has a filter.

## how the numbering works

the Step cell counts the filled Actions from the row that has the Case ID down to its own row:

```
=IF(F5="","",IFERROR(SUMPRODUCT(($F$2:F5<>"")*(ROW($F$2:F5)>=LOOKUP(2,1/($A$2:$A5<>""),ROW($A$2:$A5)))),"no Case ID"))
```

| what happens | what you see |
|---|---|
| three steps under a case | 1, 2, 3 |
| a step row is deleted | the steps under it renumber: no gap |
| a row is inserted and filled | it takes its place, the rest move down |
| a case is moved (all its rows) | it keeps counting from 1 |
| an empty row inside a case | its Step stays blank and it is not counted: 1, blank, 2 |
| an Action with no Case ID above it | the cell says `no Case ID` |
| a Case ID row with no Action | no number; the first filled Action under it is 1 |

rows 2 to 201 have the formula. for more, select the last cell of column E and drag it down. a row you insert in the middle of the data has no formula in column E: copy it from the row above.

## check it once

the tests calculate the formula with a separate Excel formula engine (the `formulas` package) and not with Excel itself, and nobody has opened this file in Excel while writing it. so the first time:

1. open `testcase_template.xlsx` in Excel (or Numbers, LibreOffice, Google Sheets).
2. the Step column should read 1, 2, 1, 2, 1, 2, 3 for the example rows.
3. delete the second row of TC-003: its last step should become 2.

the file asks Excel to calculate on open. a previewer that does not calculate (mail or Finder preview) shows the Step column empty: open it in a spreadsheet app.

## rebuild and run the tests

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python build_template.py                     # writes testcase_template.xlsx
.venv/bin/python -m unittest discover -s . -p "test_template.py" -v
```

the finished `.xlsx` needs none of this; the packages (openpyxl 3.1.5 to write the file, formulas 1.3.4 to calculate it in the tests) are only for building and testing. the tests cover: the headers, the two sheets and the formula on every row; the pick lists; the example cases; steps counting up; a deleted step; an inserted step; a new case restarting at 1; a moved case; one and several empty rows; a Case ID with no Action; an Action with no Case ID. a deleted or inserted row is tested as the data it leaves behind (the same cases, in the new order), not by driving Excel's own row delete.
