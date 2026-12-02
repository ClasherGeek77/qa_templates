/**
 * Test case sheet: keeps the numbering of the steps tidy.
 * Bound to a Google Sheet that has a header row like testcase_template.csv (see README.md for the install steps).
 *
 * What it adds:
 *   - a "Test cases" menu: "Renumber steps: whole sheet" and "Renumber steps: selected rows"
 *   - optional, on by default: every time you edit a cell in the Steps column the cell is renumbered at once
 *
 * The numbering rules are in Renumber.gs.
 */

var SETTINGS = {
  headerRow: 1, // the row that holds the column names
  columnsToNumber: ["Steps"], // the headers of the columns that are renumbered; add "Expected result" to number that too
  renumberOnEdit: true, // false: only the menu renumbers
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Test cases")
    .addItem("Renumber steps: whole sheet", "renumberWholeSheet")
    .addItem("Renumber steps: selected rows", "renumberSelectedRows")
    .addToUi();
}

function headerValues(sheet) {
  return sheet.getRange(SETTINGS.headerRow, 1, 1, sheet.getLastColumn()).getValues()[0];
}

function isColumnToNumber(header) {
  for (var i = 0; i < SETTINGS.columnsToNumber.length; i++) {
    if (columnIndexByHeader([header], SETTINGS.columnsToNumber[i]) === 0) {
      return true;
    }
  }
  return false;
}

function renumberColumnRows(sheet, columnNumber, firstRow, rowCount) {
  var range = sheet.getRange(firstRow, columnNumber, rowCount, 1);
  var before = range.getValues();
  var after = renumberColumn(before);
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    range.setValues(after);
  }
}

function renumberRows(sheet, firstRow, rowCount) {
  var headers = headerValues(sheet);
  for (var i = 0; i < SETTINGS.columnsToNumber.length; i++) {
    var index = columnIndexByHeader(headers, SETTINGS.columnsToNumber[i]);
    if (index !== -1) {
      renumberColumnRows(sheet, index + 1, firstRow, rowCount);
    }
  }
}

function renumberWholeSheet() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var firstRow = SETTINGS.headerRow + 1;
  var rowCount = sheet.getLastRow() - SETTINGS.headerRow;
  if (rowCount > 0) {
    renumberRows(sheet, firstRow, rowCount);
  }
}

function renumberSelectedRows() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var selection = sheet.getActiveRange();
  var firstRow = Math.max(selection.getRow(), SETTINGS.headerRow + 1);
  var lastRow = selection.getLastRow();
  if (lastRow >= firstRow) {
    renumberRows(sheet, firstRow, lastRow - firstRow + 1);
  }
}

/** Runs by itself after every edit (a simple trigger, no authorization needed). */
function onEdit(event) {
  if (!SETTINGS.renumberOnEdit) {
    return;
  }
  var edited = event.range;
  var sheet = edited.getSheet();
  var firstRow = Math.max(edited.getRow(), SETTINGS.headerRow + 1);
  var lastRow = edited.getLastRow();
  if (lastRow < firstRow) {
    return;
  }
  var headers = headerValues(sheet);
  for (var column = edited.getColumn(); column <= edited.getLastColumn(); column++) {
    if (isColumnToNumber(headers[column - 1])) {
      renumberColumnRows(sheet, column, firstRow, lastRow - firstRow + 1);
    }
  }
}
