"""Derive website data files from the applicant's public repositories.

Every output is computed from files in subhashchandra001/tb4_risk_aware_slam
(commit 17c1354) and subhashchandra001/roboagent-guard (commit 2856324).
Nothing is synthesised: values are downsampled/resampled only.
"""
import csv, json, glob, os, sys
from collections import defaultdict
import numpy as np
from sklearn.metrics import roc_curve, precision_recall_curve, roc_auc_score, average_precision_score

TB4 = os.environ.get("TB4_DATA", "../tb4_risk_aware_slam/data")
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

def dump(name, obj):
    with open(os.path.join(OUT, name), "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    print(name, os.path.getsize(os.path.join(OUT, name)))

def r(x, n=4):
    return None if x is None else round(float(x), n)

# 1. Section 14 disturbance RMS traces (hero signal)
def topic_series(path, topic, tcol="t_sec"):
    t, v = [], []
    for row in csv.DictReader(open(path)):
        if row["topic"] == topic:
            t.append(float(row[tcol])); v.append(float(row["value"]))
    return np.array(t), np.array(v)

sig = {}
for cond in ["smooth_reference_disturbance", "uneven_disturbance"]:
    p = f"{TB4}/processed/section14/{cond}_square_4x4_run1_disturbance_samples.csv"
    t, v = topic_series(p, "/disturbance/rms")
    o = np.argsort(t); t, v = t[o], v[o]
    # 0.1 s bins, keep max (peaks are the phenomenon of interest) — documented
    bins = np.floor(t / 0.1).astype(int)
    out_t, out_v = [], []
    for b in np.unique(bins):
        m = bins == b
        out_t.append(round(b * 0.1, 1)); out_v.append(round(float(v[m].max()), 3))
    sig[cond.split("_")[0]] = {"t": out_t, "v": out_v, "source": os.path.relpath(p, TB4), "n_raw": int(len(v))}
dump("signal.json", {"binning": "0.1 s bins, maximum of /disturbance/rms within bin", **sig})

# 2. Section 16 synchronised front-end run (speed 0.15 m/s, run 1)
topics = {"/disturbance/predicted": "dist", "/perception/blur_surrogate": "blur",
          "/slam_monitor/inlier_ratio": "inlier", "/slam_monitor/feature_count": "features",
          "/perception/sharpness": "sharp", "/perception/brightness": "bright"}
runs = {}
for cond in ["smooth_reference", "uneven_disturbance"]:
    p = f"{TB4}/processed/section16/{cond}_frontend_s15_square_4x4_run1_section16_samples.csv"
    series = defaultdict(lambda: ([], []))
    for row in csv.DictReader(open(p)):
        k = topics.get(row["topic"])
        if k:
            series[k][0].append(float(row["t_sec"])); series[k][1].append(float(row["value"]))
    tmax = min(max(s[0]) for s in series.values())
    grid = np.arange(0, tmax, 0.25)
    res = {"t": [round(x, 2) for x in grid]}
    for k, (t, v) in series.items():
        t = np.array(t); v = np.array(v); o = np.argsort(t); t, v = t[o], v[o]
        idx = np.clip(np.searchsorted(t, grid, side="right") - 1, 0, len(t) - 1)  # last value held (zero-order hold)
        res[k] = [round(float(x), 4) for x in v[idx]]
    res["source"] = os.path.relpath(p, TB4)
    runs[cond.split("_")[0]] = res
dump("frontend_run.json", {"resampling": "0.25 s grid, zero-order hold of most recent sample", **runs})

# 3. Section 17 ROC / PR / confusion from the real held-out predictions
y, pr = [], []
for row in csv.DictReader(open(f"{TB4}/processed/section17/section17_test_predictions.csv")):
    y.append(int(row["y_true"])); pr.append(float(row["y_prob"]))
y = np.array(y); pr = np.array(pr)
fpr, tpr, thr = roc_curve(y, pr)
prec, rec, _ = precision_recall_curve(y, pr)
def thin(a, b, n=400):
    idx = np.unique(np.linspace(0, len(a) - 1, n).astype(int))
    return [[r(a[i]), r(b[i])] for i in idx]
conf = []
for th in np.round(np.arange(0, 1.0001, 0.01), 2):
    yp = pr >= th
    conf.append([float(th), int(((yp == 1) & (y == 1)).sum()), int(((yp == 0) & (y == 0)).sum()),
                 int(((yp == 1) & (y == 0)).sum()), int(((yp == 0) & (y == 1)).sum())])
dump("roc.json", {
    "n": int(len(y)), "positives": int(y.sum()),
    "roc_auc": r(roc_auc_score(y, pr), 4), "pr_auc": r(average_precision_score(y, pr), 4),
    "roc": thin(fpr, tpr), "pr": thin(rec, prec),
    "confusion": conf, "confusion_cols": ["threshold", "tp", "tn", "fp", "fn"],
    "source": "processed/section17/section17_test_predictions.csv",
})

# 4. Tables
def read(p): return list(csv.DictReader(open(f"{TB4}/{p}")))
cal = [{k: r(v) for k, v in row.items()} for row in read("tables/section17/section17_calibration_table.csv")]
coef = [{"feature": row["feature"], "coef": r(row["coefficient"])} for row in read("tables/section17/section17_model_coefficients.csv")]
met = read("tables/section17/section17_model_metrics.csv")[0]
s19 = []
for row in read("experiment_logs/section19_final/section19_slam_grouped_summary_strict.csv"):
    s19.append({"env": row["environment"], "mode": row["controller_mode"], "n": int(row["n_runs"]),
                "pose": r(row["avg_pose_count"], 2), "pmin": r(row["min_pose_count"], 0), "pmax": r(row["max_pose_count"], 0),
                "map": r(row["avg_map_count"], 2), "dur": r(row["avg_duration_s"], 1)})
corr = [{"rel": row["relationship"], "r": r(row["pearson_r"])} for row in read("tables/section16/section16_correlation_summary.csv")]
ds = read("tables/section17/section17_dataset_summary.csv")
dump("tables.json", {"calibration": cal, "coefficients": coef,
    "metrics": {k: (r(v) if k not in ("split",) else v) for k, v in met.items()},
    "section19": s19, "correlation": corr, "dataset": ds,
    "sources": ["tables/section17/section17_calibration_table.csv", "tables/section17/section17_model_coefficients.csv",
                "tables/section17/section17_model_metrics.csv",
                "experiment_logs/section19_final/section19_slam_grouped_summary_strict.csv",
                "tables/section16/section16_correlation_summary.csv", "tables/section17/section17_dataset_summary.csv"]})

# 5. RoboAgent Guard recorded outputs (seed 42)
import yaml
G = os.environ.get("GUARD_SCENARIOS", "../roboagent-guard/scenarios")
guard = []
for f in sorted(glob.glob(f"{G}/*.yaml")):
    name = os.path.basename(f)[:-5]
    sc = yaml.safe_load(open(f))
    out = json.load(open(os.path.join(os.environ.get("GUARD_OUT", "guard_outputs"), f"{name}.json")))
    req = sc["request"]
    guard.append({
        "id": name, "description": sc.get("description"), "expected": sc.get("expected_decision"),
        "request": {k: req.get(k) for k in ["caller", "action", "robot_state", "perception", "privacy"]},
        "decision": out["decision"], "risk_score": out["risk_score"], "risk_level": out["risk_level"],
        "slam_risk": r(out["slam_risk_score"], 3), "privacy_risk": r(out["privacy_risk_score"], 3),
        "reasons": out["reasons"], "violations": out["violation_codes"], "constraints": out["constraints"],
        "recommended": out["recommended_action"], "human": out["human_approval_required"],
        "gates": {k: {"decision": v["decision"], "score": r(v["score"], 3), "level": v["level"]} for k, v in out["component_results"].items()},
        "trace_hash": out["trace_hash"], "policy": out["policy_version"],
    })
dump("guard.json", {"seed": 42, "commit": "2856324", "command": "PYTHONPATH=src python scripts/run_demo.py --scenario <id> --seed 42", "scenarios": guard})
