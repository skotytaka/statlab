#!/usr/bin/env python3
"""Independent reference values for test/test.js, computed with numpy/scipy from demo/data/apartments_demo.xlsx.
    python3 tools/expected.py   → test/expected.json
These numbers do not come from Stata: they check STSIM's statistics against a second, independent implementation."""
import json, os, numpy as np, openpyxl
from scipy import stats
D = os.path.join(os.path.dirname(__file__), '..')
ws = openpyxl.load_workbook(os.path.join(D, 'demo', 'data', 'apartments_demo.xlsx'), data_only=True)['data']
rows = list(ws.values); head = rows[0]; data = {h: np.array([r[i] for r in rows[1:]], float) for i, h in enumerate(head)}
y = data['price']; X = np.column_stack([data['area'], data['dist'], data['balcony'], np.ones(len(y))])
n, k = X.shape
b, *_ = np.linalg.lstsq(X, y, rcond=None)
e = y - X @ b; sse = e @ e; sst = ((y - y.mean()) ** 2).sum(); df = n - k
s2 = sse / df; V = s2 * np.linalg.inv(X.T @ X); se = np.sqrt(np.diag(V))
E = {}
for v in ['price', 'area', 'dist']:
    E[f'r(mean) {v}'] = data[v].mean(); E[f'r(sd) {v}'] = data[v].std(ddof=1)
    E[f'r(min) {v}'] = data[v].min(); E[f'r(max) {v}'] = data[v].max()
E['r(rho) price area'] = np.corrcoef(y, data['area'])[0, 1]
E['r(rho) price dist'] = np.corrcoef(y, data['dist'])[0, 1]
for name, i in [('area', 0), ('dist', 1), ('balcony', 2), ('_cons', 3)]:
    E[f'_b[{name}]'] = b[i]; E[f'_se[{name}]'] = se[i]
E['e(r2)'] = 1 - sse / sst; E['e(r2_a)'] = 1 - (sse / df) / (sst / (n - 1))
E['e(F)'] = ((sst - sse) / (k - 1)) / s2; E['e(rmse)'] = np.sqrt(s2); E['e(N)'] = n; E['e(df_r)'] = df
E['e(rss)'] = sse; E['e(mss)'] = sst - sse
g0, g1 = y[data['balcony'] == 0], y[data['balcony'] == 1]
t = stats.ttest_ind(g0, g1, equal_var=True)
E['r(t) ttest by balcony'] = t.statistic; E['r(p) ttest by balcony'] = t.pvalue
E['invttail(46,0.025)'] = stats.t.isf(0.025, 46); E['invFtail(3,46,0.05)'] = stats.f.isf(0.05, 3, 46)
E['ttail(46,2)'] = stats.t.sf(2, 46); E['normal(1.96)'] = stats.norm.cdf(1.96); E['invnormal(0.975)'] = stats.norm.ppf(0.975)
E['chi2tail(5,11.07)'] = stats.chi2.sf(11.07, 5); E['Ftail(3,46,4)'] = stats.f.sf(4, 3, 46)
E['tden(22,1)'] = stats.t.pdf(1, 22); E['Fden(1,22,2)'] = stats.f.pdf(2, 1, 22); E['normalden(0.5)'] = stats.norm.pdf(0.5)
json.dump({k2: float(v) for k2, v in E.items()}, open(os.path.join(D, 'test', 'expected.json'), 'w'), indent=1)
print(len(E), 'values')
