"""Tests for build_template.py. The step formula is really calculated here, by the `formulas` package (an Excel
formula engine that is independent of the code that wrote the formula), on the example data and on the cases that
matter: a step deleted, a step inserted, a case moved, an empty row. It is not Excel itself: open the file once in
Excel to see the same numbers (README, "check it once").

    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
    .venv/bin/python -m unittest discover -s . -p "test_template.py" -v
"""

import os
import tempfile
import unittest

import formulas
from openpyxl import load_workbook

import build_template

SMALL_LAST_ROW = 14


def calculate_steps(workbook_path, last_row):
    """The values of column E, rows 2 to last_row, as the formula engine calculates them."""
    model = formulas.ExcelModel().loads(workbook_path).finish()
    solution = model.calculate()
    steps = []
    for row in range(2, last_row + 1):
        key = "'[" + os.path.basename(workbook_path) + "]TEST CASES'!E" + str(row)
        value = solution[key].value[0][0]
        if hasattr(value, "item"):
            value = value.item()
        steps.append(value)
    return steps


def whole_number(value):
    if value == "" or value is None:
        return ""
    if isinstance(value, str):
        return value
    return int(value)


class BuildTemplateTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.folder.name, "template.xlsx")

    def tearDown(self):
        self.folder.cleanup()

    def build_with_rows(self, rows):
        """A small template whose data rows (case id, action) are replaced by `rows`, starting at row 2."""
        build_template.build(self.path, last_row=SMALL_LAST_ROW)
        workbook = load_workbook(self.path)
        sheet = workbook["Test cases"]
        for row in range(2, SMALL_LAST_ROW + 1):
            sheet["A" + str(row)] = None
            sheet["F" + str(row)] = None
        for offset, (case_id, action) in enumerate(rows):
            sheet["A" + str(2 + offset)] = case_id
            sheet["F" + str(2 + offset)] = action
        workbook.save(self.path)

    def numbers(self):
        raw = calculate_steps(self.path, SMALL_LAST_ROW)
        return [whole_number(value) for value in raw]

    def test_the_file_has_the_headers_the_two_sheets_and_the_formula_on_every_row(self):
        build_template.build(self.path)
        workbook = load_workbook(self.path)
        sheet = workbook["Test cases"]

        self.assertEqual(workbook.sheetnames, ["Test cases", "How to use"])
        self.assertEqual([cell.value for cell in sheet[1]], build_template.HEADERS)
        for row in range(2, build_template.LAST_ROW + 1):
            self.assertEqual(sheet["E" + str(row)].value, build_template.STEP_FORMULA.format(row=row))
        self.assertEqual(sheet.freeze_panes, "A2")

    def test_the_formula_example_on_the_how_to_use_sheet_is_text_not_a_formula(self):
        build_template.build(self.path)
        sheet = load_workbook(self.path)["How to use"]

        values = [cell.value for cell in sheet["B"]]
        examples = []
        for value in values:
            if value and str(value).startswith("=IF("):
                examples.append(value)
        self.assertEqual(len(examples), 1)
        for cell in sheet["B"]:
            self.assertNotEqual(cell.data_type, "f")

    def test_priority_and_status_are_pick_lists(self):
        build_template.build(self.path)
        sheet = load_workbook(self.path)["Test cases"]

        lists = {}
        for validation in sheet.data_validations.dataValidation:
            lists[str(validation.sqref)] = validation.formula1
        self.assertEqual(lists["C2:C201"], '"High,Medium,Low"')
        self.assertEqual(lists["I2:I201"], '"Not run,Pass,Fail,Blocked"')

    def test_the_example_cases_are_numbered_from_one_in_each_case(self):
        build_template.build(self.path, last_row=SMALL_LAST_ROW)

        steps = [whole_number(value) for value in calculate_steps(self.path, SMALL_LAST_ROW)]

        # TC-001 has 2 steps, TC-002 has 2, TC-003 has 3, then empty rows
        self.assertEqual(steps[:7], [1, 2, 1, 2, 1, 2, 3])
        self.assertEqual(steps[7:], [""] * (SMALL_LAST_ROW - 1 - 7))

    def test_steps_of_one_case_count_up(self):
        self.build_with_rows([("TC-1", "a"), (None, "b"), (None, "c"), (None, "d")])

        self.assertEqual(self.numbers()[:5], [1, 2, 3, 4, ""])

    def test_a_deleted_step_leaves_no_gap(self):
        # the sheet had a, b, c, d; the row of b was deleted
        self.build_with_rows([("TC-1", "a"), (None, "c"), (None, "d")])

        self.assertEqual(self.numbers()[:4], [1, 2, 3, ""])

    def test_an_inserted_step_pushes_the_rest_down(self):
        # the sheet had a, c; a row with b was inserted between them
        self.build_with_rows([("TC-1", "a"), (None, "b"), (None, "c")])

        self.assertEqual(self.numbers()[:4], [1, 2, 3, ""])

    def test_a_new_case_starts_again_at_one(self):
        self.build_with_rows([("TC-1", "a"), (None, "b"), ("TC-2", "c"), (None, "d"), (None, "e")])

        self.assertEqual(self.numbers()[:6], [1, 2, 1, 2, 3, ""])

    def test_moved_cases_keep_their_own_numbering(self):
        # TC-2 was moved above TC-1
        self.build_with_rows([("TC-2", "x"), (None, "y"), ("TC-1", "a"), (None, "b"), (None, "c")])

        self.assertEqual(self.numbers()[:6], [1, 2, 1, 2, 3, ""])

    def test_an_empty_row_inside_a_case_is_blank_and_not_counted(self):
        self.build_with_rows([("TC-1", "a"), (None, None), (None, "c")])

        self.assertEqual(self.numbers()[:4], [1, "", 2, ""])

    def test_a_case_id_with_no_action_gets_no_number_and_the_first_action_is_step_one(self):
        self.build_with_rows([("TC-1", None), (None, "a")])

        self.assertEqual(self.numbers()[:3], ["", 1, ""])

    def test_an_action_with_no_case_id_above_it_says_so_instead_of_a_number(self):
        self.build_with_rows([(None, "a"), ("TC-1", "b"), (None, "c")])

        self.assertEqual(self.numbers()[:4], ["no Case ID", 1, 2, ""])

    def test_several_empty_rows_in_a_row_leave_no_gap(self):
        self.build_with_rows([("TC-1", "a"), (None, None), (None, None), (None, "d"), ("TC-2", "x"), (None, None), (None, "y")])

        self.assertEqual(self.numbers()[:8], [1, "", "", 2, 1, "", 2, ""])


if __name__ == "__main__":
    unittest.main()
