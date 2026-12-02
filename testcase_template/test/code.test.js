// node --test testcase_template/test/code.test.js
// Code.gs runs against a small fake of the Google Sheets calls it uses (a grid of cells in an array). This checks the
// logic of the menu and of the edit trigger; it does not prove that Google's real API behaves the same, so do the
// check in the README (install steps) once in a real sheet.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SCRIPT_DIR = path.join(__dirname, "..", "apps_script");
const HEADER = ["ID", "Title", "Steps", "Expected result"];

function makeFakeSheet(rows) {
  const grid = rows.map(function (row) {
    return row.slice();
  });
  const sheet = {
    grid: grid,
    writes: 0,
    getLastColumn: function () {
      return grid[0].length;
    },
    getLastRow: function () {
      return grid.length;
    },
    getRange: function (row, column, rowCount, columnCount) {
      const range = {
        getValues: function () {
          const values = [];
          for (let r = row; r < row + rowCount; r++) {
            values.push(grid[r - 1].slice(column - 1, column - 1 + columnCount));
          }
          return values;
        },
        setValues: function (values) {
          sheet.writes += 1;
          for (let r = 0; r < rowCount; r++) {
            for (let c = 0; c < columnCount; c++) {
              grid[row - 1 + r][column - 1 + c] = values[r][c];
            }
          }
        },
        getRow: function () {
          return row;
        },
        getColumn: function () {
          return column;
        },
        getLastRow: function () {
          return row + rowCount - 1;
        },
        getLastColumn: function () {
          return column + columnCount - 1;
        },
        getSheet: function () {
          return sheet;
        },
      };
      return range;
    },
  };
  return sheet;
}

function loadScripts(sheet, selection) {
  const menu = { items: [] };
  const builder = {
    createMenu: function (name) {
      menu.name = name;
      return builder;
    },
    addItem: function (label, functionName) {
      menu.items.push([label, functionName]);
      return builder;
    },
    addToUi: function () {},
  };
  const context = {
    SpreadsheetApp: {
      getUi: function () {
        return builder;
      },
      getActiveSheet: function () {
        return sheet;
      },
    },
    JSON: JSON,
    Math: Math,
  };
  sheet.getActiveRange = function () {
    return selection;
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(SCRIPT_DIR, "Renumber.gs"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(SCRIPT_DIR, "Code.gs"), "utf8"), context);
  return { context: context, menu: menu };
}

test("onOpen adds the Test cases menu with the two items", () => {
  const sheet = makeFakeSheet([HEADER]);
  const loaded = loadScripts(sheet, null);
  loaded.context.onOpen();
  assert.strictEqual(loaded.menu.name, "Test cases");
  assert.deepStrictEqual(loaded.menu.items, [
    ["Renumber steps: whole sheet", "renumberWholeSheet"],
    ["Renumber steps: selected rows", "renumberSelectedRows"],
  ]);
});

test("the whole-sheet menu item renumbers the Steps column only and leaves the header and other columns alone", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "1. x\n3. y", "1. keep\n5. as it is"], ["TC-2", "b", "x\n\ny", "ok"]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.renumberWholeSheet();
  assert.deepStrictEqual(sheet.grid[0], HEADER);
  assert.strictEqual(sheet.grid[1][2], "1. x\n2. y");
  assert.strictEqual(sheet.grid[2][2], "1. x\n2. y");
  assert.strictEqual(sheet.grid[1][3], "1. keep\n5. as it is");
});

test("a sheet that is already tidy is not written to", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "1. x\n2. y", "ok"]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.renumberWholeSheet();
  assert.strictEqual(sheet.writes, 0);
});

test("a sheet with only a header does nothing and does not fail", () => {
  const sheet = makeFakeSheet([HEADER]);
  const loaded = loadScripts(sheet, null);
  loaded.context.renumberWholeSheet();
  assert.strictEqual(sheet.writes, 0);
});

test("the selected-rows menu item renumbers only the selected rows", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "5. x\n9. y", ""], ["TC-2", "b", "5. x\n9. y", ""], ["TC-3", "c", "5. x\n9. y", ""]]);
  const selection = sheet.getRange(3, 1, 1, 4);
  const loaded = loadScripts(sheet, selection);
  loaded.context.renumberSelectedRows();
  assert.strictEqual(sheet.grid[1][2], "5. x\n9. y");
  assert.strictEqual(sheet.grid[2][2], "1. x\n2. y");
  assert.strictEqual(sheet.grid[3][2], "5. x\n9. y");
});

test("a selection that covers the header does not renumber the header", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "5. x", ""]]);
  const selection = sheet.getRange(1, 1, 2, 4);
  const loaded = loadScripts(sheet, selection);
  loaded.context.renumberSelectedRows();
  assert.deepStrictEqual(sheet.grid[0], HEADER);
  assert.strictEqual(sheet.grid[1][2], "1. x");
});

test("editing a Steps cell renumbers it at once", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "1. x\n1. inserted\n2. y", ""]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.onEdit({ range: sheet.getRange(2, 3, 1, 1) });
  assert.strictEqual(sheet.grid[1][2], "1. x\n2. inserted\n3. y");
});

test("editing another column does nothing", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "5. not steps", "7. x", ""]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.onEdit({ range: sheet.getRange(2, 2, 1, 1) });
  assert.strictEqual(sheet.grid[1][1], "5. not steps");
  assert.strictEqual(sheet.grid[1][2], "7. x");
});

test("a paste over several rows and columns renumbers the Steps cells inside it", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "4. x\n6. y", ""], ["TC-2", "b", "9. z", ""]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.onEdit({ range: sheet.getRange(2, 1, 2, 4) });
  assert.strictEqual(sheet.grid[1][2], "1. x\n2. y");
  assert.strictEqual(sheet.grid[2][2], "1. z");
});

test("an edit in the header row does nothing", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "5. x", ""]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.onEdit({ range: sheet.getRange(1, 3, 1, 1) });
  assert.deepStrictEqual(sheet.grid[0], HEADER);
  assert.strictEqual(sheet.grid[1][2], "5. x");
});

test("with renumberOnEdit set to false the edit trigger does nothing", () => {
  const sheet = makeFakeSheet([HEADER, ["TC-1", "a", "5. x", ""]]);
  const loaded = loadScripts(sheet, null);
  loaded.context.SETTINGS.renumberOnEdit = false;
  loaded.context.onEdit({ range: sheet.getRange(2, 3, 1, 1) });
  assert.strictEqual(sheet.grid[1][2], "5. x");
});
