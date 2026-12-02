# qa_templates

## what it is

small things a QA keeps open while working: a test case sheet template and a cheat sheet of HTTP status codes.

| folder or file | what it is |
|---|---|
| `testcase_template/` | a test case sheet as an Excel file whose step numbers number themselves (no macro), with the script that builds it and its tests |
| `http-error-codes.md` | HTTP status codes for testers: meaning, usual cause, what to check, the pairs that get mixed up, retries, and the codes you can try on the local reqres clone |

## when to use it

- you write manual test cases in a sheet and the step numbers keep going wrong: `testcase_template/README.md`
- you need the difference between 401 and 403, 400 and 422, 502 and 504 in one minute: `http-error-codes.md`

not for: automated tests. for those start with https://github.com/ClasherGeek77/pytest_api_boilerplate or https://github.com/ClasherGeek77/pytest_boilerplate_datadriven.

## what you need

- Excel, Numbers, LibreOffice or Google Sheets, to use the sheet template. Nothing to install and no macro to allow.
- Python 3.8 or newer, only to rebuild the template or run its tests (`testcase_template/README.md`)
- the reqres clone, only for the "try it" examples of the cheat sheet: https://github.com/ClasherGeek77/reqresin_clone
