#!/usr/bin/env python3
"""Creates demo/data/apartments_demo.xlsx: a synthetic (made-up) dataset for the StatLab demo and tests.
50 fictional apartments in a fictional town. Nothing here comes from a real source, so it can be shared freely (CC0).
    python3 tools/make_demo_xlsx.py
The numbers are drawn with a fixed seed, so the file is the same on every run."""
import os, numpy as np, openpyxl
rng = np.random.default_rng(20261217)
n = 50
area = rng.integers(28, 115, n)                                  # m2
rooms = np.clip(np.round(area / 27 + rng.normal(0, 0.45, n)), 1, 5).astype(int)
dist = np.round(rng.uniform(0.4, 12.0, n), 1)                    # km to the town centre
balcony = (rng.uniform(0, 1, n) < 0.55).astype(int)
price = np.round(38 + 2.05 * area - 4.3 * dist + 9.0 * balcony + rng.normal(0, 13, n), 1)   # thousand EUR
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'data'
ws.append(['id', 'price', 'area', 'rooms', 'dist', 'balcony'])
for i in range(n):
    ws.append([i + 1, float(price[i]), int(area[i]), int(rooms[i]), float(dist[i]), int(balcony[i])])
info = wb.create_sheet('description')
for row in [['Variable', 'Description'], ['id', 'number of the apartment'], ['price', 'price of the apartment in thousand EUR'], ['area', 'floor area in m²'],
            ['rooms', 'number of rooms'], ['dist', 'distance from the town centre in km'], ['balcony', '1 = the apartment has a balcony, 0 = it has not'],
            [''], ['Made-up data (randomly generated) — free to use and share (CC0).']]:
    info.append(row)
out = os.path.join(os.path.dirname(__file__), '..', 'demo', 'data', 'apartments_demo.xlsx')
wb.save(out); print(out)
