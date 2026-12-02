"""Builds testcase_template.xlsx: a test case sheet with one row per step and the step numbers made by a formula.

    python3 build_template.py                 writes testcase_template.xlsx next to this file
    python3 build_template.py other.xlsx      writes another file

Why one row per step and a formula: a plain .xlsx cannot carry a macro, and a .xlsm is blocked by many mail filters and
asks for a security click. A formula needs neither. Add a step, delete a step or move one, and the numbers stay right
because the number is not typed, it is counted: the step number is how many filled Actions there are from the row
that holds the Case ID down to that row. The formula uses only IF, IFERROR, SUMPRODUCT, LOOKUP and ROW, which Excel
(2010 and newer) and LibreOffice calculate; Google Sheets accepts the same formula.
"""

import os
import sys

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

SHEET_NAME = "Test cases"
HEADERS = ["Case ID", "Title", "Priority", "Preconditions", "Step", "Action", "Test data", "Expected result", "Status"]
WIDTHS = [10, 32, 10, 34, 6, 46, 40, 40, 11]
STEP_COLUMN = "E"
LAST_ROW = 201

# the number of a step: how many filled Actions (column F) there are from the row that has the Case ID down to this row.
# LOOKUP finds the last Case ID at or above this row, SUMPRODUCT counts the filled Actions from that row down. An Action
# row with no Case ID above it shows the text below instead of a number.
NO_CASE_TEXT = "no Case ID"
STEP_FORMULA = (
    '=IF(F{row}="","",IFERROR(SUMPRODUCT(($F$2:F{row}<>"")*(ROW($F$2:F{row})'
    '>=LOOKUP(2,1/($A$2:$A{row}<>""),ROW($A$2:$A{row})))),"' + NO_CASE_TEXT + '"))'
)

PRIORITIES = "High,Medium,Low"
STATUSES = "Not run,Pass,Fail,Blocked"

# (case id, title, priority, preconditions, [(action, test data, expected result), ...]), on the reqres clone
EXAMPLE_CASES = [
    (
        "TC-001",
        "Login with valid credentials",
        "High",
        "The reqres clone is running on port 40000",
        [
            ("Send POST /api/login with the test data", "email eve.holt@reqres.in, password cityslicka", "Status 200"),
            ("Read the body", "", "The body has a token"),
        ],
    ),
    (
        "TC-002",
        "Login without a password",
        "High",
        "The reqres clone is running on port 40000",
        [
            ("Send POST /api/login with only the email", "email eve.holt@reqres.in, no password", "Status 400"),
            ("Read the error message", "", 'The error is "Missing password"'),
        ],
    ),
    (
        "TC-003",
        "Look up a user that does not exist",
        "Medium",
        "The reqres clone is running on port 40000",
        [
            ("Send GET /api/users/23", "user id 23 (the clone has ids 1 to 12)", "Status 404"),
            ("Read the body", "", "The body is empty ({})"),
            ("Send GET /api/users/1", "user id 1", "Status 200, so the clone is still answering"),
        ],
    ),
]

HOW_TO_USE = [
    ("How to use this sheet", ""),
    ("", ""),
    ("One row is one step.", "A test case starts on the row that has a Case ID. The rows under it, until the next Case ID, are its steps."),
    ("The Step number is automatic.", "Never type it. Column E counts the steps for you, so adding, deleting or moving a step never leaves a gap or a repeat."),
    ("Add a step.", "Insert a row under the step before it, leave the Case ID empty and write the Action. If the new row has no formula in column E, copy it from the row above."),
    ("Add a test case.", "Write a new Case ID, Title, Priority and Preconditions on the first row of the case, then its steps on the rows under it."),
    ("Delete a step.", "Delete the row. The steps under it renumber themselves."),
    ("Move a case.", "Move all its rows, starting with the row that has the Case ID."),
    ("More rows.", "Rows 2 to {last} have the formula. For more, select the last cell of column E and drag it down."),
    ("Priority and Status.", "Pick from the list. Pass is green, Fail is red, Blocked is orange."),
    ("A row with no Action stays blank.", "Its Step number is blank too and it is not counted, so an empty row in the middle of a case leaves no gap. An Action with no Case ID above it shows \"no Case ID\" instead of a number."),
    ("", ""),
    ("The formula in column E (row 5 as the example):", '=IF(F5="","",IFERROR(SUMPRODUCT(($F$2:F5<>"")*(ROW($F$2:F5)>=LOOKUP(2,1/($A$2:$A5<>""),ROW($A$2:$A5)))),"no Case ID"))'),
    ("", "It finds the last row at or above this one that has a Case ID, then counts the filled Actions from that row down to this one."),
]


def header_cells(sheet):
    thin = Side(style="thin", color="999999")
    for index, header in enumerate(HEADERS, start=1):
        cell = sheet.cell(row=1, column=index, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="305496")
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        cell.border = Border(bottom=thin)


def write_example_rows(sheet):
    row = 2
    for case_id, title, priority, preconditions, steps in EXAMPLE_CASES:
        first_step = True
        for action, test_data, expected in steps:
            if first_step:
                sheet.cell(row=row, column=1, value=case_id)
                sheet.cell(row=row, column=2, value=title)
                sheet.cell(row=row, column=3, value=priority)
                sheet.cell(row=row, column=4, value=preconditions)
                sheet.cell(row=row, column=9, value="Not run")
                first_step = False
            sheet.cell(row=row, column=6, value=action)
            if test_data:
                sheet.cell(row=row, column=7, value=test_data)
            sheet.cell(row=row, column=8, value=expected)
            row += 1


def write_step_formulas(sheet, last_row):
    for row in range(2, last_row + 1):
        sheet[STEP_COLUMN + str(row)] = STEP_FORMULA.format(row=row)
        sheet[STEP_COLUMN + str(row)].alignment = Alignment(horizontal="center", vertical="top")


def style_body(sheet, last_row):
    for row in sheet.iter_rows(min_row=2, max_row=last_row, max_col=len(HEADERS)):
        for cell in row:
            if cell.column_letter != STEP_COLUMN:
                cell.alignment = Alignment(vertical="top", wrap_text=True)
    for index, width in enumerate(WIDTHS, start=1):
        sheet.column_dimensions[sheet.cell(row=1, column=index).column_letter].width = width
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = "A1:I" + str(last_row)


def add_lists(sheet, last_row):
    priority = DataValidation(type="list", formula1='"' + PRIORITIES + '"', allow_blank=True)
    status = DataValidation(type="list", formula1='"' + STATUSES + '"', allow_blank=True)
    sheet.add_data_validation(priority)
    sheet.add_data_validation(status)
    priority.add("C2:C" + str(last_row))
    status.add("I2:I" + str(last_row))


def add_colours(sheet, last_row):
    case_start = FormulaRule(formula=['$A2<>""'], fill=PatternFill("solid", bgColor="E7EEF8"))
    passed = FormulaRule(formula=['$I2="Pass"'], fill=PatternFill("solid", bgColor="C6EFCE"))
    failed = FormulaRule(formula=['$I2="Fail"'], fill=PatternFill("solid", bgColor="FFC7CE"))
    blocked = FormulaRule(formula=['$I2="Blocked"'], fill=PatternFill("solid", bgColor="FFD9A0"))
    sheet.conditional_formatting.add("A2:H" + str(last_row), case_start)
    sheet.conditional_formatting.add("I2:I" + str(last_row), passed)
    sheet.conditional_formatting.add("I2:I" + str(last_row), failed)
    sheet.conditional_formatting.add("I2:I" + str(last_row), blocked)


def write_how_to_use(workbook, last_row):
    sheet = workbook.create_sheet("How to use")
    for index, (left, right) in enumerate(HOW_TO_USE, start=1):
        sheet.cell(row=index, column=1, value=left.replace("{last}", str(last_row)))
        sheet.cell(row=index, column=2, value=right.replace("{last}", str(last_row)))
        sheet.cell(row=index, column=1).alignment = Alignment(vertical="top", wrap_text=True)
        sheet.cell(row=index, column=2).alignment = Alignment(vertical="top", wrap_text=True)
        # the formula example is text, not a formula: keep it from being calculated
        if right.startswith("="):
            sheet.cell(row=index, column=2).data_type = "s"
    sheet["A1"].font = Font(bold=True, size=14)
    sheet.column_dimensions["A"].width = 44
    sheet.column_dimensions["B"].width = 100


def build(path, last_row=LAST_ROW):
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = SHEET_NAME
    header_cells(sheet)
    write_example_rows(sheet)
    write_step_formulas(sheet, last_row)
    style_body(sheet, last_row)
    add_lists(sheet, last_row)
    add_colours(sheet, last_row)
    write_how_to_use(workbook, last_row)
    # the file holds formulas but no results yet: make Excel calculate them when the file is opened
    workbook.calculation.fullCalcOnLoad = True
    workbook.save(path)
    return path


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.join(here, "testcase_template.xlsx")
    if len(sys.argv) > 1:
        target = sys.argv[1]
    build(target)
    print("wrote " + target)
