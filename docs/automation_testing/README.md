# Automated testing — ACTPL-TruScholar/act-truspend

**COMPLETED: 157 passed, 0 passed on status only, 1 product failure, 6 set-up faults**

Run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` tested branch `main` at commit `781c6ab1cd3b` on 18-12-2026. Each planned case is one request to the running application, with the answer the code says it gives.

## Numbers

| Cases | Passed | Passed on status only | Product failures | Set-up faults | Not run | Kept tests | Withheld tests |
|---|---|---|---|---|---|---|---|
| 182 | 157 | 0 | 1 | 6 | 18 | 26 | 0 |

- **Passed:** the request was sent and the answer matched what the code says.
- **Passed on status only:** the request was sent and the status matched; the values of the answer were not confirmed. Counted apart from passed.
- **Product failure:** the request was sent and the application's answer differed from what its code says.
- **Set-up fault:** the answer differed because of the run's own set-up: state it forced with a direct database write, or a conflict on an input it had already created; not a defect of the application.
- **Not run:** the case was planned and no request settled it; its row says why.
- **Kept tests:** generated test files that passed and can be delivered; they are in the run's bundle.

## What was not tested

- 9 case(s): not confirmed
- 9 case(s): not run

The reason for each is in the `Actual result` column of [test-cases.md](test-cases.md).

## Files in this folder

- [report.md](report.md): commit, date, counts and cost on one page.
- [coverage.md](coverage.md): every business rule and endpoint with its tests.
- [knowledge_base/](knowledge_base/README.md): what the code says the product does, each fact with its source.
- [test-cases.md](test-cases.md) and `test-cases.xlsx`: every case after the run.

## The run

- Run page: https://trucopilot.truscholar.io/testing (run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd`)
- This folder is written by TruCopilot, every file in it is replaced on each run, keep your own notes elsewhere.
- Personal-data check: 10 value(s) withheld from the files of this folder.
