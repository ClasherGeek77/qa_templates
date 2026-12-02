// node --test testcase_template/test/
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const { renumberSteps, columnIndexByHeader, renumberColumn } = require("../apps_script/Renumber.gs");

test("plain lines get numbered", () => {
  assert.strictEqual(renumberSteps("open the page\nclick Login\nread the title"), "1. open the page\n2. click Login\n3. read the title");
});

test("numbering that has a gap after a deleted step is closed up", () => {
  assert.strictEqual(renumberSteps("1. open\n2. click\n4. read\n5. close"), "1. open\n2. click\n3. read\n4. close");
});

test("a step inserted in the middle pushes the rest down", () => {
  assert.strictEqual(renumberSteps("1. open\n1. new step\n2. click"), "1. open\n2. new step\n3. click");
});

test("the 2) style is replaced by the 2. style", () => {
  assert.strictEqual(renumberSteps("1) open\n2) click"), "1. open\n2. click");
});

test("a sentence that starts with a number keeps its text", () => {
  assert.strictEqual(renumberSteps("10 users are shown\n3.5 seconds pass\n2024-01-01 is the date"), "1. 10 users are shown\n2. 3.5 seconds pass\n3. 2024-01-01 is the date");
});

test("sub-lines are indented under the step above and not numbered", () => {
  assert.strictEqual(renumberSteps("1. fill the form\n- email: a@b.c\n- password: x\n2. submit"), "1. fill the form\n   - email: a@b.c\n   - password: x\n2. submit");
});

test("blank lines and windows line ends are removed", () => {
  assert.strictEqual(renumberSteps("open\r\n\r\n  \r\nclick\r\n"), "1. open\n2. click");
});

test("a lone number with no text is dropped", () => {
  assert.strictEqual(renumberSteps("1. open\n2.\n3. click"), "1. open\n2. click");
});

test("running it twice gives the same result as once", () => {
  const messy = "3) open\n\n- sub\n7. click\n10 users";
  const once = renumberSteps(messy);
  assert.strictEqual(renumberSteps(once), once);
});

test("empty text stays empty and a number or an empty cell is left alone", () => {
  assert.strictEqual(renumberSteps(""), "");
  assert.strictEqual(renumberSteps(42), 42);
  assert.strictEqual(renumberSteps(null), null);
});

test("the column of a header is found whatever the case and spaces", () => {
  assert.strictEqual(columnIndexByHeader(["ID", " Steps ", "Expected result"], "steps"), 1);
  assert.strictEqual(columnIndexByHeader(["ID", "Steps"], "Expected result"), -1);
});

test("a column of cells is numbered cell by cell", () => {
  assert.deepStrictEqual(renumberColumn([["a\nb"], [""], ["1. c\n3. d"]]), [["1. a\n2. b"], [""], ["1. c\n2. d"]]);
});

test("the template csv is already tidy: renumbering changes nothing in its Steps column", () => {
  const csv = fs.readFileSync(path.join(__dirname, "..", "testcase_template.csv"), "utf8");
  const rows = parseCsv(csv);
  const stepsIndex = columnIndexByHeader(rows[0], "Steps");
  assert.notStrictEqual(stepsIndex, -1);
  for (const row of rows.slice(1)) {
    assert.strictEqual(renumberSteps(row[stepsIndex]), row[stepsIndex]);
  }
});

// a small csv reader: quoted cells may hold commas, quotes ("") and line breaks
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
