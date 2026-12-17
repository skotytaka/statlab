#!/usr/bin/env python3
"""Build stsim-data.js: Excel workbooks as cell grids for STSIM's `import excel`.
The simulator has no file system: every workbook a session may import is embedded in this file.

    python3 build/make_data.py <out.js> <workbook.xlsx|.xls> [more workbooks ...]
    python3 build/make_data.py stsim-data.js demo/data/apartments_demo.xlsx

Each workbook is found by its file name (with spaces or underscores, .xls or .xlsx), whatever folder
the `import excel "…"` path names. Needs openpyxl (and xlrd for .xls)."""
import sys, os, json, hashlib, datetime

if len(sys.argv) < 3:
    sys.exit(__doc__)
OUT = sys.argv[1]
SRC = sys.argv[2:]

def aliases(path):
    base = os.path.basename(path); stem, ext = os.path.splitext(base)
    names = [base]
    for st in {stem, stem.replace(' ', '_'), stem.replace('_', ' ')}:
        for e in ('.xlsx', '.xls'):
            if st + e not in names: names.append(st + e)
    return names

def num(v):
    if isinstance(v, bool): return int(v)
    if isinstance(v, int): return v
    f = float(v)
    if f == int(f) and abs(f) < 1e15: return int(f)
    return float(repr(f))

def sheet_xlsx(ws):
    R, C = ws.max_row, ws.max_column
    cols = []
    for c in range(1, C + 1):
        vals, nf, date = [], None, False
        for r in range(1, R + 1):
            cell = ws.cell(r, c)
            v = cell.value
            if v is None or (isinstance(v, str) and v == ''):
                vals.append(None); continue
            if cell.is_date:
                d = v if isinstance(v, datetime.datetime) else datetime.datetime.combine(v, datetime.time())
                serial = (d - datetime.datetime(1899, 12, 30)).days
                vals.append(serial); date = True; nf = nf or cell.number_format; continue
            if isinstance(v, str): vals.append(v); continue
            vals.append(num(v))
            if r > 1 and nf is None: nf = cell.number_format
        cols.append({'v': vals, 'nf': nf or 'General', 'date': date})
    return R, C, cols

def sheet_xls(bk, sh):
    R, C = sh.nrows, sh.ncols
    cols = []
    for c in range(C):
        vals, nf, date = [], None, False
        for r in range(R):
            t = sh.cell_type(r, c); v = sh.cell_value(r, c)
            if t in (0, 6) or (t == 1 and v == ''):
                vals.append(None); continue
            if t == 1: vals.append(v); continue
            fmt = bk.format_map[bk.xf_list[sh.cell_xf_index(r, c)].format_key].format_str
            if t == 3:
                vals.append(int(v)); date = True; nf = nf or fmt; continue
            vals.append(num(v))
            if r > 0 and nf is None: nf = fmt
        cols.append({'v': vals, 'nf': nf or 'General', 'date': date})
    return R, C, cols

files = {}; seen = {}
for path in SRC:
    names = aliases(path)
    sheets = []
    if path.lower().endswith('.xls'):
        import xlrd
        bk = xlrd.open_workbook(path, formatting_info=True)
        for sh in bk.sheets():
            R, C, cols = sheet_xls(bk, sh); sheets.append({'name': sh.name, 'rows': R, 'cols': cols})
    else:
        import openpyxl
        wb = openpyxl.load_workbook(path, data_only=True)
        for ws in wb.worksheets:
            R, C, cols = sheet_xlsx(ws); sheets.append({'name': ws.title, 'rows': R, 'cols': cols})
    for s in sheets:
        key = hashlib.sha256(json.dumps(s.get('cols'), sort_keys=True).encode()).hexdigest()
        if key in seen:
            s['same'] = seen[key]; del s['cols']
        else:
            seen[key] = names[0] + '|' + s['name']
    files[names[0]] = {'aliases': names, 'sheets': sheets}

js = ('/* STSIM data: workbooks as cell grids (built by build/make_data.py). */\n'
      '(function (root) {\n  var D = ' + json.dumps(files, ensure_ascii=False, separators=(',', ':')) + ';\n'
      '  if (typeof module === "object" && module.exports) module.exports = D;\n'
      '  else { root.STSIM = root.STSIM || {}; root.STSIM.data = D; }\n'
      '})(typeof self !== "undefined" ? self : this);\n')
open(OUT, 'w', encoding='utf-8').write(js)
print(OUT, len(js))
for k, f in files.items():
    print(k, [(s['name'], s['rows'], len(s.get('cols', [])) or s.get('same')) for s in f['sheets']])
