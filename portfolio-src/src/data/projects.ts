/*
 * CENTRAL PROJECT DATA — edit this file to change the website.
 *
 * Rules used when filling it in:
 *  - Factual descriptions use the wording of the supplied CV (Subhash_Chandra_CV_MIT.pdf).
 *  - Fields set to `null` are applicant-authored narrative. They are hidden on the public
 *    site and shown as yellow "to write" notes in edit mode (add ?edit to the URL).
 *  - `missingMedia` lists assets that are needed but not available/authorised. Shown in edit mode only.
 *  - Every image in `media` lives in public/media and is recorded in assetManifest.json.
 */

export type Category = 'Robotics' | 'Imaging' | 'XR' | 'Spatial Intelligence' | 'Innovation'
export type Status = 'accepted' | 'under-review' | 'prototype' | 'proposed' | 'ongoing' | 'completed'

export interface Media { src: string; alt: string; caption: string; provenance: string; tall?: boolean }
export interface Video { id: string; title: string; kind?: 'short' }
export interface LinkRef { label: string; url: string }
export interface Metric { value: string; label: string; note?: string }

export interface Project {
  id: string
  title: string
  short: string
  years: string
  sortYear: number
  categories: Category[]
  status: Status
  statusNote: string
  flagship?: boolean
  context: string
  question: string | null
  role: string | null // personal contribution, CV wording where available
  method: string[]
  evidence: string[]
  limitations: string[]
  collaborators: string[]
  metrics?: Metric[]
  media?: Media[]
  videos?: Video[]
  links: LinkRef[]
  exhibit?: 'slam' | 'smoke' | 'gantry' | 'guard' | 'turntable' | 'planner' | 'reactive'
  relevance: { cameraCulture: string | null; signalKinetics: string | null; multisensory: string | null }
  missingMedia?: string[]
  confirm?: string[] // claims the applicant should confirm
  cover?: string
  clip?: { src: string; poster: string; caption: string } // local experiment video shown in the page header
  glyph?: string // short typographic mark used as card art when there is no authentic image
}

const R = { cameraCulture: null, signalKinetics: null, multisensory: null }
const OWNSITE = 'Applicant’s public website (iisc-scv.github.io/resume)'
const TB4 = 'Original figure, subhashchandra001/tb4_risk_aware_slam @17c1354'

export const STATUS_LABEL: Record<Status, string> = {
  accepted: 'Accepted',
  'under-review': 'Under review',
  prototype: 'Prototype',
  proposed: 'Proposed',
  ongoing: 'Ongoing',
  completed: 'Completed',
}

export const CATEGORIES: Category[] = ['Robotics', 'Imaging', 'XR', 'Spatial Intelligence', 'Innovation']

export const projects: Project[] = [
  {
    id: 'adaptive-slam',
    title: 'Adaptive speed–exposure–gain control for visual SLAM',
    short: 'A TurtleBot 4 that senses its own disturbance and changes how it looks and moves before visual SLAM degrades.',
    years: '2026',
    sortYear: 2026,
    categories: ['Robotics', 'Imaging'],
    status: 'accepted',
    statusNote: 'M.S. exit research · early-warning study accepted at IEEE SoutheastCon 2027 [C1]',
    flagship: true,
    context: 'M.S. exit research · TurtleBot 4, ROS 2, OAK-D, proprioceptive sensing',
    question:
      'How can intelligent systems recognize when their sensors become unreliable and adapt how they acquire information?',
    role:
      'Formulated a disturbance-aware sensing framework and implemented ROS 2 modules on TurtleBot 4 for motion sensing, image-quality estimation, adaptive camera settings and speed setpoint selection.',
    method: [
      'Seven ROS 2 Python packages: bring-up, disturbance, perception, risk model, controller, experiments and autonomy (repository technical report).',
      'Proprioceptive disturbance (IMU RMS) and image-quality signals (blur surrogate, sharpness, brightness) logged alongside SLAM front-end health (feature count, inlier ratio, tracking state).',
      'Offline logistic risk model evaluated on run-held-out data; five controller modes compared across four environments with a frozen slam_toolbox configuration.',
    ],
    evidence: [
      'Visual degradation: observed a strong negative association between blur and feature-inlier ratio (r = −0.9207).',
      'Offline risk evaluation: evaluated 28,133 labeled samples; ROC-AUC 0.8813, PR-AUC 0.9038; expected calibration error 0.0454.',
      'Controller evaluation: compared five controller modes across four environments (60 frozen-SLAM runs); best adaptive modes showed 91.9% and 85.8% higher average pose counts on uneven terrain under stable and variable illumination, respectively, versus fixed manual control.',
      'Run-separated early warning [C1]: in validation with disjoint runs, adding disturbance information improved two-second visual front-end degradation prediction ROC-AUC from 0.753 to 0.828 (18 controlled runs).',
    ],
    limitations: [
      'Closed-loop speed control remains future work; pose count is not a measure of localization accuracy.',
      'The offline model evaluation (28,133 samples) and the run-separated early-warning study (18 runs) are separate analyses and should not be combined.',
      'The repository’s own technical report notes that the runtime risk node uses a heuristic rather than the trained offline model.',
    ],
    collaborators: ['Advisor: Doga Demirel'],
    metrics: [
      { value: '0.8813', label: 'ROC-AUC, offline risk model', note: 'run-held-out test, 9,460 samples' },
      { value: '−0.9207', label: 'blur vs inlier-ratio correlation' },
      { value: '+91.9%', label: 'mean pose count, uneven · stable light', note: 'vs fixed manual; not accuracy' },
      { value: '0.753 → 0.828', label: 'two-second early-warning ROC-AUC [C1]' },
    ],
    media: [
      { src: 'media/tb4-poster.webp', alt: 'TurtleBot 4 crossing taped bump strips on the carpeted uneven-floor course', caption: 'TurtleBot 4 on the uneven-floor course (frame from the experiment video).', provenance: 'Experiment video supplied by the applicant' },
      { src: 'media/tb4-strips.webp', alt: 'TurtleBot 4 driving over a taped bump strip beside a white boundary line', caption: 'Crossing a bump strip — the source of the disturbance the robot senses.', provenance: 'Experiment video supplied by the applicant' },
      { src: 'media/tb4-course.webp', alt: 'Overview of the course: TurtleBot 4 at the far end of a carpet lane lined with taped strips', caption: 'The course: a carpet lane with taped strips and boundary lines.', provenance: 'Experiment video supplied by the applicant' },
      { src: 'media/plot-section19-pose-relative-vs-fixed.webp', alt: 'Bar chart of relative pose-count change versus fixed manual control for four controller modes across four environments', caption: 'Relative pose-count change versus fixed manual control (Section 19).', provenance: TB4 },
      { src: 'media/plot-section17-roc-curve.webp', alt: 'ROC curve of the offline degradation-risk model', caption: 'Offline risk model ROC curve (Section 17).', provenance: TB4 },
      { src: 'media/plot-section16-blur-vs-inlier-ratio-scatter.webp', alt: 'Scatter of inlier ratio against blur surrogate by condition and speed', caption: 'Inlier ratio falls as blur rises (Section 16).', provenance: TB4 },
      { src: 'media/plot-section15-blur-vs-speed.webp', alt: 'Line chart of blur surrogate versus speed for smooth and uneven floors', caption: 'Blur grows with speed on the uneven floor (Section 15).', provenance: TB4 },
      { src: 'media/plot-section14-disturbance-rms-timeseries.webp', alt: 'Time series of disturbance RMS for smooth and uneven runs', caption: 'Representative disturbance RMS time series (Section 14).', provenance: TB4 },
      { src: 'media/plot-section17-calibration-curve.webp', alt: 'Calibration curve of predicted probability against observed positive fraction', caption: 'Calibration of the offline model (Section 17).', provenance: TB4 },
      { src: 'media/plot-section18-value-exposure-uneven.webp', alt: 'Bar chart of mean commanded exposure by controller mode on uneven floor', caption: 'Mean commanded exposure by controller mode (Section 18).', provenance: TB4 },
      { src: 'media/plot-section19-combined-pose-map-tf.webp', alt: 'Three-panel grouped bar chart of pose, map and TF counts', caption: 'Frozen-SLAM summary: pose, map and TF counts (Section 19).', provenance: TB4, tall: true },
    ],
    links: [
      { label: 'Code & analysis', url: 'https://github.com/subhashchandra001/tb4_risk_aware_slam' },
      { label: 'Original plots', url: 'https://github.com/subhashchandra001/tb4_risk_aware_slam/tree/main/data/plots' },
    ],
    exhibit: 'slam',
    relevance: { cameraCulture: "Uncertainty-aware active imaging for robots: co-designing capture and inference so that low-cost cameras and depth sensors can estimate when their measurements are unreliable and choose a better way to look.", signalKinetics: "Cameras degrade in smoke, darkness and clutter; RF sensing does not depend on light. The concrete question: how can a robot decide, from evidence, when to rely on RF sensing rather than vision?", multisensory: "The SoutheastCon result is fundamentally multisensory: a signal from the robot’s body predicts degradation in its vision. Next: quantify the information one modality adds to another, and how a model should reallocate trust as conditions change." },
    missingMedia: ['System architecture figure', 'A video clip time-synchronised with a logged run (would allow overlaying live log values)'],
    cover: 'media/tb4-poster.webp',
    clip: { src: 'media/tb4-experiment.mp4', poster: 'media/tb4-poster.webp', caption: 'TurtleBot 4 on the uneven-floor course — video recorded during the experiments.' },
  },
  {
    id: 'surgical-smoke',
    glyph: '+1.70 dB',
    title: 'Synthetic smoke modeling for surgical video',
    short: 'Testing whether synthetic smoke types behave consistently, and whether they help restoration.',
    years: '2026',
    sortYear: 2026,
    categories: ['Imaging', 'XR'],
    status: 'accepted',
    statusNote: 'Accepted at IEEE SoutheastCon 2027 [C2]',
    flagship: true,
    context: 'Surgical video · optical flow · image restoration',
    question: "Surgical smoke obscures the camera during minimally invasive procedures. Do synthetic smoke types behave consistently, and does knowing the true smoke help a restoration model?",
    role: "First author (with Doga Demirel): ran the dynamics audit across 120 paired surgical videos and the restoration-utility experiments.",
    method: [
      'Dynamics audit: evaluated 120 paired surgical videos using scene-group-aware evaluation.',
      'Three optical-flow estimators and robustness checks.',
      'Restoration utility tested with oracle soft construction labels in a compact restorer.',
    ],
    evidence: [
      'Three optical-flow estimators and robustness checks supported a single cluster for the tested representation.',
      'Oracle soft construction labels yielded a 1.70 dB gain in peak signal-to-noise ratio (PSNR; 95% bootstrap CI: 0.15–3.37 dB) in a compact restorer.',
    ],
    limitations: [
      'Effects were architecture-dependent and Holm-corrected exact tests remained inconclusive.',
      'No restoration imagery is shown here: authorised before/after frames have not yet been supplied, and generated imagery is never substituted for experimental evidence.',
    ],
    collaborators: ['Doga Demirel'],
    metrics: [
      { value: '120', label: 'paired surgical videos' },
      { value: '+1.70 dB', label: 'PSNR gain, compact restorer', note: '95% bootstrap CI 0.15–3.37 dB' },
      { value: '3', label: 'optical-flow estimators' },
    ],
    links: [],
    exhibit: 'smoke',
    relevance: { cameraCulture: null, signalKinetics: null, multisensory: "Surgical training offers a testbed that combines video, instrument logs and human judgment." },
    missingMedia: ['Authorised before/after surgical frames (for a paired-image slider)', 'Original paper figures', 'Camera-ready PDF or DOI once published'],
  },
  {
    id: 'shape-growth',
    glyph: 'x · y · z',
    title: 'Shape Growth — non-destructive plant phenotyping',
    short: 'A venture developing computational imaging, robotic sensing and 3D reconstruction for plants.',
    years: '2026 – present',
    sortYear: 2026.5,
    categories: ['Imaging', 'Spatial Intelligence', 'Robotics', 'Innovation'],
    status: 'proposed',
    statusNote: 'Co-founder · scanner is a proposed concept',
    flagship: true,
    context: 'Co-Founder, Shape Growth · shape-growth.com',
    question: "Can affordable 3D plant imaging give small farms reliable trait measurements, with explicit confidence in what it measures?",
    role: 'Co-Founder. Develop non-destructive plant phenotyping approaches using computational imaging, robotic sensing and 3D reconstruction.',
    method: [
      'Scanner concept: mobile gantry with x/y overhead motion and z-axis camera travel to capture top and side views for 3D reconstruction.',
    ],
    evidence: ['External collaboration: collaborate with the U.S. Department of Agriculture (USDA) toward technology deployment.'],
    limitations: [
      'The gantry scanner is a proposed concept; the diagram on this page is a schematic, not a photograph or a demonstrated system.',
      'Collaboration with USDA does not imply endorsement.',
      'Pilot reconstruction figures (point and triangle counts) are not shown until verified against the original asset.',
    ],
    collaborators: [],
    links: [{ label: 'shape-growth.com', url: 'https://www.shape-growth.com/' }],
    exhibit: 'gantry',
    relevance: { cameraCulture: "Affordable 3D plant imaging: developing the multi-view scanner concept from Shape Growth into a system small farms could use, with explicit estimates of confidence in the traits it measures.", signalKinetics: "Signal Kinetics’ work for food production and its mmNorm millimeter-wave 3D reconstruction connect to accurate 3D measurement beyond conventional imaging.", multisensory: null },
    missingMedia: ['Original mesh / point cloud (GLB, GLTF or PLY) for a rotatable 3D viewer', 'Photograph of a capture setup', 'Authorised pilot reconstruction renders'],
    confirm: ['Pilot figures “560k points / 36k mesh triangles” (not in CV) — verify before display'],
  },
  {
    id: 'pace',
    glyph: 'same score,\nsame path?',
    title: 'PACE: planner-aware consistency evaluation of occupancy maps',
    short: 'Do similar occupancy-map scores imply consistent shortest-path outcomes?',
    years: '2026',
    sortYear: 2026,
    categories: ['Spatial Intelligence', 'Robotics'],
    status: 'under-review',
    statusNote: 'CVPR 2027 · under review [M1]',
    context: 'Map evaluation for navigation',
    question: 'Investigated whether similar occupancy-map scores imply consistent downstream shortest-path outcomes.',
    role: 'Developed an exact shortest-path consistency audit for navigation-relevant map evaluation.',
    method: ['Exact shortest-path consistency audit for navigation-relevant map evaluation.'],
    evidence: [],
    limitations: ['Under double-blind review: no figures, results or manuscript are shown, to respect review anonymity.'],
    collaborators: ['Doga Demirel'],
    links: [],
    relevance: { cameraCulture: null, signalKinetics: null, multisensory: null },
    missingMedia: ['Map figures — only after the review period ends'],
    confirm: ['Final title (an earlier working title was “Same Cost, Different Outcomes …”)'],
  },
  {
    id: 'fair-vr',
    glyph: 'perceived\nvs logged',
    title: 'FAIR-VR: fault attribution and interaction realism in virtual reality',
    short: 'A study protocol comparing what VR users think caused a fault with what the logs say.',
    years: '2026 – present',
    sortYear: 2026.4,
    categories: ['XR'],
    status: 'under-review',
    statusNote: 'Medical XR Workshop, IEEE VR 2027 · under review [M2] · planned study',
    context: 'Virtual laparoscopic peg transfer',
    question: "Can surgical trainees tell simulator faults from their own errors? A human version of knowing when to distrust what you see.",
    role: 'Developed the study protocol and questionnaires for virtual laparoscopic peg transfer; designed measures of fault attribution, confidence and realism.',
    method: ['The protocol compares perceived cause with logged ground truth.'],
    evidence: [],
    limitations: ['Planned study: no participant results are claimed.'],
    collaborators: ['Dervishan Sezer', 'Doruk Ayhan'],
    links: [],
    relevance: { cameraCulture: null, signalKinetics: null, multisensory: "Video, instrument logs and human judgment in one testbed — a natural setting to study how trust is allocated across modalities." },
    missingMedia: ['Original simulator screenshots'],
  },
  {
    id: 'smart-tourbot',
    exhibit: 'planner',
    glyph: '12 tours\n0 collisions',
    title: 'SMART-TourBot: autonomous indoor tour-guide robot',
    short: 'A hybrid deliberative–reactive TurtleBot 2 that guides visitors and narrates each stop.',
    years: '2025 – 2026',
    sortYear: 2025.9,
    categories: ['Robotics'],
    status: 'completed',
    statusNote: 'Course project, Intelligent Robotics (Fall 2025) · lightning talk at MIT, Apr 2026',
    context: 'TurtleBot 2 (Kobuki) · ROS Melodic · REPF B4 and DEH, University of Oklahoma',
    question: null,
    role: 'Co-developed a TurtleBot 2 system integrating semantic A* planning, reactive obstacle avoidance, path following and synchronized narration.',
    method: [
      'Semantic A* route planning between predefined tour locations.',
      'Reactive obstacle avoidance from depth converted to LaserScan, plus bumpers.',
      'Path following with synchronized audio narration at key stops (sound_play).',
    ],
    evidence: ['Completed 12 tours with zero bumper collisions and about ±12 cm path deviation in project testing.'],
    limitations: ['Reported figures are from project testing, not a controlled study.'],
    collaborators: ['Brandon Aviles'],
    metrics: [
      { value: '12', label: 'tours completed' },
      { value: '0', label: 'bumper collisions' },
      { value: '±12 cm', label: 'approx. path deviation' },
    ],
    videos: [{ id: 'nCyqgpr7wyQ', title: 'Intelligent Robotics Final Project — SMART-TourBot demonstration' }],
    media: [
      { src: 'media/iia-stage.webp', alt: 'Subhash standing on the Imagination in Action stage', caption: 'On the Imagination in Action stage.', provenance: 'Photo supplied by the applicant' },
      { src: 'media/iia-badge.webp', alt: 'Imagination in Action AI Summit badge, April 2026', caption: 'Imagination in Action AI Summit, April 2026 — where SMART-TourBot was presented as a lightning talk.', provenance: 'Photo supplied by the applicant' },
    ],
    cover: 'media/iia-stage.webp',
    links: [
      { label: 'Source code', url: 'https://github.com/subhashchandra001/IntelligentRoboticsFinalProject' },
      { label: 'Robot demonstration', url: 'https://www.youtube.com/watch?v=nCyqgpr7wyQ' },
      { label: 'Imagination in Action AI Summit at MIT', url: 'https://imaginationinaction.co/2604mit/main' },
    ],
    relevance: R,
    missingMedia: ['Photograph of the robot during a tour', 'Building map with tour route'],
    confirm: ['Which event the stage photo is from (shown without a date)'],
  },
  {
    id: 'roboagent-guard',
    glyph: 'approve\nmodify\nblock',
    title: 'RoboAgent Guard',
    short: 'An agent-accessible digital twin that checks robot actions against safety, privacy and authorization constraints.',
    years: 'Jul 2026',
    sortYear: 2026.55,
    categories: ['Robotics', 'Innovation'],
    status: 'prototype',
    statusNote: 'Prototype submitted to MIT NANDAHack: Agentic AI Hackathon',
    context: 'MIT NANDAHack, hosted by the MIT Media Lab and HCLTech · FastAPI service',
    question: "Agents acting in the physical world depend on reliable perception. How can an autonomous agent check a robotic action against safety, privacy and authorization before it runs?",
    role: 'Developed and submitted an agent-accessible digital-twin prototype for evaluating robotic actions against safety, privacy and authorization constraints. Deployed a web-accessible service with a SKILL.md interface for autonomous agents.',
    method: [
      'Five independent gates: authorization, replay and freshness, physical risk, SLAM reliability, privacy.',
      'Deterministic decisions: approve, approve_with_constraints, modify, block or request_human_approval; approved or modified actions are simulated in a digital twin.',
      'Hash-stamped evaluation receipts for auditability.',
    ],
    evidence: ['The console on this page replays recorded outputs of the open-source service for its ten bundled scenarios (seed 42); every decision matched the scenario’s expected decision.'],
    limitations: ['Hackathon prototype with a deterministic rule policy; evaluated on scripted scenarios, not on a physical robot.', 'The live service was previously reported as restricted; check availability before linking reviewers to it.'],
    collaborators: [],
    links: [
      { label: 'Source code', url: 'https://github.com/subhashchandra001/roboagent-guard' },
      { label: 'Live prototype', url: 'https://roboagent-guard.onrender.com/' },
      { label: 'MIT NANDA Hackathon', url: 'https://www.media.mit.edu/events/nanda-hackathon/' },
    ],
    exhibit: 'guard',
    media: [{ src: 'media/nandini-banner.webp', alt: 'Subhash beside a Tresata NANDini banner reading Data for AI Agents', caption: 'Beside a Tresata “NANDini — Data for AI Agents” banner.', provenance: 'Photo supplied by the applicant' }],
    cover: 'media/nandini-banner.webp',
    relevance: { cameraCulture: "Prof. Raskar’s Project NANDA adds a connection: verifiable trust. The aim is to connect sensing reliability to that infrastructure.", signalKinetics: null, multisensory: null },
    missingMedia: ['Hackathon demo video (if recorded)'],
    confirm: ['That the NANDini banner photo is from the NANDAHack (captioned without naming the event)'],
  },
  {
    id: 'privatemap-bench',
    glyph: 'privacy\n↔ utility',
    title: 'PrivateMap-Bench',
    short: 'Privacy–utility evaluation of indoor robot maps.',
    years: '2026',
    sortYear: 2026.3,
    categories: ['Spatial Intelligence', 'Robotics'],
    status: 'ongoing',
    statusNote: 'Benchmark development',
    context: 'Additional research',
    question: null, role: null, method: [], evidence: [],
    limitations: ['Benchmark in development; no results are reported.'],
    collaborators: [], links: [], relevance: R,
  },
  {
    id: 'evidence-tribunal',
    glyph: 'evidence\n→ verdict',
    title: 'Agentic Evidence Tribunal',
    short: 'Multi-agent verification of surgical-video evidence.',
    years: '2026',
    sortYear: 2026.3,
    categories: ['Imaging', 'XR'],
    status: 'ongoing',
    statusNote: 'Ongoing research',
    context: 'Additional research',
    question: null, role: null, method: [], evidence: [],
    limitations: ['Ongoing; no results are reported.'],
    collaborators: [], links: [], relevance: R,
  },
  {
    id: 'iisc-virtual-lab',
    title: 'AI-assisted virtual physics laboratory',
    short: 'Interactive STEM experiments with spoken interfaces, built at IISc’s Design Innovation Centre.',
    years: '2019 – 2023',
    sortYear: 2021,
    categories: ['XR', 'Innovation'],
    status: 'completed',
    statusNote: 'MeitY-funded · Research Project Assistant / Team Lead, IISc',
    context: 'Design Innovation Centre, CPDM, Indian Institute of Science · PI: B. Gurumoorthy',
    question: "Can a virtual laboratory with a spoken assistant give students the hands-on science they lack?",
    role: 'Led development of a MeitY-funded AI-assisted virtual physics laboratory combining interactive STEM experiments with spoken interfaces (BERT, AllenNLP, gTTS, IBM Watson). Coordinated technical development, workshops, reporting and research infrastructure.',
    method: ['Interactive STEM experiments with spoken interfaces (BERT, AllenNLP, gTTS, IBM Watson).'],
    evidence: ["Took the laboratory to schoolchildren and helped train government and Air Force school teachers to use it."],
    limitations: [],
    collaborators: ['PI: B. Gurumoorthy'],
    videos: [{ id: '2carcucyqQI', title: 'Virtual Physics Lab IISc — project demonstration' }],
    media: [
      { src: 'media/iisc-vr-lab-1.webp', alt: 'A student wearing a VR headset uses a hand controller while the virtual physics laboratory is mirrored on a wall display', caption: 'VR demonstration at the Design Innovation Centre, IISc.', provenance: OWNSITE },
      { src: 'media/iisc-vr-lab-2.webp', alt: 'Second view of the VR virtual laboratory demonstration', caption: 'The simulated lab bench, mirrored on the wall display.', provenance: OWNSITE },
      { src: 'media/iisc-dic-workshop.webp', alt: 'Workshop participants holding certificates on the stairs under the Design Innovation Centre sign', caption: 'Workshop participants at the Design Innovation Centre.', provenance: OWNSITE },
      { src: 'media/iisc-talk-1.webp', alt: 'Subhash presenting slides in an IISc lecture room', caption: 'Presenting at IISc.', provenance: OWNSITE },
    ],
    links: [{ label: 'Project demonstration', url: 'https://www.youtube.com/watch?v=2carcucyqQI' }, { label: 'MeitY: major research projects', url: 'https://www.meity.gov.in/major-research-projects' }],
    relevance: R,
    cover: 'media/iisc-vr-lab-1.webp',
  },
  {
    id: 'acavs',
    title: 'Automated Cryptographic Algorithm Validation System (ACAVS)',
    short: 'Automated validation for DSA, ECDSA and RSA implementations.',
    years: '2019',
    sortYear: 2019,
    categories: ['Innovation'],
    status: 'completed',
    statusNote: 'Research Project Assistant, SERC, IISc',
    context: 'Supercomputer Education and Research Centre (SERC), IISc · PI: N. Balakrishnan',
    question: "Validate cryptographic implementations against NIST specifications instead of accepting vendors’ claims.",
    // MeitY links carried over from the earlier website
    role: 'Developed the Automated Cryptographic Algorithm Validation System (ACAVS) for DSA, ECDSA and RSA. Managed Linux servers and version control; supervised two summer interns from NITK Surathkal.',
    method: [],
    evidence: ['Reduced validation time by 90% in project testing.', 'Coordinated three teams; piloted with C-DAC Bengaluru.'],
    limitations: ['Only authorised technical information is shared.'],
    collaborators: ['PI: N. Balakrishnan'],
    links: [{ label: 'MeitY: major research outcomes', url: 'https://www.meity.gov.in/major-research-outcome' }],
    relevance: R,
    media: [{ src: 'media/iisc-serc.webp', alt: 'Subhash beside the Supercomputer Education and Research Centre sign at IISc', caption: 'SERC / Computational & Data Sciences, IISc.', provenance: OWNSITE }],
    cover: 'media/iisc-serc.webp',
  },
  {
    id: 'kimera',
    title: 'Kimera: SLAM in MiniCity',
    short: 'Visual-inertial odometry and 3D mapping of a model city, compared against measured ground truth.',
    years: 'Fall 2024',
    sortYear: 2024.8,
    categories: ['Robotics', 'Spatial Intelligence'],
    status: 'completed',
    statusNote: 'Course project, Computer Vision for Autonomous Vehicles, OU',
    context: 'Intel RealSense D435i · ROS · Kimera-VIO · RViz',
    question: null,
    role: null,
    method: [
      'Recorded stereo images and IMU data to ROS bags from the MiniCity robot (poster).',
      'Ran Kimera-VIO for trajectory estimation and 3D mapping; compared with manually measured yellow-line ground truth (poster).',
    ],
    evidence: [],
    limitations: ['Poster lists synchronisation errors in teleoperation, stereo/IMU calibration, LIDAR connectivity, and low-texture areas as challenges.'],
    collaborators: [],
    media: [
      { src: 'media/kimera-robot.webp', alt: 'MiniCity robot with an Intel RealSense camera on a road with yellow lines', caption: 'The MiniCity robot (crop from poster).', provenance: OWNSITE },
      { src: 'media/kimera-rviz.webp', alt: 'RViz capture of Kimera trajectory and mesh', caption: 'Kimera output in RViz (crop from poster).', provenance: OWNSITE },
      { src: 'media/kimera-poster.webp', alt: 'Poster: Kimera — Simultaneous Localization and Mapping in Minicity', caption: 'Course poster.', provenance: OWNSITE },
    ],
    videos: [
      { id: 'oSsrbmbqYXo', title: 'Kimera in Minicity' },
      { id: '-EDpRBT7Uj8', title: 'Minicity (short)', kind: 'short' },
    ],
    links: [
      { label: 'Poster', url: 'https://iisc-scv.github.io/resume/document/VNAV2024%20Poster.png' },
      { label: 'Course repository', url: 'https://github.com/subhashchandra001/CS-5733-Computer-Vision-For-Autonomous-Vehicles' },
      { label: 'Demo', url: 'https://www.youtube.com/shorts/-EDpRBT7Uj8' },
    ],
    relevance: R,
    cover: 'media/kimera-robot.webp',
  },
  {
    id: 'jetbot',
    title: 'JetBot: an autonomous vehicle for MiniCity',
    short: 'Road following on a Jetson Nano with a TensorRT-optimised network.',
    years: 'Spring 2024',
    sortYear: 2024.3,
    categories: ['Robotics'],
    status: 'completed',
    statusNote: 'Course project, Artificial Intelligence, OU',
    context: 'Jetson Nano · PyTorch · TensorRT',
    question: null,
    role: null,
    method: ['Collected an image-regression dataset, evaluated pre-built PyTorch models (ResNet18, MobileNet, GoogleNet) and optimised the model with TensorRT for live driving (poster).'],
    evidence: [],
    limitations: [],
    collaborators: ['Vagif Mammadzada (poster co-author)'],
    media: [
      { src: 'media/jetbot-demo.webp', alt: 'Overhead view of the JetBot following a dashed-lane road', caption: 'Live demo on the MiniCity track (crop from poster).', provenance: OWNSITE },
      { src: 'media/jetbot-gains.webp', alt: 'Jupyter sliders for speed and steering gains', caption: 'Live-tuned controller gains (crop from poster).', provenance: OWNSITE },
      { src: 'media/jetbot-poster.webp', alt: 'Poster: JetBot — An Autonomous Vehicle for Minicity', caption: 'Course poster.', provenance: OWNSITE },
    ],
    videos: [{ id: '-Q5TKExdkJ0', title: 'DEMO VIDEO JetBot Autonomous Vehicle' }],
    links: [
      { label: 'Source code', url: 'https://github.com/subhashchandra001/ou-ai-sp24' },
      { label: 'Poster', url: 'https://iisc-scv.github.io/resume/document/Artificial%20Intelligence%20Poster.pdf' },
      { label: 'Demo', url: 'https://www.youtube.com/watch?v=-Q5TKExdkJ0' },
    ],
    relevance: R,
    cover: 'media/jetbot-demo.webp',
    confirm: ['github.com/subhashchandra001/ou-ai-sp24 returned an authentication prompt when cloned — check it is public'],
  },
  {
    id: 'reactive-turtlebot',
    exhibit: 'reactive',
    glyph: 'halt › escape\n› avoid',
    title: 'Reactive TurtleBot with mapping',
    short: 'Prioritised reactive behaviours with simultaneous occupancy-grid mapping in Gazebo.',
    years: '2025',
    sortYear: 2025.7,
    categories: ['Robotics', 'Spatial Intelligence'],
    status: 'completed',
    statusNote: 'Coursework, Intelligent Robotics, OU',
    context: 'TurtleBot 2 · ROS Melodic · Gazebo · slam_gmapping',
    question: null,
    role: null,
    method: ['Behaviours in priority order: halt on bumper, keyboard teleoperation, escape, avoid, random turn, drive forward; mapping with slam_gmapping (repository README).'],
    evidence: [], limitations: ['Simulation coursework.'], collaborators: [],
    videos: [{ id: '8-LNLqLdxrk', title: 'Intelligent Robotics Project1' }],
    links: [{ label: 'Reactive mapping coursework', url: 'https://github.com/subhashchandra001/catkin_wsp1' }],
    relevance: R,
    confirm: ['Year (shown as 2025, inferred from the Intelligent Robotics course term)'],
  },
  {
    id: 'heritage-digitization',
    glyph: 'mesh · texture\n· point cloud',
    title: 'Cultural heritage digitization',
    short: 'Turntable photogrammetry that turns tribal collection objects into 3D digital twins, at the OU Libraries 3D Scanning Lab.',
    years: '2024 – 2025',
    sortYear: 2024.9,
    categories: ['Spatial Intelligence', 'Imaging'],
    status: 'completed',
    statusNote: 'Graduate Assistant, University of Oklahoma Libraries 3D Scanning Lab',
    context: 'Delaware Nation – Digitization of Delaware Nation Collections · IMLS-funded partnership with OU Libraries',
    question: null,
    role: 'Supported photogrammetry and structured-light digitization of Delaware Nation cultural heritage collections, including mesh, texture and point-cloud workflows.',
    method: [
      'DSLR on a tripod; the object sits on a turntable that is rotated between shots.',
      'Side rings at three to four camera heights, then a ring from about 45° above, then shots from directly overhead.',
      'The object is turned upside-down and the same sequence is repeated so the base is captured; the two sets are aligned into one model.',
    ],
    evidence: [
      'OU News (Sep 2024): the Delaware Nation partnered with the OU Libraries 3D Scanning Lab under a $75,000 Institute of Museum and Library Services grant to digitize the tribe’s archival and museum artifacts with photogrammetry, for an online digital catalog and on-site viewing at the Delaware Nation Museum and Library.',
    ],
    limitations: ['No collection imagery is shown: the 3D exhibit uses a generic stand-in vessel, and its point cloud is simulated. Real models are shared through the Delaware Nation’s own catalog.'],
    collaborators: ['OU Libraries 3D Scanning Lab (librarian Kristi Wyatt, per OU News)'],
    links: [{ label: 'OU News: Delaware Nation partners with OU Libraries', url: 'https://www.ou.edu/news/articles/2024/september/delaware-nation-partners-with-ou-libraries-to-digitize-tribal-artifacts' }],
    exhibit: 'turntable',
    relevance: { cameraCulture: null, signalKinetics: null, multisensory: null },
    missingMedia: ['A photo of the capture setup (without collection objects), if permitted', 'Any model the Delaware Nation has made public, embedded with permission'],
    confirm: ['Capture procedure text (from your description, 14 Dec 2026)', 'Whether to name Kristi Wyatt as a collaborator'],
  },
  {
    id: 'dice-table',
    title: 'Dice-table exhibit: a physical model of the exponential distribution',
    short: 'An interactive exhibit that lets visitors produce an exponential distribution with dice.',
    years: 'Summer 2018',
    sortYear: 2018.5,
    categories: ['Innovation'],
    status: 'completed',
    statusNote: 'Summer Research Fellow, Indian Academy of Sciences / ICTS-TIFR',
    context: 'Mentor: Amit Apte',
    question: null,
    role: 'Co-designed an interactive dice-table exhibit illustrating exponential distributions through physical experiments.',
    method: [], evidence: [], limitations: [],
    collaborators: ['Nidhi Joshi (team member, per design document)', 'Mentor: Amit Apte'],
    media: [
      { src: 'media/dice-cover.webp', alt: 'Cover slide of the dice table exhibit design', caption: 'Exhibit design document, cover.', provenance: OWNSITE },
      { src: 'media/dice-chart.webp', alt: 'Slide with a 3D bar chart of dice throws', caption: 'The dice table: dice remaining after each throw.', provenance: OWNSITE },
      { src: 'media/dice-tree.webp', alt: 'Slide with a tree representation of 100 students', caption: 'Tree representation used to explain the idea.', provenance: OWNSITE },
      { src: 'media/srf-2018-group.webp', alt: 'Group photograph of the 2018 Summer Research Fellowship Programme', caption: 'Summer Research Fellowship Programme, Bengaluru, 15 June 2018.', provenance: OWNSITE },
    ],
    links: [{ label: 'Exhibit design', url: 'https://iisc-scv.github.io/resume/document/Dice%20Table_Exhibit%20Design.pdf' }],
    relevance: R,
    cover: 'media/dice-chart.webp',
  },
  {
    id: 'wsn',
    title: 'Reliable energy balance model for wireless sensor networks',
    short: 'Undergraduate research: fuzzy C-means cluster-head selection simulation.',
    years: '2017',
    sortYear: 2017,
    categories: ['Innovation'],
    status: 'completed',
    statusNote: 'Undergraduate research · talk at IISc Undergraduate Summer School (CSA)',
    context: 'Advisor: Ravendra Singh',
    question: null,
    role: 'Major undergraduate project: proposed and implemented a reliable energy-balance model extending published work by D.K. Lobiyal. Minor project: dynamic cluster-head selection with fuzzy C-means, implemented in the NetSim simulator.',
    method: [], evidence: ['IISc Undergraduate Summer School, CSA — undergraduate research project selected among the top 10.'],
    limitations: [], collaborators: ['Advisor: Ravendra Singh'],
    media: [
      { src: 'media/wsn-cover.webp', alt: 'Title page of the wireless sensor networks research report', caption: 'Research report, 2017.', provenance: OWNSITE },
      { src: 'media/wsn-talk-2017.webp', alt: 'Presentation of a slide titled Radio Energy Model', caption: 'Presenting the radio energy model.', provenance: OWNSITE },
    ],
    links: [{ label: 'Research report', url: 'https://iisc-scv.github.io/resume/document/major%20research%20project%20work%20mjpru.pdf' }],
    relevance: R,
    cover: 'media/wsn-talk-2017.webp',
    confirm: ['That the “Radio Energy Model” talk photo is from the 2017 CSA summer school'],
  },
  {
    id: 'pcm-run',
    title: 'PCM with RUN',
    short: 'A STEM learning game; TCS Game On! semifinalist.',
    years: '2016',
    sortYear: 2016,
    categories: ['Innovation'],
    status: 'completed',
    statusNote: 'TCS Game On! semifinalist',
    context: 'Undergraduate team project',
    question: null,
    role: 'Co-designed a STEM learning game (concept, levels and documentation).',
    method: [], evidence: [], limitations: [], collaborators: ['Soumendu Prasad Sinha (team, per design document)'],
    media: [
      { src: 'media/pcm-cover.webp', alt: 'Cover page of the PCM with RUN game design document', caption: 'Game design document.', provenance: OWNSITE },
      { src: 'media/pcm-flow.webp', alt: 'Game mechanics page with screen-flow diagram', caption: 'Mechanics and screen flow.', provenance: OWNSITE },
    ],
    links: [{ label: 'Design document', url: 'https://iisc-scv.github.io/resume/document/pcm%20with%20run%20game%20design.pdf' }],
    relevance: R,
    cover: 'media/pcm-cover.webp',
  },
  {
    id: 'wackchat',
    title: 'Wack Chat: a secure communication solution',
    short: 'Course project in computer security.',
    years: 'Spring 2024',
    sortYear: 2024.2,
    categories: ['Innovation'],
    status: 'completed',
    statusNote: 'Course project, Computer Security, OU',
    context: 'Team of four',
    question: null, role: null, method: [], evidence: [], limitations: [],
    collaborators: ['Teddy Diallo', 'Joshua Wiseman', 'Jamshed Karimnazarov'],
    media: [{ src: 'media/wackchat-ui.webp', alt: 'Report page showing Wack Chat login and sign-up screens', caption: 'Project report, interface page.', provenance: OWNSITE }],
    links: [{ label: 'Source code', url: 'https://github.com/XixWISExiX/WackChat' }],
    relevance: R,
    cover: 'media/wackchat-ui.webp',
  },
  {
    id: 'dbms-patient-network',
    title: 'Patient Assistant Network database system',
    short: 'A relational database for a patient-assistance non-profit: clients, volunteers, teams, donors and expenses, deployed on Azure SQL.',
    years: 'Fall 2024',
    sortYear: 2024.75,
    categories: ['Innovation'],
    status: 'completed',
    statusNote: 'Course project, Database Management Systems, OU',
    context: 'ER modelling · relational schemas · Azure SQL · storage-structure analysis',
    question: null,
    role: 'Individual project: designed the ER model and relational schemas, implemented the database on Azure SQL and analysed storage structures for its tables.',
    method: ['ER diagram with inheritance (client, volunteer, employee, donor) and many-to-many team relations; relational schemas; queries and storage-structure discussion (93-page report).'],
    evidence: [], limitations: ['Course project.'], collaborators: [],
    media: [{ src: 'media/dbms-er.webp', alt: 'Entity-relationship diagram of the Patient Assistant Network database', caption: 'ER diagram from the project report.', provenance: 'Applicant’s earlier website (iisc-scv.github.io/resume)' }],
    links: [{ label: 'Project report (PDF)', url: 'https://iisc-scv.github.io/resume/document/DBMS_Individual_Project.pdf' }],
    relevance: R,
    cover: 'media/dbms-er.webp',
  },
  {
    id: 'double-q-learning',
    title: 'Double Q-learning on Mountain Car',
    short: 'Reinforcement learning: implementing Double Q-learning on the Mountain Car control task and working on its learning rate.',
    years: '2019',
    sortYear: 2019.3,
    categories: ['Robotics'],
    status: 'completed',
    statusNote: 'Reinforcement Learning, IISc (proficiency certificate; Prof. Shalabh Bhatnagar)',
    glyph: 'Q(s, a)\n← r + γ max',
    context: 'Reinforcement learning · control',
    question: null,
    role: 'Implemented the Double Q-learning algorithm on the Mountain Car game and tried to improve its learning rate.',
    method: [], evidence: [], limitations: [], collaborators: ['Course advisor: Prof. Shalabh Bhatnagar (CSA, IISc)'],
    links: [{ label: 'Code', url: 'https://github.com/iisc-scv/Double-Q-learning-algorithm--Reinforcement-Learning-P' }],
    relevance: R,
  },
  {
    id: 'early-ml',
    title: 'Early machine-learning experiments',
    short: 'Handwritten-digit recognition with CNN, RNN and LSTM on MNIST; NN, k-NN and k-means on Iris; tumour classification (malignant vs benign).',
    years: '2017 – 2019',
    sortYear: 2018.2,
    categories: ['Imaging'],
    status: 'completed',
    statusNote: 'Deep Learning and Data Mining coursework, IISc',
    glyph: 'CNN · RNN\n· LSTM',
    context: 'IISc proficiency courses: Deep Learning (2018), Data Mining (2017)',
    question: null,
    role: 'Trained and compared CNN, RNN and LSTM models for MNIST digit recognition; implemented NN, k-NN and k-means on the Iris data set; trained a tumour-type classifier.',
    method: [], evidence: [], limitations: ['Coursework experiments.'], collaborators: [],
    links: [{ label: 'Deep-learning code', url: 'https://github.com/iisc-scv/Deep-Learning' }],
    relevance: R,
  },
  {
    id: 'radar-slam-article',
    glyph: 'lost in\nthe fog',
    title: 'Lost in the Fog: my journey into radar-based SLAM',
    short: 'Technical writing.',
    years: '—',
    sortYear: 2025,
    categories: ['Robotics', 'Spatial Intelligence'],
    status: 'completed',
    statusNote: 'Article',
    context: 'Medium',
    question: null, role: null, method: [], evidence: [], limitations: [], collaborators: [],
    links: [{ label: 'Article', url: 'https://medium.com/@subhashc.iisc/lost-in-the-fog-my-journey-into-radar-based-slam-c4232ff42fd3' }],
    relevance: R,
    confirm: ['Publication year of the article'],
  },
]

export const byId = (id: string) => projects.find((p) => p.id === id)

export interface Publication { key: string; authors: string; title: string; venue: string; status: Status; project?: string }
export const publications: Publication[] = [
  { key: 'C1', authors: 'Subhash Chandra and Doga Demirel', title: 'Run-Separated Early Warning of Visual Front-End Degradation Using Proprioceptive Disturbance', venue: 'IEEE SoutheastCon 2027', status: 'accepted', project: 'adaptive-slam' },
  { key: 'C2', authors: 'Subhash Chandra and Doga Demirel', title: 'Testing Synthetic Smoke Types: Dynamics Stability and Restoration Utility in Surgical Video', venue: 'IEEE SoutheastCon 2027', status: 'accepted', project: 'surgical-smoke' },
  { key: 'M1', authors: 'Subhash Chandra and Doga Demirel', title: 'PACE: Planner-Aware Consistency Evaluation of Occupancy Maps', venue: 'CVPR 2027', status: 'under-review', project: 'pace' },
  { key: 'M2', authors: 'Dervishan Sezer, Subhash Chandra, and Doruk Ayhan', title: 'FAIR-VR: Fault Attribution and Interaction Realism in Virtual Reality', venue: 'Medical XR Workshop, IEEE VR 2027', status: 'under-review', project: 'fair-vr' },
]

export const talks = [
  { date: 'Apr 21, 2026', title: 'Uncertainty-Aware Joint Speed–Exposure–Gain Control for Visual Simultaneous Localization and Mapping (SLAM)', where: 'M.S. exit research presentation, OU. Advisor: Doga Demirel.' },
  { date: 'Apr 2026', title: 'Lightning talk, SMART-TourBot', where: 'Agentic Web Showcase, Imagination in Action AI Summit at MIT' },
  { date: '2017', title: 'Reliable Energy Balance Model for Wireless Sensor Networks', where: 'Undergraduate Summer School, CSA, IISc' },
]

export const posters = [
  { term: 'Fall 2025', text: 'Subhash Chandra and Brandon Aviles. “SMART-TourBot: A Hybrid Deliberative–Reactive Tour Guide Robot for REPF B4 and DEH.” Intelligent Robotics, OU.', project: 'smart-tourbot' },
  { term: 'Fall 2024', text: '“Kimera: Simultaneous Localization and Mapping in Minicity.” Computer Vision for Autonomous Vehicles, OU.', project: 'kimera' },
  { term: 'Spring 2024', text: '“JetBot: An Autonomous Vehicle for Minicity.” Artificial Intelligence, OU.', project: 'jetbot' },
  { term: 'Spring 2024', text: 'Subhash Chandra, Teddy Diallo, Joshua Wiseman and Jamshed Karimnazarov. “Wack Chat: A Secure Communication Solution!” Computer Security, OU.', project: 'wackchat' },
]

export const service = [
  '2026 — Program Committee Member, Medical XR @ IEEE ISMAR 2026',
  '2026 — Peer Reviewer, Medical XR Workshop, IEEE VR 2027 (two manuscripts)',
  '2026 — Peer Reviewer, IEEE VR 2027',
  '2024 – 2026 — Research and Travel Grant Reviewer, Graduate Student Senate, OU — four review cycles',
]

/* Applicant-authored narrative (null = hidden publicly, shown as a writing prompt in edit mode). */
export const narrative = {
  /* From the applicant's Statement of Objectives (Dec 2026) */
  homeStatement: "Every perception system eventually meets conditions it was not designed for: low light, motion, smoke and clutter. Too often it fails silently, producing confident output from unreliable data. I approach this as a builder: I design sensing pipelines, deploy them on real hardware, and measure where they break." as string | null,
  vision: "At the Media Lab, I want to move from tuning existing sensors to inventing sensing systems that measure, report and act on their own uncertainty — for example, a low-cost camera that predicts when its next frames will be unusable and changes how it looks before the robot relying on it is misled.",
  closing: "Sensing systems that know when to doubt what they see — and that people can trust because of it.",
  whyMediaLab: "My work at OU has given me a research question and evidence that it is worth pursuing. What the question needs next is an environment where new sensing systems are invented, built and deployed with people, alongside the algorithms that run on them. Adaptive sensing must be validated exactly that way: by building systems, deploying them, and studying how they fail." as string | null,
  groups: [
    { name: 'Camera Culture', lead: 'Prof. Ramesh Raskar', key: 'cameraCulture' as const, preference: 1, projects: ['adaptive-slam', 'shape-growth', 'roboagent-guard'] },
    { name: 'Signal Kinetics', lead: 'Prof. Fadel Adib', key: 'signalKinetics' as const, preference: 2, projects: ['adaptive-slam', 'shape-growth'] },
    { name: 'Multisensory Intelligence', lead: 'Prof. Paul Pu Liang', key: 'multisensory' as const, preference: 3, projects: ['adaptive-slam', 'fair-vr', 'surgical-smoke'] },
  ],
  groupStatements: {
    cameraCulture: "Camera Culture’s mission of making the invisible visible is close to my question: how a camera can make its own unreliability visible. I would pursue uncertainty-aware active imaging for robots, and affordable 3D plant imaging with explicit confidence in the traits it measures. Project NANDA adds a further connection: verifiable trust.",
    signalKinetics: "Cameras degrade in smoke, darkness and clutter; RF sensing does not depend on light. I would bring a framework and evaluation methods for predicting when vision is about to fail; the group brings sensing that keeps working when it does. Together they pose a concrete question: how can a robot decide, from evidence, when to rely on RF sensing rather than vision?",
    multisensory: "My SoutheastCon result is fundamentally multisensory: a signal from the robot’s body predicts degradation in its vision. I have shown that the additional modality helps; I have not yet explained when and why. I would study how to quantify the information one modality adds to another, and how a model should reallocate trust across modalities as conditions change.",
  } as Record<string, string | null>,
}

/* Research threads, in the applicant's words (Statement of Objectives) */
export const threads = [
  { id: 'body', title: 'Predicting perception failure from the robot’s own body', projects: ['adaptive-slam', 'reactive-turtlebot', 'kimera'], groups: ['cameraCulture', 'signalKinetics', 'multisensory'] },
  { id: 'surgery', title: 'Degraded imagery in surgery', projects: ['surgical-smoke', 'fair-vr', 'evidence-tribunal'], groups: ['multisensory'] },
  { id: 'consequence', title: 'Evaluating perception by its consequences', projects: ['pace', 'privatemap-bench', 'smart-tourbot'], groups: ['cameraCulture'] },
  { id: 'trust', title: 'Building systems people can trust', projects: ['acavs', 'iisc-virtual-lab', 'heritage-digitization', 'shape-growth', 'roboagent-guard'], groups: ['cameraCulture', 'signalKinetics'] },
]

/* M.S. coursework (from the unofficial transcript); degree conferred 15 May 2026 */
export const coursework = [
  'Intro to Intelligent Robotics', 'Vision for Autonomous Vehicles', 'Machine Learning Fundamentals', 'Artificial Intelligence',
  'Algorithm Analysis', 'Computer Security', 'Cryptography', 'Database Management Systems', 'Software Engineering Processes', 'Independent Studies (research)',
]

/* Advisors and mentors (from the CV and the earlier website) */
export const mentors = [
  { name: 'Prof. Doga Demirel', role: 'Ph.D. and M.S. exit-research advisor', where: 'School of Computer Science, University of Oklahoma' },
  { name: 'Prof. Golnaz Habibi', role: 'Master’s research advisor (AIROU Lab)', where: 'University of Oklahoma', url: 'https://airou.cs.ou.edu/airou/team/subhash-chandra/' },
  { name: 'Prof. N. Balakrishnan', role: 'Supervisor, ACAVS', where: 'SERC, Indian Institute of Science', url: 'http://www.serc.iisc.ac.in/faculty/prof-n-balakrishnan/' },
  { name: 'Prof. B. Gurumoorthy', role: 'PI, virtual physics laboratory', where: 'CPDM, Indian Institute of Science', url: 'https://cpdm.iisc.ac.in/cpdm/facultyprofile.php?name=3' },
  { name: 'Prof. Pradipta Biswas', role: 'Supervisor', where: 'CPDM, Indian Institute of Science', url: 'https://cpdm.iisc.ac.in/cpdm/facultyprofile.php?name=14' },
  { name: 'Prof. Shalabh Bhatnagar', role: 'Reinforcement Learning course advisor', where: 'CSA, Indian Institute of Science', url: 'https://www.csa.iisc.ac.in/~shalabh/' },
  { name: 'Prof. Amit Apte', role: 'Summer research mentor', where: 'ICTS-TIFR' },
  { name: 'Prof. Ravendra Singh', role: 'Undergraduate research advisor', where: 'IET, MJP Rohilkhand University', url: 'http://mjpru.ac.in/pdf/faculty/RSCsit.pdf' },
  { name: 'Prof. Brajesh Kumar', role: 'Undergraduate supervisor', where: 'IET, MJP Rohilkhand University', url: 'http://mjpru.ac.in/pdf/faculty/BrajeshKumar29082022.pdf' },
]

/* From the earlier website's introduction */
export const interests = ['Cricket', 'Soft music', 'Writing poetry', 'Cooking new dishes', 'Time in nature']

export const earlierSites = [
  { label: 'Main academic site', url: '../' },
  { label: 'Gallery', url: '../gallary.html' },
  { label: 'Web development portfolio', url: 'https://subhashchandra001.github.io/subhash-chandra/index3.html' },
  { label: 'NLP research page', url: 'https://subhashchandra001.github.io/subhash-chandra/NLP.html' },
]
