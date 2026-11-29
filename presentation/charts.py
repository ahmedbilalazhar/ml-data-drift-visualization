"""Publication-quality charts for the IDM-Viz deck (matplotlib).

Design rules (from the DS3001 brief and standard visualisation practice):
- chart type chosen by the comparison: dot plot + CI (methods on one metric), forest plot (differences),
  line + band (ordered time), heatmap (many conditions x metrics), sorted bars (ablation), dumbbell (two conditions)
- colour: only the required colour-blind-safe blue/orange pair; every other method is neutral grey/ink and is
  distinguished by marker shape, so no third hue is needed; one encoding per method on every slide
- bars start at zero; every axis is labelled with units; uncertainty shown wherever there are multiple runs
- direct labels instead of legends where possible; no 3-D, no dual axes, no hatching, minimal gridlines
- every figure is sized to its slot on the slide, so 14 pt here is 14 pt on the slide
All numbers come from build/chartdata.json (exported from the paper's data files) or are quoted from the paper.
"""
import json
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle
from matplotlib.lines import Line2D
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "build", "charts")
os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(HERE, "build", "chartdata.json"), encoding="utf-8"))

# ---------------------------------------------------------------- palette and type
INK, MUTED, GRID = "#15142B", "#5E5C78", "#DEDCEA"
BLUE, BLUE_L, ORANGE = "#2D5BFF", "#8FA6FF", "#E8730C"  # ours, ours-variant, base-paper style
GREY, SLATE = "#8A8AA0", "#3F3E55"                      # constant / KS baselines, raw AC
ZONE, ZONE_T = "#ECEAF6", "#4B4A68"
MINUS = "−"

plt.rcParams.update({
    "font.family": ["General Sans", "Segoe UI", "DejaVu Sans"], "font.size": 14, "text.color": INK,
    "axes.labelcolor": MUTED, "axes.labelsize": 14, "axes.edgecolor": INK, "axes.linewidth": 0.8,
    "xtick.color": MUTED, "ytick.color": INK, "xtick.labelsize": 14, "ytick.labelsize": 14,
    "xtick.major.size": 0, "ytick.major.size": 0, "xtick.major.pad": 6, "ytick.major.pad": 8,
    "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False,
    "axes.facecolor": "none", "figure.facecolor": "none", "savefig.transparent": True,
    "axes.unicode_minus": True, "legend.frameon": False, "legend.fontsize": 14,
})
MED = {"fontfamily": ["General Sans", "Segoe UI", "DejaVu Sans"], "fontweight": "medium"}
SEMI = {"fontfamily": ["General Sans", "Segoe UI", "DejaVu Sans"], "fontweight": "semibold"}

# methods: one colour + one marker each, identical on every chart
METH = [
    ("IDM_calibrated_AC", "IDM-Viz calibrated AC", BLUE, "o", 9),
    ("ATC_style", "ATC-style (Garg '22)", ORANGE, "s", 8),
    ("constant_historical", "Constant", GREY, "^", 9),
    ("raw_AC_no_calibration", "Raw AC", SLATE, "D", 7),
]


def fig(w, h):
    return plt.figure(figsize=(w, h), dpi=300)


def save(f, name):
    f.savefig(os.path.join(OUT, name + ".png"), dpi=300, transparent=True)
    plt.close(f)
    print("  ", name)


def fmt(v, nd=2):
    # round half-up, as the paper's tables/figures do (Python's default would print 0.125 as 0.12)
    from decimal import Decimal, ROUND_HALF_UP
    s = str(Decimal(v).quantize(Decimal(1).scaleb(-nd), rounding=ROUND_HALF_UP))
    return s.replace("-", MINUS)


def text_on(rgba):
    r, g, b = rgba[:3]
    return "white" if (0.2126 * r + 0.7152 * g + 0.0722 * b) < 0.6 else INK


def clean_x(ax, label=None):
    ax.grid(axis="x", color=GRID, lw=0.8)
    ax.set_axisbelow(True)
    ax.tick_params(axis="y", length=0)
    if label:
        ax.set_xlabel(label)


# ================================================================ problem slide: believed vs real (bars from 0)
def problem_bars():
    # All 9 cohorts, not just the worst one (avoids cherry-picking): a vertical dumbbell per cohort,
    # estimate vs reality on a 0-1 axis; the bar between them is the monitor's error.
    f = fig(4.95, 3.5)
    ax = f.add_axes([0.13, 0.17, 0.84, 0.66])
    U = D["uci"]
    xs = [r["batch"] for r in U]; est = [r["frozen"] for r in U]; acc = [r["acc"] for r in U]
    for x, e, a in zip(xs, est, acc):
        ax.plot([x, x], [a, e], color="#D9D7E8", lw=7, solid_capstyle="round", zorder=1)
    ax.plot(xs, est, color=GREY, lw=2, ls=(0, (4, 3)), marker="o", ms=7, mec="white", zorder=3)
    ax.plot(xs, acc, color=INK, lw=2.2, marker="o", ms=7, mec="white", zorder=3)
    ax.text(2, 1.045, "monitor estimated 0.975–0.977", color=SLATE, fontsize=14, va="bottom", **SEMI)
    ax.text(1.85, 0.12, "real accuracy 0.194–0.658", color=INK, fontsize=14, ha="left", va="center", **SEMI)
    ax.annotate("error", (8, 0.6), xytext=(8.55, 0.72), fontsize=14, color=MUTED, ha="left",
                arrowprops=dict(arrowstyle="-", color=MUTED, lw=1))
    ax.set_ylim(0, 1.13); ax.set_xlim(1.5, 10.5)
    ax.set_yticks([0, 0.5, 1.0], ["0", "0.5", "1.0"]); ax.tick_params(axis="y", colors=MUTED)
    ax.set_xticks(range(2, 11))
    ax.grid(axis="y", color=GRID, lw=0.8); ax.set_axisbelow(True); ax.spines["bottom"].set_color(INK)
    ax.set_xlabel("acquisition cohort")
    f.text(0.13, 0.94, "accuracy (fraction correct)", color=MUTED, fontsize=14)
    save(f, "problem")


# ================================================================ R1: main comparison
def r1_main():
    f = fig(11.85, 3.78)
    gs = f.add_gridspec(1, 3, width_ratios=[1.35, 1.0, 1.15], left=0.125, right=0.985, bottom=0.2, top=0.74, wspace=0.52)
    offs = [-0.27, -0.09, 0.09, 0.27]

    def dotpanel(ax, conds, xlim, ticks, title):
        for i, (c, lab) in enumerate(conds):
            if i % 2 == 0:
                ax.axhspan(i - 0.48, i + 0.48, color="#F1F0F8", zorder=0, lw=0)
            for j, ((key, _, col, mk, ms), o) in enumerate(zip(METH, offs)):
                r = D["estCI"][c][key]
                # every one of the 30 seeds, faint and jittered, so the spread is visible (not only the mean)
                seeds = np.array(D["seedMAE"][c][key])
                jit = np.random.default_rng(100 + i * 10 + j).uniform(-0.05, 0.05, len(seeds))
                ax.scatter(seeds, i + o + jit, s=9, color=col, alpha=0.28, lw=0, zorder=2)
                ax.plot([r["lo"], r["hi"]], [i + o] * 2, color=col, lw=2.2, solid_capstyle="round", zorder=3)
                ax.plot(r["mean"], i + o, marker=mk, ms=ms, color=col, mec="white", mew=0.8, zorder=4)
        ax.set_yticks(range(len(conds)), [f"{c}  {lab}" for c, lab in conds])
        ax.set_ylim(len(conds) - 0.5, -0.55)
        ax.set_xlim(*xlim)
        ax.set_xticks(ticks, [fmt(t, 2) if t else "0" for t in ticks])
        clean_x(ax, "Estimate MAE (accuracy, 0–1)")
        ax.set_title(title, loc="left", fontsize=16, pad=8, x=-0.42 if len(conds) == 4 else -0.36, **MED)

    a = f.add_subplot(gs[0])
    dotpanel(a, [("C0", "none"), ("C1", "unused"), ("C2", "used"), ("C6", "correlation")], (0, 0.085), [0, 0.02, 0.04, 0.06, 0.08], "a · Inputs change")
    c6 = D["estCI"]["C6"]
    a.annotate("0.019", (c6["IDM_calibrated_AC"]["mean"], 3 + offs[0]), xytext=(10, 0), textcoords="offset points", va="center", color=BLUE, fontsize=14, **SEMI)
    a.annotate("0.074", (c6["ATC_style"]["mean"], 3 + offs[1]), xytext=(-6, 12), textcoords="offset points", ha="right", va="center", color=ORANGE, fontsize=14, **SEMI)

    b = f.add_subplot(gs[1])
    dotpanel(b, [("C3", "flip"), ("C4", "gradual"), ("C5", "recurrent")], (0.1, 0.33), [0.1, 0.2, 0.3], "b · Only labels change")
    b.text(0.1, 2.75, "all four overlap: no estimator wins", color=ZONE_T, fontsize=14, va="center")
    b.set_ylim(3.0, -0.55)

    c = f.add_subplot(gs[2])
    # forest plot of differences: IDM-Viz minus the base paper's style counterpart, 95% paired-bootstrap CI
    rows = [("DriftLens-style detector", "C6 onset detection", 46.7, 30.0, 63.3, "+46.7 pp"),
            ("PHT-style refitting", "C3 post-onset accuracy", -0.02, -0.11, 0.07, f"{MINUS}0.02 pp, n.s.")]
    for k, (n, m, v, lo, hi, lab) in enumerate(rows):
        i = k * 1.3
        c.plot([lo, hi], [i, i], color=BLUE, lw=2.4, solid_capstyle="round", zorder=3)
        c.plot(v, i, "o", ms=9, color=BLUE, mec="white", mew=0.8, zorder=4)
        c.text(2.5, i - 0.36, n, fontsize=14, va="center", **SEMI)
        c.text(hi + 2.5 if k else v, i + (0 if k else 0.36), lab, color=BLUE, fontsize=14, ha="left" if k else "center", va="center", **SEMI)
    c.axvline(0, color=INK, lw=1.1, ls=(0, (4, 3)), zorder=2)
    c.text(2.5, 2.55, "DDE: not comparable at\nour monitoring budget", color=MUTED, fontsize=14, va="center")
    c.set_yticks([])
    c.set_ylim(3.05, -0.75)
    c.set_xlim(-6, 72)
    c.set_xticks([0, 20, 40, 60])
    clean_x(c, "IDM-Viz minus base-style (pp)")
    c.set_title("c · vs base-paper style", loc="left", fontsize=16, pad=8, **MED)

    handles = [Line2D([], [], marker=mk, ls="-", lw=2, color=col, ms=ms, mec="white", label=lab) for _, lab, col, mk, ms in METH]
    f.legend(handles=handles, loc="upper left", bbox_to_anchor=(0.0, 1.01), ncol=4, handlelength=1.6, columnspacing=1.4)
    f.text(0.995, 0.955, "faint dots = 30 seeds · line = 95% CI", ha="right", va="center", color=MUTED, fontsize=14)
    save(f, "r1_main")


# ================================================================ R2: evidence heatmap + seasonality forest
def r2_heatmap():
    f = fig(7.35, 3.82)
    ax = f.add_axes([0.01, 0.02, 0.98, 0.8])
    cols = [(0, "Input\nalarm", "sig"), (2, "Concern\nrecall", "sig"), (3, "Interval\ncoverage", "sig"), (1, "Harm\nrate", "bad"), (4, "Est.\nMAE", "bad")]
    blues = matplotlib.colors.LinearSegmentedColormap.from_list("b", ["#F7F8FF", "#C9D5FF", BLUE])
    greys = matplotlib.colors.LinearSegmentedColormap.from_list("g", ["#F7F6FB", "#C6C5D6", SLATE])
    desc = {"C0": "none", "C1": "unused shift", "C2": "used shift", "C3": "label flip", "C4": "gradual flip", "C5": "recurrent flip", "C6": "correlation",
            "X0": "none", "X1": "unused shift", "X2": "used shift", "X3": "concept flip", "X4": "label noise"}
    ys = [i + (0.35 if i >= 7 else 0) for i in range(12)]
    for i, code in enumerate(D["rows"]):
        y = ys[i]
        for j, (src, _, kind) in enumerate(cols):
            cell = D["heatmap"][i][src]
            t = max(0.0, min(1.0, cell["m"]))
            x = j + (0.2 if j >= 3 else 0)
            col = (blues if kind == "sig" else greys)(t)
            ax.add_patch(FancyBboxPatch((x + 0.04, y + 0.06), 0.92, 0.88, boxstyle="round,pad=0,rounding_size=0.12", fc=col, ec="none"))
            ax.text(x + 0.5, y + 0.5, fmt(cell["v"], 2), ha="center", va="center", fontsize=14, color=text_on(col))
        flip = 3 <= i <= 5
        ax.text(-1.95, y + 0.5, code, ha="left", va="center", fontsize=14, color=ZONE_T if flip else INK, **SEMI)
        ax.text(-1.45, y + 0.5, desc[code], ha="left", va="center", fontsize=14, color=ZONE_T if flip else INK)
    # outline the label-flip rows
    ax.add_patch(FancyBboxPatch((-2.0, ys[3] + 0.02), 7.25, 2.96, boxstyle="round,pad=0,rounding_size=0.15", fc="none", ec=INK, lw=1.6, clip_on=False))
    for j, (_, h, kind) in enumerate(cols):
        x = j + (0.2 if j >= 3 else 0)
        ax.text(x + 0.5, -0.35, h, ha="center", va="bottom", fontsize=14, linespacing=0.95, **MED)
        ax.plot([x + 0.12, x + 0.88], [-0.18, -0.18], color=BLUE if kind == "sig" else SLATE, lw=3, solid_capstyle="round", clip_on=False)
    ax.set_xlim(-2.05, 5.25)
    ax.set_ylim(ys[-1] + 1.0, -0.2)
    ax.axis("off")
    save(f, "r2_heatmap")

    # seasonality: forest plots of differences vs the matched stationary stream (paper Table "seasonal")
    g = fig(4.05, 2.2)
    rows = [("Linear", 0.744, 0.726, 0.761, -0.25, -0.98, 0.50), ("XOR", 0.768, 0.759, 0.776, 0.01, -0.47, 0.42), ("5-region", 0.764, 0.746, 0.780, -0.08, -1.62, 1.37)]
    a1 = g.add_axes([0.25, 0.2, 0.35, 0.36])
    a2 = g.add_axes([0.66, 0.2, 0.31, 0.36])
    for i, r in enumerate(rows):
        a1.plot([r[2], r[3]], [i, i], color=BLUE, lw=2.4, solid_capstyle="round")
        a1.plot(r[1], i, "o", color=BLUE, ms=7, mec="white")
        a2.plot([r[5], r[6]], [i, i], color=SLATE, lw=2.4, solid_capstyle="round")
        a2.plot(r[4], i, "D", color=SLATE, ms=6, mec="white")
    a1.set_yticks(range(3), [r[0] for r in rows])
    a2.set_yticks([])
    for a, lim, ticks, t, col in [(a1, (0, 1), [0, 0.5, 1], "Δ alarm rate", BLUE), (a2, (-2, 2), [-1, 0, 1], "Δ accuracy", SLATE)]:
        a.set_ylim(2.5, -0.5)
        a.set_xlim(*lim)
        a.set_xticks(ticks, [("0.5" if x == 0.5 else str(x).replace("-", MINUS)) for x in ticks])
        a.axvline(0, color=INK, lw=1, ls=(0, (3, 3)))
        clean_x(a)
        a.set_title(t, fontsize=14, loc="center", pad=6, color=col, **MED)
    g.text(0.015, 0.96, "Harmless seasonality still alarms", fontsize=16, va="top", **MED)
    g.text(0.015, 0.83, "95% CI vs stationary; accuracy ×10⁻⁴", fontsize=14, va="top", color=MUTED)
    save(g, "r2_seasonal")


# ================================================================ R3: silent failure (base + click overlay)
def r3_failure():
    W, H = 8.25, 3.8
    box = [0.085, 0.17, 0.89, 0.72]
    x = np.arange(1, 25)
    est = np.array([r["est"] for r in D["condFail"]])
    lo = np.array([r["lo"] for r in D["band"]]); hi = np.array([r["hi"] for r in D["band"]])

    def frame(ax):
        ax.set_xlim(0.6, 24.4); ax.set_ylim(0.18, 0.92)
        ax.set_xticks([1, 5, 9, 13, 17, 21, 24])
        ax.set_yticks([0.2, 0.4, 0.6, 0.8], ["0.2", "0.4", "0.6", "0.8"])
        ax.grid(axis="y", color=GRID, lw=0.8); ax.set_axisbelow(True)
        ax.spines["bottom"].set_color(INK)
        ax.set_xlabel("Batch (500 rows each); lines = mean of 30 seeds")

    f = fig(W, H); ax = f.add_axes(box); frame(ax)
    ax.axvspan(8.5, 24.4, color=ZONE, lw=0, zorder=0)
    ax.text(9.0, 0.8, "label rule flipped at batch 9", color=ZONE_T, fontsize=14, va="center")
    ax.fill_between(x, lo, hi, color=BLUE, alpha=0.18, lw=0, zorder=2)
    ax.plot(x, est, color=BLUE, lw=3, zorder=5, solid_capstyle="round")
    ax.text(1, 0.875, "IDM-Viz estimate + its 95% interval", color=BLUE, fontsize=14, va="center", **SEMI)
    f.text(0.012, 0.955, "Batch accuracy (fraction correct)", fontsize=14, color=INK, **MED)
    save(f, "r3_base")

    g = fig(W, H); ax = g.add_axes(box); ax.set_xlim(0.6, 24.4); ax.set_ylim(0.18, 0.92); ax.axis("off")
    for c in ["C3", "C4", "C5"]:
        sb = D["seedBand"][c]
        ax.fill_between(x, [r["lo"] for r in sb], [r["hi"] for r in sb], color=SLATE, alpha=0.16, lw=0, zorder=2)
    styles = {"c3": ("-", 2.8), "c4": ((0, (5, 3)), 2.2), "c5": ((0, (1, 2)), 2.6)}
    for key, (ls, lw) in styles.items():
        ax.plot(x, [r[key] for r in D["condFail"]], color=INK, ls=ls, lw=lw, zorder=4, dash_capstyle="round")
    ax.text(18.6, 0.36, "C3 · C4 reality", fontsize=14, **SEMI)
    ax.text(10.9, 0.53, "C4 gradual", fontsize=14)
    ax.text(17.4, 0.645, "C5 restored", fontsize=14)
    g.text(0.985, 0.955, "grey bands = middle 95% of the 30 seeds", fontsize=14, color=MUTED, ha="right")
    save(g, "r3_overlay")


# ================================================================ R4: localization (RQ2)
def r4_local():
    f = fig(8.25, 3.8)
    ax = f.add_axes([0.4, 0.16, 0.57, 0.82])
    rows = [("Top-1 feature · unused shift (C1)", 1.0, None, None, "1.0", None), ("Top-1 feature · used shift (C2)", 0.988, None, None, "0.988", None),
            ("Top-3 recall · C1", 1.0, None, None, "1.0", None), ("Top-3 recall · C2", 0.994, None, None, "0.994", None),
            ("Correlated pair named (5-region)", 0.991, None, None, "0.991", None), ("Dependence alarm (5-region)", 0.955, 0.937, 0.970, "0.955", None),
            ("Cluster recall of changed region", 0.216, 0.207, 0.225, "0.216", 0.2), ("Cluster–region agreement (ARI)", 0.088, 0.080, 0.097, "0.088", 0.0)]
    ys = [i + (1.0 if i >= 6 else 0) for i in range(len(rows))]
    for (lab, v, lo, hi, s, ref), y in zip(rows, ys):
        bad = ref is not None
        col = SLATE if bad else BLUE
        if lo is not None:
            ax.plot([lo, hi], [y, y], color=col, lw=3, solid_capstyle="round", zorder=3)
        if ref is not None:
            ax.plot([ref, ref], [y - 0.32, y + 0.32], color=GREY, lw=2.6, zorder=3, solid_capstyle="round")
        ax.plot(v, y, "o" if not bad else "D", ms=9 if not bad else 7.5, color=col, mec="white", mew=0.8, zorder=4)
        ax.text(v - 0.03 if v > 0.6 else v + 0.035, y, s, ha="right" if v > 0.6 else "left", va="center", color=col, fontsize=14, **SEMI)
    ax.set_yticks(ys, [r[0] for r in rows])
    for t, y in zip(ax.get_yticklabels(), ys):
        if y >= 6:
            t.set_color(ZONE_T)
    ax.set_ylim(ys[-1] + 0.6, -1.3)
    ax.set_xlim(0, 1.04)
    ax.set_xticks([0, 0.25, 0.5, 0.75, 1], ["0", "0.25", "0.5", "0.75", "1"])
    clean_x(ax, "Score (0–1, 1 = perfect; higher is better)")
    tr = ax.get_yaxis_transform()
    ax.text(-0.6, -0.95, "FEATURE EVIDENCE", transform=tr, fontsize=14, color=BLUE, va="center", **SEMI)
    ax.text(-0.6, 6.05, "CLUSTER EVIDENCE", transform=tr, fontsize=14, color=ZONE_T, va="center", **SEMI)
    ax.text(0.02, 6.05, "grey tick = chance (20% share; ARI 0)", fontsize=14, color=MUTED, va="center")
    save(f, "r4_local")


# ================================================================ R5: ablation (sorted by damage) + cost
def r5_ablation():
    f = fig(8.25, 3.8)
    ax = f.add_axes([0.3, 0.17, 0.33, 0.7])
    # (component, metric, relative damage %, CI lo, CI hi, before -> after printed from the paper)
    rows = [
        ("PCA tests", "C6 detection", 50.0, None, None, "8/30 → 4/30"),
        ("Dependence statistic", "C6 detection", 46.7, 30.0, 63.3, "100% → 53.3%"),
        ("Monitor features", "forecast Brier", (0.2307 / 0.1663 - 1) * 100, 0.0603 / 0.1663 * 100, 0.0674 / 0.1663 * 100, "0.166 → 0.231"),
        ("Isotonic map (tree)", "MAE", (0.1339 / 0.1050 - 1) * 100, None, None, "0.105 → 0.134"),
        ("Released labels", "forecast Brier", (0.1663 / 0.1494 - 1) * 100, 0.0160 / 0.1494 * 100, 0.0179 / 0.1494 * 100, "0.149 → 0.166"),
        ("Isotonic map (logistic)", "MAE", (0.1134 / 0.1142 - 1) * 100, None, None, "0.1142 → 0.1134"),
    ]
    for i, (n, m, v, lo, hi, lab) in enumerate(rows):
        ax.barh(i, v, height=0.56, color=BLUE if v > 0 else GREY, zorder=3)
        if lo is not None:
            ax.plot([lo, hi], [i, i], color=INK, lw=1.6, zorder=4)
            ax.plot([lo, lo], [i - 0.12, i + 0.12], color=INK, lw=1.6, zorder=4)
            ax.plot([hi, hi], [i - 0.12, i + 0.12], color=INK, lw=1.6, zorder=4)
        tr = ax.get_yaxis_transform()
        ax.text(1.04, i, m, transform=tr, va="center", fontsize=14, color=MUTED)
        ax.text(1.54, i, lab, transform=tr, va="center", fontsize=14, **MED)
    ax.set_yticks(range(len(rows)), [r[0] for r in rows])
    ax.set_ylim(len(rows) - 0.45, -0.55)
    ax.set_xlim(-5, 70)
    ax.axvline(0, color=INK, lw=1)
    ax.set_xticks([0, 20, 40, 60], ["0%", "20%", "40%", "60%"])
    clean_x(ax, "% worse without it")
    f.text(0.012, 0.955, "Component removed (sorted by damage)", fontsize=14, **MED)
    f.text(0.643, 0.955, "its metric: with → without", fontsize=14, color=MUTED)
    f.text(0.643, 0.035, "whiskers: 95% CI where reported", fontsize=14, color=MUTED)
    save(f, "r5_ablation")

    g = fig(3.15, 2.3)
    ax = g.add_axes([0.08, 0.2, 0.88, 0.62])
    vals = [0.83, 2.37]
    ax.bar([0, 1], vals, width=0.55, color=[ORANGE, BLUE], zorder=3)
    for x, v in zip([0, 1], vals):
        ax.text(x, v + 0.08, f"{v:.2f}", ha="center", va="bottom", fontsize=14, **SEMI)
    ax.set_ylim(0, 2.95); ax.set_yticks([])
    ax.set_xticks([0, 1], ["KS/PCA", "+ dependence"], color=MUTED)
    ax.spines["bottom"].set_color(INK)
    g.text(0.02, 0.93, "stationary alarms / 24 batches", fontsize=14, color=MUTED)
    save(g, "r5_cost")


# ================================================================ R2 (v4): alarm rate vs harm rate, one point per condition
def r2_scatter():
    # Relationship between two variables -> scatter. The dashed diagonal is where points would sit if
    # input alarms tracked harm; the two off-diagonal corners are false alarms and silent harm.
    f = fig(7.35, 3.82)
    ax = f.add_axes([0.13, 0.16, 0.84, 0.68])
    rows = D["rows"]
    kind = {"C0": "none", "X0": "none", "C1": "in", "C2": "in", "C6": "in", "X1": "in", "X2": "in",
            "C3": "lab", "C4": "lab", "C5": "lab", "X3": "lab", "X4": "lab"}
    sty = {"in": (BLUE, "o", 10), "lab": (SLATE, "D", 8.5), "none": (GREY, "s", 8.5)}
    ax.plot([0, 1], [0, 1], color=MUTED, lw=1.2, ls=(0, (4, 3)), zorder=1)
    ax.text(0.83, 0.76, "if alarms\ntracked harm", color=MUTED, fontsize=14, ha="left", va="top")
    ax.add_patch(Rectangle((0, 0.5), 0.5, 0.55, color="#EEF2FF", lw=0, zorder=0))
    ax.add_patch(Rectangle((0.5, -0.05), 0.55, 0.5, color=ZONE, lw=0, zorder=0))
    for i, code in enumerate(rows):
        alarm, harm = D["heatmap"][i][0]["v"], D["heatmap"][i][1]["v"]
        col, mk, ms = sty[kind[code]]
        ax.plot(harm, alarm, marker=mk, ms=ms, color=col, mec="white", mew=1, ls="", zorder=4)
    ax.text(0.04, 0.9, "C1 · C2 · X1 · X2: alarms, almost no harm", fontsize=14, color=BLUE, va="center", **SEMI)
    ax.text(0.97, 0.33, "C3 · C4 · C5: harm, alarms\nonly at the 5% false-alarm rate", fontsize=14, color=SLATE, ha="right", va="center", **SEMI)
    ax.text(0.597, 0.125, "C6", fontsize=14, color=BLUE, ha="left", va="center")
    ax.text(0.03, 0.21, "C0 · X0\nX3 · X4", fontsize=14, color=MUTED, va="center", linespacing=1.0)
    ax.set_xlim(-0.02, 1.0); ax.set_ylim(-0.04, 1.06)
    ax.set_xticks([0, 0.25, 0.5, 0.75, 1], ["0", "0.25", "0.5", "0.75", "1"])
    ax.set_yticks([0, 0.25, 0.5, 0.75, 1], ["0", "0.25", "0.5", "0.75", "1"]); ax.tick_params(axis="y", colors=MUTED)
    ax.grid(color=GRID, lw=0.8); ax.set_axisbelow(True); ax.spines["bottom"].set_color(INK)
    ax.set_xlabel("Harm rate (share of batches that were harmful)")
    ax.set_ylabel("Input-alarm rate", labelpad=6)
    handles = [Line2D([], [], marker="o", ls="", ms=9, color=BLUE, mec="white", label="inputs change"),
               Line2D([], [], marker="D", ls="", ms=8, color=SLATE, mec="white", label="only labels change"),
               Line2D([], [], marker="s", ls="", ms=8, color=GREY, mec="white", label="nothing changes")]
    f.legend(handles=handles, loc="upper right", bbox_to_anchor=(1.0, 1.01), ncol=3, columnspacing=1.0, handletextpad=0.3)
    save(f, "r2_scatter")


# ================================================================ R5 (v4): ablation by removal, in each metric's own units
def r5_remove():
    # Dumbbell per removed component (dot chart): filled = with it (full IDM-Viz), ring = without it,
    # grouped by the metric it serves, sorted by drop within each group. No rescaling across metrics.
    f = fig(6.95, 3.8)
    W, H = 6.95, 3.8
    groups = [
        ("Detection · C6 onset detected (% of seeds)", (0, 105), [0, 50, 100], lambda t: f"{t}%", [
            ("Dependence statistic", 100.0, 53.3, (36.7, 70.0), "100% → 53.3%"),
            ("PCA tests", 26.7, 13.3, None, "8/30 → 4/30")]),
        ("Forecasting · Brier score (lower = better)", (0.14, 0.245), [0.15, 0.20], lambda t: f"{t:.2f}", [
            ("Monitor features", 0.1663, 0.2307, (0.1663 + 0.0603, 0.1663 + 0.0674), "0.166 → 0.231"),
            ("Released labels", 0.1494, 0.1663, (0.1494 + 0.0160, 0.1494 + 0.0179), "0.149 → 0.166")]),
        ("Estimation · pooled MAE (lower = better)", (0.098, 0.142), [0.10, 0.12, 0.14], lambda t: f"{t:.2f}", [
            ("Isotonic map · tree", 0.1050, 0.1339, None, "0.105 → 0.134"),
            ("Isotonic map · logistic", 0.1142, 0.1134, None, "0.1142 → 0.1134")]),
    ]
    for gi, (title, xlim, ticks, tf, rows) in enumerate(groups):
        g0 = 0.36 + gi * 1.15                        # top of this group's band (inches from the top)
        f.text(0.012, 1 - (g0 + 0.14) / H, title, fontsize=14, va="center", **SEMI)
        ax = f.add_axes([2.3 / W, 1 - (g0 + 0.8) / H, 2.55 / W, 0.5 / H])
        for k, (name, w, wo, ci, lab) in enumerate(rows):
            ax.annotate("", xy=(wo, k), xytext=(w, k), arrowprops=dict(arrowstyle="-|>", color=GREY, lw=1.6, shrinkA=6, shrinkB=7, mutation_scale=12))
            if ci:
                ax.plot(ci, [k, k], color=INK, lw=1.4, zorder=3)
                for c in ci:
                    ax.plot([c, c], [k - 0.18, k + 0.18], color=INK, lw=1.4, zorder=3)
            ax.plot(w, k, "o", ms=9, color=BLUE, mec="white", mew=1, zorder=4)
            ax.plot(wo, k, "o", ms=9, mfc="white", mec=INK, mew=2, zorder=5)
            ax.text(-0.03, k, name, transform=ax.get_yaxis_transform(), ha="right", va="center", fontsize=14)
            ax.text(1.03, k, lab, transform=ax.get_yaxis_transform(), ha="left", va="center", fontsize=14, **MED)
        ax.set_ylim(1.45, -0.45); ax.set_yticks([])
        ax.tick_params(axis="x", pad=3)
        ax.set_xlim(*xlim); ax.set_xticks(ticks, [tf(t) for t in ticks])
        ax.grid(axis="x", color=GRID, lw=0.8); ax.set_axisbelow(True)
        ax.spines["bottom"].set_color(INK)
    handles = [Line2D([], [], marker="o", ls="", ms=9, color=BLUE, mec="white", label="with it (full IDM-Viz)"),
               Line2D([], [], marker="o", ls="", ms=9, mfc="white", mec=INK, mew=2, label="without it"),
               Line2D([], [], color=INK, lw=1.4, label="95% CI")]
    f.legend(handles=handles, loc="upper right", bbox_to_anchor=(1.0, 1.01), ncol=3, columnspacing=1.0, handletextpad=0.3)
    save(f, "r5_remove")


def r5_replace_small():
    f = fig(4.6, 2.55)
    ax = f.add_axes([0.15, 0.24, 0.8, 0.58])
    R = {d["label"]: d for d in D["ablRules"]}
    pts = [("Calibrated interval", "IDM-Viz interval", BLUE, "o", 10, (7, 0), "left"),
           ("Point rule", "point rule", BLUE_L, "o", 10, (-8, 0), "right"),
           ("ATC-style", "ATC-style", ORANGE, "s", 9, (-8, -2), "right"),
           ("Raw interval", "raw", SLATE, "D", 7.5, (7, 0), "left"),
           ("KS/PCA alarm", "input alarm", GREY, "^", 9, (7, 0), "left")]
    for key, lab, col, mk, ms, off, ha in pts:
        d = R[key]
        ax.plot(d["x"], d["y"], marker=mk, ms=ms, color=col, mec="white", mew=1, ls="", zorder=4)
        ax.annotate(lab, (d["x"], d["y"]), xytext=off, textcoords="offset points", ha=ha, va="center", fontsize=14,
                    color=BLUE if key == "Calibrated interval" else INK, **(SEMI if key == "Calibrated interval" else {}))
    ax.set_xlim(-4, 92); ax.set_ylim(0, 112)
    ax.set_xticks([0, 30, 60, 90]); ax.set_yticks([0, 50, 100], ["0%", "50%", "100%"]); ax.tick_params(axis="y", colors=MUTED)
    ax.grid(color=GRID, lw=0.8); ax.set_axisbelow(True); ax.spines["bottom"].set_color(INK)
    ax.set_xlabel("false flags on C6 (of 306)")
    f.text(0.02, 0.92, "Replace · harmful batches flagged", fontsize=14, **SEMI)
    save(f, "r5_replace")


# ================================================================ R5b: ablation by replacement and modification
def r5b_replace_modify():
    # (a) replacements of the harm rule / estimator on C6: recall vs false flags (scatter: two linked metrics)
    f = fig(5.85, 3.8)
    ax = f.add_axes([0.15, 0.19, 0.8, 0.66])
    R = {d["label"]: d for d in D["ablRules"]}
    pts = [("Calibrated interval", "IDM-Viz interval rule", BLUE, "o", 11, (6, 8)),
           ("Point rule", "point rule (replace interval)", BLUE_L, "o", 11, (-8, 10)),
           ("ATC-style", "ATC-style estimator (replace AC)", ORANGE, "s", 10, (-10, -34)),
           ("Raw interval", "raw confidence (drop calibration)", SLATE, "D", 8, (8, 4)),
           ("KS/PCA alarm", "input alarm as harm proxy", GREY, "^", 10, (8, -4))]
    for key, lab, col, mk, ms, (dx, dy) in pts:
        d = R[key]
        ax.plot(d["x"], d["y"], marker=mk, ms=ms, color=col, mec="white", mew=1, ls="", zorder=4)
        ha = "right" if dx < 0 else "left"
        ax.annotate(lab, (d["x"], d["y"]), xytext=(dx, dy), textcoords="offset points", ha=ha, va="center", fontsize=14,
                    color=INK if key != "Calibrated interval" else BLUE, **(SEMI if key == "Calibrated interval" else {}))
    ax.set_xlim(-4, 92); ax.set_ylim(0, 108)
    ax.set_xticks([0, 30, 60, 90]); ax.set_yticks([0, 50, 100], ["0%", "50%", "100%"])
    ax.tick_params(axis="y", colors=MUTED)
    ax.grid(color=GRID, lw=0.8); ax.set_axisbelow(True); ax.spines["bottom"].set_color(INK)
    ax.set_xlabel("False flags on C6 (of 306 non-harmful batches)")
    f.text(0.02, 0.95, "a · Replace a component (harm rules on C6)", fontsize=15, **MED)
    f.text(0.02, 0.87, "harmful batches flagged (%)", fontsize=14, color=MUTED)
    save(f, "r5b_replace")

    # (b) modifications of the update policy: forest plot of accuracy differences (pp) with 95% CIs
    g = fig(5.85, 3.8)
    ax = g.add_axes([0.06, 0.19, 0.9, 0.62])
    rows = [("Frozen → cumulative refit", "C3, delay 0, vs frozen", 0.02, -0.07, 0.11, "+0.02 pp, n.s.", GREY),
            ("Global → region-local refit", "apparent gain vs frozen", 12.45, 10.95, 13.96, "+12.45 pp (apparent)", SLATE),
            ("Local − global, matched clocks", "same update clocks and windows", -0.08, -0.11, -0.05, f"{MINUS}0.08 pp", BLUE)]
    for k, (n, sub, v, lo, hi, lab, col) in enumerate(rows):
        y = k * 1.15
        ax.plot([lo, hi], [y, y], color=col, lw=3, solid_capstyle="round", zorder=3)
        ax.plot(v, y, "o", ms=10, color=col, mec="white", mew=1, zorder=4)
        ax.text(-1.6, y - 0.42, n, fontsize=14, va="center", **SEMI)
        ax.text(hi + 0.5 if k != 1 else lo - 0.5, y + 0.02, lab, fontsize=14, va="center", ha="left" if k != 1 else "right", color=col, **SEMI)
    ax.axvline(0, color=INK, lw=1.1, ls=(0, (4, 3)))
    ax.set_xlim(-2, 15); ax.set_ylim(2.75, -0.85)
    ax.set_yticks([]); ax.set_xticks([0, 5, 10, 15])
    clean_x(ax, "Post-onset accuracy difference (percentage points)")
    g.text(0.02, 0.95, "b · Modify the update policy (95% CI)", fontsize=15, **MED)
    save(g, "r5b_modify")


# ================================================================ R6: real data small multiples
def r6_real():
    f = fig(11.85, 3.78)
    gs = f.add_gridspec(1, 4, left=0.075, right=0.99, bottom=0.2, top=0.7, wspace=0.12, width_ratios=[1, 1, 1, 1.15])
    U = D["uci"]; xs = [r["batch"] for r in U]
    panels = [("d0", "UCI · delay 0", "MAE 0.545 → 0.169"), ("d1", "UCI · delay 1", "MAE → 0.227"), ("d2", "UCI · delay 2", "MAE → 0.283")]
    for k, (key, t, m) in enumerate(panels):
        ax = f.add_subplot(gs[k])
        ax.plot(xs, [r["frozen"] for r in U], color=GREY, lw=2.2, ls=(0, (5, 3)))
        ax.plot(xs, [r[key] for r in U], color=BLUE, lw=2.8)
        ax.plot(xs, [r["acc"] for r in U], color=INK, lw=2.6, marker="o", ms=4.5)
        ax.set_ylim(0, 1.05); ax.set_xlim(1.6, 10.4)
        ax.set_xticks([2, 6, 10]); ax.set_yticks([0, 0.5, 1.0], ["0", "0.5", "1.0"] if k == 0 else [])
        ax.grid(axis="y", color=GRID, lw=0.8); ax.spines["bottom"].set_color(INK)
        ax.set_title(t, loc="left", fontsize=15, pad=24, **MED)
        ax.text(0, 1.04, m, transform=ax.transAxes, color=BLUE, fontsize=14, **SEMI)
        if k == 1:
            ax.set_xlabel("acquisition cohort")
        if k == 0:
            ax.set_ylabel("accuracy (0–1)", labelpad=4)
    E = D["elec2"]; ex = [r["batch"] for r in E]
    ax = f.add_subplot(gs[3])
    ax.fill_between(ex, [r["lo"] for r in E], [r["hi"] for r in E], color=GREY, alpha=0.3, lw=0)
    ax.plot(ex, [r["est"] for r in E], color=GREY, lw=2, ls=(0, (5, 3)))
    ax.plot(ex, [r["acc"] for r in E], color=INK, lw=1.6)
    ax.set_ylim(0, 1.05); ax.set_xlim(0, 56); ax.set_xticks([1, 28, 55]); ax.set_yticks([0, 0.5, 1.0], [])
    ax.grid(axis="y", color=GRID, lw=0.8); ax.spines["bottom"].set_color(INK)
    ax.set_title("ELEC2 · frozen estimate", loc="left", fontsize=15, pad=24, **MED)
    ax.text(0, 1.04, "error 0.059; recal. 0.063", transform=ax.transAxes, color=ZONE_T, fontsize=14, **SEMI)
    ax.set_xlabel("batch; grey band = 95% interval")
    handles = [Line2D([], [], color=INK, lw=2.6, marker="o", ms=4.5, label="real accuracy"), Line2D([], [], color=GREY, lw=2.2, ls=(0, (5, 3)), label="frozen estimate"),
               Line2D([], [], color=BLUE, lw=2.8, label="recalibrated on released labels")]
    f.legend(handles=handles, loc="upper left", bbox_to_anchor=(0.0, 1.02), ncol=3, handlelength=2.2, columnspacing=1.8)
    save(f, "r6_real")


# ================================================================ R7: forecasting (Brier bars + AUC dumbbell)
def r7_forecast():
    f = fig(5.2, 3.8)
    ax = f.add_axes([0.13, 0.25, 0.85, 0.62])
    bars = [(0, 0.231, GREY), (1, 0.166, BLUE), (2, 0.149, BLUE_L), (3.5, 0.238, GREY), (4.5, 0.188, BLUE)]
    for x, v, c in bars:
        ax.bar(x, v, width=0.8, color=c, zorder=3)
        ax.text(x, v + 0.006, f"{v:.3f}", ha="center", va="bottom", fontsize=14, **SEMI)
    ax.set_ylim(0, 0.27); ax.set_yticks([0, 0.1, 0.2], ["0", "0.1", "0.2"])
    ax.tick_params(axis="y", colors=MUTED)
    ax.grid(axis="y", color=GRID, lw=0.8); ax.set_axisbelow(True); ax.spines["bottom"].set_color(INK)
    ax.set_xticks([1, 4], ["7 known laws", "held-out law"], color=INK, fontsize=14)
    ax.set_xlim(-0.6, 5.1)
    f.text(0.02, 0.95, "Brier score (lower = better)", fontsize=14, **MED)
    handles = [Rectangle((0, 0), 1, 1, color=c, label=l) for c, l in [(GREY, "time only"), (BLUE, "+ monitor"), (BLUE_L, "+ released")]]
    f.legend(handles=handles, loc="lower center", bbox_to_anchor=(0.55, -0.01), ncol=3, handlelength=0.9, columnspacing=1.0, handletextpad=0.4)
    save(f, "r7_brier")

    W, H = 6.25, 3.8
    box = [0.33, 0.17, 0.63, 0.66]
    F = D["forecast"]
    names = {"Prevalence": "Prevalence", "Concern": "Concern now (κ)", "Time": "Time only", "Monitor": "+ monitor features", "Released": "+ released labels"}

    def frame(ax):
        ax.set_xlim(0.38, 1.0); ax.set_ylim(len(F) - 0.4, -0.6)
        ax.set_yticks(range(len(F)), [names[r["model"]] for r in F])
        ax.set_xticks([0.4, 0.6, 0.8, 1.0], ["0.4", "0.6", "0.8", "1.0"])
        clean_x(ax, "ROC AUC, harm in the next 5 batches")
        ax.axvline(0.5, color=INK, lw=1.1, ls=(0, (4, 3)))
        ax.spines["bottom"].set_color(INK)

    g = fig(W, H); ax = g.add_axes(box); frame(ax)
    ti = [r["model"] for r in F].index("Time")
    ax.axhspan(ti - 0.42, ti + 0.42, color="#E3EAFF", zorder=0, lw=0)
    for i, r in enumerate(F):
        ax.plot(r["knownAUC"], i, "o", ms=10, color=INK, zorder=4)
    handles = [Line2D([], [], marker="o", ls="", ms=9, color=INK, label="7 known laws"), Line2D([], [], marker="o", ls="", ms=9, mfc="white", mec=INK, mew=2, label="held-out law"),
               Line2D([], [], color=INK, ls=(0, (4, 3)), label="chance")]
    g.legend(handles=handles, loc="upper left", bbox_to_anchor=(0.0, 1.0), ncol=3, columnspacing=1.2, handletextpad=0.4)
    save(g, "r7_auc_base")

    h = fig(W, H); ax = h.add_axes(box); ax.set_xlim(0.38, 1.0); ax.set_ylim(len(F) - 0.4, -0.6); ax.axis("off")
    ti = [r["model"] for r in F].index("Time")
    for i, r in enumerate(F):
        if abs(r["knownAUC"] - r["unseenAUC"]) > 0.01:
            ax.plot([r["knownAUC"], r["unseenAUC"]], [i, i], color=GREY, lw=2.6, zorder=2)
        ax.plot(r["unseenAUC"], i, "o", ms=10, mfc="white", mec=INK, mew=2.2, zorder=5)
    t = F[ti]; c = F[[r["model"] for r in F].index("Concern")]
    ax.text(t["unseenAUC"], ti - 0.38, "0.875", ha="center", va="bottom", fontsize=14, **SEMI)
    ax.text(c["unseenAUC"], 1.38, "0.465", ha="center", va="center", fontsize=14, **SEMI)
    save(h, "r7_auc_overlay")


if __name__ == "__main__":
    print("rendering charts ->", OUT)
    problem_bars(); r1_main(); r2_heatmap(); r2_scatter(); r3_failure(); r4_local(); r5_ablation(); r5_remove(); r5_replace_small(); r5b_replace_modify(); r6_real(); r7_forecast()
