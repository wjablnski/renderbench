"""Reference values for packages/core/src/stats.test.ts (constitution §3.4).

Run from the repository root:
  docker run --rm -v "$PWD/packages/core:/w" -w /w python:3.13-slim \
    sh -c "pip install -q scipy==1.15.3 && python scripts/reference-stats.py > src/stats.reference.json"
"""

import json

import numpy as np
import scipy
from scipy import stats

rng = np.random.default_rng(42)


def lognormal(mu, n):
    # Metric-like data: skewed, rounded to 0.1 ms so ties occur.
    return [round(float(v), 1) for v in rng.lognormal(mu, 0.4, n)]


def inp_like(n):
    # INP values are multiples of 8 ms: many ties.
    return [float(v) for v in 8 * rng.integers(1, 6, n)]


a, b, c = lognormal(5.0, 30), lognormal(5.1, 30), lognormal(5.6, 30)
d, e = inp_like(30), inp_like(30)
small = [12.0, 15.5, 9.25, 30.0, 15.5]

quantiles = [
    {"x": x, "q": q, "value": float(np.quantile(x, q))}
    for x in (a, small, [42.0], [1.0, 2.0])
    for q in (0, 0.25, 0.5, 0.75, 1)
]

kruskal = []
for groups in ([a, b, c], [a, b], [d, e], [small, [1.0, 2.0, 3.0], [15.5, 15.5, 40.0]]):
    h, p = stats.kruskal(*groups)
    kruskal.append({"groups": groups, "h": float(h), "p": float(p)})

mannwhitneyu = []
for x, y in ((a, b), (a, c), (d, e), (small, [1.0, 2.0, 3.0, 15.5]), (c, a)):
    res = stats.mannwhitneyu(x, y, alternative="two-sided", method="asymptotic", use_continuity=True)
    mannwhitneyu.append({"x": x, "y": y, "u": float(res.statistic), "p": float(res.pvalue)})

chi2_sf = [
    {"x": x, "df": df, "p": float(stats.chi2.sf(x, df))}
    for x, df in ((0.5, 1), (3.84, 1), (12.0, 2), (40.0, 5), (100.0, 5), (7.3, 3), (0.01, 4))
]
normal_sf = [{"z": z, "p": float(stats.norm.sf(z))} for z in (0, 0.5, 1.96, 3.0, 5.0, -1.2, 8.0)]

print(
    json.dumps(
        {
            "generator": f"scipy {scipy.__version__}, numpy {np.__version__}",
            "quantiles": quantiles,
            "kruskal": kruskal,
            "mannwhitneyu": mannwhitneyu,
            "chi2Sf": chi2_sf,
            "normalSf": normal_sf,
        },
        indent=1,
    )
)
