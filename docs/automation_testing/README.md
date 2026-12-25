# Automated testing — ACTPL-TruScholar/act-truspend

**COMPLETED: 179 passed, 1 passed on status only, 8 product failures, 3 set-up faults**

Run `e17dda4b-8bd3-4978-b348-27c5b72331b8` tested branch `main` at commit `781c6ab1cd3b` on 25-12-2026. Each planned case is one request to the running application, with the answer the code says it gives.

## Numbers

| Cases | Passed | Passed on status only | Product failures | Set-up faults | Not run | Environment only | Kept tests | Withheld tests |
|---|---|---|---|---|---|---|---|---|
| 230 | 179 | 1 | 8 | 3 | 39 | 0 | 47 | 0 |

- **Passed:** the request was sent and the answer matched what the code says.
- **Passed on status only:** the request was sent and the status matched; the values of the answer were not confirmed. Counted apart from passed.
- **Product failure:** the request was sent and the application's answer differed from what its code says.
- **Set-up fault:** the answer differed because of the run's own set-up: state it forced with a direct database write, or a conflict on an input it had already created; not a defect of the application.
- **Not run:** the case was planned and no request settled it; its row says why.
- **Environment only:** the case needs something the sandbox does not have (an outside service, another setting of the application); not run, and counted apart from the other cases that did not run.
- **Kept tests:** generated test files that passed and can be delivered; they are in the run's bundle.

## What was not tested

- 30 case(s): not run
- 6 case(s): not confirmed
- 3 case(s): inconclusive

The reason for each is in the `Actual result` column of [test-cases.md](test-cases.md).

## Files in this folder

- [report.md](report.md): commit, date, counts and cost on one page.
- [coverage.md](coverage.md): every business rule and endpoint with its tests.
- [knowledge_base/](knowledge_base/README.md): what the code says the product does, each fact with its source.
- [test-cases.md](test-cases.md) and `test-cases.xlsx`: every case after the run.

## The run

- Run page: https://trucopilot.truscholar.io/testing (run `e17dda4b-8bd3-4978-b348-27c5b72331b8`)
- This folder is written by TruCopilot, every file in it is replaced on each run, keep your own notes elsewhere.
- Personal-data check: 38 value(s) withheld from the files of this folder.
