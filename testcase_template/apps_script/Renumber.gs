/**
 * The numbering logic, with no Google Sheets calls in it, so it can be tested in node (test/renumber.test.js).
 * Code.gs puts it to work on the sheet.
 *
 * One cell of steps goes in, the same steps come out numbered 1. 2. 3. with nothing skipped:
 *   - an old number at the start of a line ("2." or "4)" followed by a space) is replaced by the right one
 *   - blank lines are dropped
 *   - a line that starts with "-", "*" or a bullet is a sub-line of the step above: it is indented, not numbered
 *   - a line like "10 users are shown" or "3.5 seconds" is a plain sentence and keeps its text
 * Running it twice gives the same result as running it once.
 */

var OLD_NUMBER = /^\d+[.)](\s+|$)/;
var SUB_LINE = /^[-*•]\s/;
var SUB_LINE_INDENT = "   ";

function renumberSteps(text) {
  if (typeof text !== "string") {
    return text;
  }
  var lines = text.split(/\r?\n/);
  var result = [];
  var number = 0;
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (line === "") {
      continue;
    }
    if (SUB_LINE.test(line)) {
      result.push(SUB_LINE_INDENT + line);
      continue;
    }
    var body = line.replace(OLD_NUMBER, "");
    if (body === "") {
      continue;
    }
    number += 1;
    result.push(number + ". " + body);
  }
  return result.join("\n");
}

/** The position (0 based) of the column whose header is `name`, ignoring case and spaces; -1 when there is none. */
function columnIndexByHeader(headerRow, name) {
  var wanted = String(name).trim().toLowerCase();
  for (var i = 0; i < headerRow.length; i++) {
    if (String(headerRow[i]).trim().toLowerCase() === wanted) {
      return i;
    }
  }
  return -1;
}

/** A list of cell values (one column) in, the same list numbered out. */
function renumberColumn(values) {
  var result = [];
  for (var i = 0; i < values.length; i++) {
    result.push([renumberSteps(values[i][0])]);
  }
  return result;
}

if (typeof module !== "undefined") {
  module.exports = { renumberSteps: renumberSteps, columnIndexByHeader: columnIndexByHeader, renumberColumn: renumberColumn };
}
