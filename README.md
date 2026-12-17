# StatLab — statistics commands in the browser, for exercises

A practice window for the statistics commands taught in economics courses — menus, dialogs, Command, Results, Review, Variables, Properties, Data Editor, Do-file Editor, graphs — that **computes on real data** in plain JavaScript. The commands, menu paths and output layout follow Stata 13, so what students practise here is what they will meet in the real program. Built for teaching: an assignment becomes steps that share one session, every step is checked by its **result** (data, model, new variables, graph, value), and every output is followed by questions and a model **interpretation**.

**▶ [Try the demo](https://skotytaka.github.io/statlab/)** · used in [StudyBook Builder](https://github.com/skotytaka/studybook-builder) · sister project: [SheetLab – spreadsheet exercises in the browser](https://github.com/skotytaka/sheetlab)

*The engine is called STSIM inside the code (`stsim-engine.js`, `window.STSIM`, CSS classes `st-…`).*

## Features
- **A real interpreter**, not stored answers: `import excel`, `describe`, `browse`/`edit`, `generate`, `replace`, `format`, `label`, `drop`/`keep`, `tsset` with `L.`, `D.` …, `summarize [, detail]`, `tabulate` (one- and two-way, `chi2`), `correlate`, `pwcorr`, `ttest`, `mean`, `regress` (with `robust`, factor variables `i.` `c.` `#` `##`), `predict`, `test`, `testparm`, `estat` (`hettest`, `imtest`, `ovtest`, `vif`, `bgodfrey`, `durbinalt`, `dwatson`, `archlm`, `szroeter`, `ic`, `summarize`), `mvtest normality`, `display` with formats, `r()` / `e()` / `_b[]` / `_se[]`, distribution functions (`invttail`, `invFtail`, `tden`, `Fden`, `normal` …), `if` / `in`, the usual abbreviations (`su`, `reg`, `gen` …), error messages with return codes (`variable xyz not found`, `r(111);`).
- **Graphs** in SVG: `histogram` (with `normal`), `graph box`, `twoway` `scatter` / `line` / `lfit` / `function`, `rvfplot` …
- **Menus and dialogs** for the supported commands: OK writes the command into Results and runs it, dialogs remember their last use. Only menu paths that lead to something the simulator can do are included.
- **Exercises**: Check, Hint in steps, Solution *by menu* and *by command* with the output, Continue from here, Reset, interpretation questions, progress; a full-screen mode with a task panel; a static version for print and without JavaScript.
- Works offline as one HTML file; touch screens and phones (the windows stack).

## How exact is it
`test/test.js` checks the statistics on made-up data against an independent implementation (numpy/scipy), and `--logs DIR` replays **your own** logs from the real program, comparing every command's output line by line. Where the simulator has no command, it says so — it never invents output.

## Quick start
```bash
python3 build/make_data.py stsim-data.js demo/data/apartments_demo.xlsx   # workbooks the sessions may import
node build/make_engine.js && node build/make_ui.js                        # stsim-engine.js, stsim-ui.js from src/
node build/build_demo.js                                                  # docs/index.html
node test/test.js                                                         # 70 checks
```
In a page: `stsim.css`, then `stsim-data.js`, `stsim-engine.js`, `stsim-ui.js`; a free window is `<div class="st-free" id="free" data-files="apartments_demo.xlsx"></div>`, an exercise is a `div.st-ex` made by `book.js` (`exerciseHtml(ex)`) from exercise data like [`demo/ex_apartments.js`](demo/ex_apartments.js). The exercise format is documented at the top of `src/exercise.js`; menu-path helpers are in `build/exlib.js`.

**Your own data.** `make_data.py` embeds any `.xlsx`/`.xls` workbooks; `import excel "<any path>\name.xlsx", sheet("…") firstrow clear` then finds them by file name. Don't publish a `stsim-data.js` built from course materials you may not share.

## Comparing with the real program
If you have a licensed copy, run your do-files with a text log (`log using check.log, text replace`), embed the same workbooks with `make_data.py`, and run `node test/test.js --logs <folder with the .log files>`. Keep those logs to yourself if they contain course data.

## Language
Everything is in English. The exercise texts (tasks, questions, interpretations) come from your exercise data, so they can be in any language.

## License and trademarks
MIT — see [LICENSE](LICENSE). The demo data are made up (CC0).

StatLab is an independent, open-source teaching tool. It is **not affiliated with, endorsed by or sponsored by StataCorp LLC**, and it contains no StataCorp software, manuals, help files, dialog files, logos or icons. Stata is a registered trademark of StataCorp LLC; it is named here only to say which commands the exercises practise. Command names, menu paths and the layout of output tables are reproduced because students need to recognise them in the program they use at their university.
