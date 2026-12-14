"""Copy/convert authentic media from the applicant's own public repos into the site.
Writes public/media/* and src/data/assetManifest.json (provenance + permission status)."""
import json, os, shutil, sys
from PIL import Image

SITE = sys.argv[1]
M = os.path.join(SITE, "public", "media"); os.makedirs(M, exist_ok=True)
RES = os.environ.get("RESUME_REPO", "../resume")
TB4 = os.environ.get("TB4_DATA", "../tb4_risk_aware_slam/data") + "/plots"
REN = os.environ.get("RENDERS", "renders")
SITE_URL = "https://iisc-scv.github.io/resume/"
GH_TB4 = "https://github.com/subhashchandra001/tb4_risk_aware_slam/blob/17c1354/data/plots/"

manifest = []

def save(src, name, project, alt, source_url, permission, w=1600, crop=None, quality=82, note=""):
    im = Image.open(src); im.seek(0); im = im.convert("RGB")
    if crop: im = im.crop(crop)
    im.thumbnail((w, w))
    out = os.path.join(M, name)
    im.save(out, "WEBP", quality=quality, method=4)
    manifest.append({"file": f"media/{name}", "project": project, "alt": alt, "source_url": source_url,
                     "local_source": os.path.basename(src), "width": im.width, "height": im.height,
                     "permission": permission, "note": note})

OWN = "self-published by applicant (own public site/repo) — applicant to confirm reuse"
THIRD = "self-published by applicant; image shows other people — confirm consent before public use"

# Portrait
save(f"{RES}/img/team/Subhash.jpeg", "portrait.webp", "about", "Portrait of Subhash Chandra", SITE_URL + "img/team/Subhash.jpeg", OWN, w=900)

# IISc virtual physics laboratory and earlier work (photos)
iisc = [
    ("iisc002.jpg", "iisc-vr-lab-1.webp", "iisc-virtual-lab", "A student wearing a VR headset uses a hand controller while the virtual physics laboratory is mirrored on a wall display at the Design Innovation Centre, IISc", THIRD),
    ("iisc003.jpg", "iisc-vr-lab-2.webp", "iisc-virtual-lab", "Second view of the VR virtual physics laboratory demonstration with the simulated lab bench on screen", THIRD),
    ("iisc004.jpg", "iisc-dic-workshop.webp", "iisc-virtual-lab", "Workshop participants holding certificates on the stairs under the Design Innovation Centre sign, IISc", THIRD),
    ("iisc001.JPG", "iisc-talk-1.webp", "iisc-virtual-lab", "Subhash presenting slides on a projector screen in an IISc lecture room", OWN),
    ("iisc1.jpg", "wsn-talk-2017.webp", "wsn", "Presentation of a slide titled Radio Energy Model in an IISc lecture hall", OWN),
    ("iisc3.jpg", "srf-2018-group.webp", "dice-table", "Group photograph of the Science Academies' Summer Research Fellowship Programme, Indian Academy of Sciences, Bengaluru, 15-06-2018", THIRD),
    ("iisc2.jpg", "iisc-serc.webp", "journey", "Subhash standing beside the Supercomputer Education and Research Centre / Computational & Data Sciences sign at IISc", OWN),
    ("iisc111.jpg", "iisc-campus.webp", "journey", "Subhash at the statue in front of the IISc main building", OWN),
]
for f, n, p, a, perm in iisc:
    save(f"{RES}/img/iiscImage/{f}", n, p, a, SITE_URL + "img/iiscImage/" + f, perm)

# Posters and crops of their demo photographs
vnav = f"{RES}/document/VNAV2024 Poster.png"
save(vnav, "kimera-poster.webp", "kimera", "Poster: Kimera — Simultaneous Localization and Mapping in Minicity", SITE_URL + "document/VNAV2024%20Poster.png", OWN, w=2200)
k = 2500 / 1500
save(vnav, "kimera-robot.webp", "kimera", "MiniCity robot with an Intel RealSense D435i camera on a road marked with yellow lines (crop from poster)", SITE_URL + "document/VNAV2024%20Poster.png", OWN,
     crop=tuple(int(v * k) for v in (331, 621, 657, 968)), note="crop of poster panel 7")
save(vnav, "kimera-rviz.webp", "kimera", "RViz screen capture of Kimera-VIO trajectory and mesh output (crop from poster)", SITE_URL + "document/VNAV2024%20Poster.png", OWN,
     crop=tuple(int(v * k) for v in (677, 621, 1112, 968)), note="crop of poster panel 7")
jet = f"{REN}/jetbot_hi-1.png"
save(jet, "jetbot-poster.webp", "jetbot", "Poster: JetBot — An Autonomous Vehicle for Minicity", SITE_URL + "document/Artificial%20Intelligence%20Poster.pdf", OWN, w=2200, note="rendered from PDF at 80 dpi")
save(jet, "jetbot-demo.webp", "jetbot", "Overhead view of the JetBot following a dashed-lane road in MiniCity (crop from poster)", SITE_URL + "document/Artificial%20Intelligence%20Poster.pdf", OWN,
     crop=(664, 1262, 1054, 1830), note="crop of poster panel 5")
save(jet, "jetbot-gains.webp", "jetbot", "Jupyter sliders for speed gain, steering gain, steering kd and steering bias used in the live demo (crop from poster)", SITE_URL + "document/Artificial%20Intelligence%20Poster.pdf", OWN,
     crop=(1124, 1284, 1532, 1830), note="crop of poster panel 5")

# Design documents (first pages)
docs = [
    ("dice-01.png", "dice-cover.webp", "dice-table", "Cover slide: Dice table exhibit design — a physical model of exponential distribution using dice; team Subhash Chandra and Nidhi Joshi, mentor Prof. Amit Apte", "Dice%20Table_Exhibit%20Design.pdf"),
    ("dice-08.png", "dice-chart.webp", "dice-table", "Slide: Exponential distribution — the dice table, with a 3D bar chart of throws", "Dice%20Table_Exhibit%20Design.pdf"),
    ("dice-06.png", "dice-tree.webp", "dice-table", "Slide: Exponential distribution — tree representation of 100 students", "Dice%20Table_Exhibit%20Design.pdf"),
    ("pcm-01.png", "pcm-cover.webp", "pcm-run", "Cover page of the PCM with RUN game design document", "pcm%20with%20run%20game%20design.pdf"),
    ("pcm-06.png", "pcm-flow.webp", "pcm-run", "Game mechanics page with the screen-flow diagram of PCM with RUN", "pcm%20with%20run%20game%20design.pdf"),
    ("wsn-01.png", "wsn-cover.webp", "wsn", "Title page: Reliable Energy Balance Model for Wireless Sensor Networks, 2017", "major%20research%20project%20work%20mjpru.pdf"),
    ("wack-3.png", "wackchat-ui.webp", "wackchat", "WackChat project report page showing the login and sign-up screens", "WackChat%20Project.pdf"),
]
for f, n, p, a, u in docs:
    # re-render the needed page at higher resolution for crispness
    save(f"{REN}/{f}", n, p, a, SITE_URL + "document/" + u, OWN, w=1200, note="first pages rendered from PDF")

# Original SLAM plots (copied, converted to WebP; no modification)
plots = [
    ("section17/section17_roc_curve.png", "Section 17 ROC curve of the offline degradation-risk model on run-held-out test data"),
    ("section17/section17_pr_curve.png", "Section 17 precision–recall curve"),
    ("section17/section17_calibration_curve.png", "Section 17 calibration curve: predicted probability vs observed positive fraction"),
    ("section17/section17_model_coefficients.png", "Section 17 logistic model coefficients"),
    ("section16/section16_blur_vs_inlier_ratio_scatter.png", "Section 16: inlier ratio vs blur surrogate across speeds and conditions"),
    ("section15/section15_blur_vs_speed.png", "Section 15: blur surrogate vs commanded speed, smooth vs uneven floor"),
    ("section14/section14_disturbance_rms_timeseries.png", "Section 14: representative disturbance RMS time series, smooth vs uneven"),
    ("section18/section18_value_exposure_uneven.png", "Section 18: mean commanded exposure by controller mode, uneven floor, stable light"),
    ("section19/section19_pose_relative_vs_fixed.png", "Section 19: relative pose-count change versus fixed manual control"),
    ("section19/section19_combined_pose_map_tf.png", "Section 19: frozen-SLAM summary of pose, map and TF counts by controller and environment"),
]
for p, a in plots:
    n = "plot-" + os.path.basename(p).replace(".png", ".webp").replace("_", "-")
    save(f"{TB4}/{p}", n, "adaptive-slam", a, GH_TB4 + p, "applicant's own analysis output (public repo) — applicant to confirm", w=1800, quality=88)

# CV
shutil.copy(os.environ.get("CV_PDF", "Subhash_Chandra_CV_MIT.pdf"), os.path.join(SITE, "public", "Subhash_Chandra_CV.pdf"))
manifest.append({"file": "Subhash_Chandra_CV.pdf", "project": "about", "alt": "Curriculum vitae (PDF)", "source_url": "supplied in portfolio package (sources/Subhash_Chandra_CV_MIT.pdf)", "permission": "applicant's own document"})

os.makedirs(os.path.join(SITE, "src", "data"), exist_ok=True)
json.dump(manifest, open(os.path.join(SITE, "src", "data", "assetManifest.json"), "w"), indent=1)
print(len(manifest), "assets")
