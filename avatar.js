// Avatar 3D Rian, dibangun dari primitif three.js (tanpa file model eksternal).
// Rian berdiri di ambang jendela di hero. Saat pengunjung scroll ke bawah, ia membungkuk,
// meloncat keluar dari jendela, melayang turun, lalu mendarat di dock kanan bawah dan mulai
// memandu pengunjung per section. Scroll ke atas: ia loncat kembali ke jendela.
// Tampilan mengikuti turnaround sheet (jaket bomber navy, kaos putih, lanyard, chino gelap, sneakers putih).
// Three.js dimuat lokal, bukan dari CDN.
import * as THREE from './assets/vendor/three.module.min.js';

const stage = document.getElementById('avatar-stage');
const canvas = document.getElementById('avatar-canvas');
const dock = document.getElementById('avatar-dock');

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (x) => x * x * (3 - 2 * x);
const seg = (v, a, b) => clamp((v - a) / (b - a), 0, 1);

// Ukuran tubuh (satuan dunia). Kepala sekitar y = 0, pinggul di HIP_Y, telapak sepatu di GROUND.
const HIP_Y = -3.9;
const LEG = 1.55; // panjang paha dan betis
const GROUND = HIP_Y - 0.05 - 2 * LEG - 0.42;

// Bingkai kamera: seluruh badan di jendela hero (rasio 3:4) dan di dock.
const TAN = Math.tan(THREE.MathUtils.degToRad(17)); // fov 34
const HERO_H = 10.4;
const HERO_BOX = { x0: -3.9, x1: 3.9, y0: GROUND - 0.105 * HERO_H, y1: GROUND - 0.105 * HERO_H + HERO_H };
const DOCK_BOX = { x0: -3.9, x1: 3.1, y0: GROUND - 0.3, y1: GROUND - 0.3 + 9.2 };
const DOCK_ASPECT = (DOCK_BOX.x1 - DOCK_BOX.x0) / (DOCK_BOX.y1 - DOCK_BOX.y0);

// Lompatan: q berjalan 0 (di jendela) sampai 1 (di dock). Urutannya simetris supaya
// loncat kembali ke jendela memakai gerak yang sama dengan arah sebaliknya.
const DUR_OUT = 1.7;
const DUR_IN = 1.5;
const T_CROUCH = 0.17;
const T_TAKEOFF = 0.26;
const T_LAND = 0.74;
const T_IMPACT = 0.83;

// Isi narasi. Pose dan teks mengikuti section yang sedang terbaca.
const STEPS = [
  { id: 'hero', pose: 'wave', text: 'Halo, saya Rian. Saya antar Anda keliling portofolio ini.' },
  { id: 'standards', pose: 'point', text: 'Ini stack dan standar kerja saya: front-end, mobile, backend, dan AI/ML.' },
  { id: 'experience', pose: 'explain', text: 'Saya magang sebagai Android Developer di CV. Technopartner Indonesia, Yogyakarta, September sampai Desember 2023.' },
  { id: 'projects', pose: 'sweep', text: 'Tiga proyek utama: GaestroCare, SoilMatch, dan Safety Reading. Semuanya punya live demo.' },
  { id: 'certificates', pose: 'chest', text: 'Sertifikat saya ada di sini. Klik salah satu untuk melihat dokumennya.' },
  { id: 'contact', pose: 'wave', text: 'Silakan unduh CV atau hubungi saya untuk jadwal wawancara.' },
];

// Pose lengan: [abduksi, tekuk siku ke samping, ayun bahu ke depan, tekuk siku ke depan] (radian).
const REST = [0.1, -0.2, 0, -0.18];
const POSE = {
  rest: { L: REST, R: REST },
  wave: { L: REST, R: [1.85, 1.2, 0, 0] },
  greet: { L: REST, R: [0.75, 2.35, 0, 0] }, // lambaian rendah, muat di dalam jendela
  point: { L: [1.32, 0.05, -0.12, 0], R: REST },
  explain: { L: [0.5, 0, -0.2, -1.0], R: [0.5, 0, -0.2, -1.0] },
  sweep: { L: [1.1, 0, -0.1, -0.05], R: [0.5, 0, -0.2, -0.9] },
  chest: { L: REST, R: [0.35, -2.2, -0.25, -0.3] },
};
// Lengan saat berjongkok (diayun ke belakang) dan saat melayang (terangkat).
const ARMS_CROUCH = [0.3, -0.1, 0.8, -0.3];
const ARMS_AIR = { L: [2.35, 0.45, -0.15, -0.1], R: [2.65, 0.55, -0.15, -0.1] };
const ZERO = [0, 0, 0, 0];
// Gerak berulang di atas pose dasar (tidak diredam).
const OSC = {
  wave: (t) => ({ R: [0, 0.32 * Math.sin(t * 8), 0, 0] }),
  greet: (t) => ({ R: [0, 0.3 * Math.sin(t * 8), 0, 0] }),
  point: (t) => ({ L: [0.04 * Math.sin(t * 2.4), 0, 0, 0] }),
  explain: (t) => ({ L: [0, 0, 0, 0.14 * Math.sin(t * 2.2)], R: [0, 0, 0, -0.14 * Math.sin(t * 2.2)] }),
  sweep: (t) => ({ L: [0.16 + 0.16 * Math.sin(t * 1.5), 0, 0, 0] }),
  chest: (t) => ({ R: [0, 0, 0, 0.04 * Math.sin(t * 2)] }),
};

if (stage && canvas && dock) {
  init();
}

function init() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bubble = document.getElementById('avatar-bubble');
  const bubbleText = document.getElementById('avatar-bubble-text');
  const hitBtn = document.getElementById('avatar-dock-hit');
  const closeBtn = document.getElementById('avatar-dock-close');
  const openBtn = document.getElementById('avatar-dock-open');
  const header = document.querySelector('header');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (err) {
    stage.dataset.state = 'fallback';
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

  // ---------- Cahaya ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ccff, 2.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(2.5, 3.5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db8ff, 1.4);
  rim.position.set(-4, 1.5, -3);
  scene.add(rim);

  // ---------- Material (warna diambil dari turnaround sheet) ----------
  const std = (color, rough = 0.62) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
  const skin = std(0xd69a72, 0.68);
  const skinShade = std(0xbf8460, 0.72);
  const hairMat = std(0x0d0d10, 0.45);
  const eyeWhite = std(0xf7f4ef, 0.35);
  const irisMat = std(0x4a2a1a, 0.3);
  const pupilMat = std(0x0b0708, 0.25);
  const tee = std(0xf4f4f1, 0.7);
  const NAVY = 0x2a3a6e;
  const NAVY_RIB = 0x1d2850;
  const pants = std(0x23262f, 0.72);
  const sneaker = std(0xf3f3f0, 0.55);
  const sole = std(0xe2e2de, 0.6);
  const lanyardMat = std(0x1b2547, 0.5);
  const badgeMat = std(0xf8f8f6, 0.45);
  const badgeInk = std(0xb8bfcc, 0.5);

  // Celah jaket yang terbuka (tanpa resleting): kaos putih terlihat di bagian depan.
  const SLIT = 0.3;
  const slitLocal = [
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), -SLIT),
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -SLIT),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
    new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.05),
  ];
  const slitWorld = slitLocal.map((p) => p.clone());
  const clipped = (color, rough) => {
    const m = std(color, rough);
    m.clippingPlanes = slitWorld;
    m.clipIntersection = true;
    return m;
  };
  const jacket = clipped(NAVY, 0.6);
  const jacketRib = clipped(NAVY_RIB, 0.7);
  const sleeve = std(NAVY, 0.6);
  const sleeveRib = std(NAVY_RIB, 0.7);

  const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    return m;
  };

  // ---------- Struktur ----------
  const root = new THREE.Group(); // naik turun saat berjongkok
  scene.add(root);
  const hip = new THREE.Group(); // pivot pinggul: kaki, pelvis, dan tubuh atas
  hip.position.y = HIP_Y;
  root.add(hip);
  const upper = new THREE.Group(); // condong ke depan dari pinggul
  hip.add(upper);
  const body = new THREE.Group(); // koordinat tubuh atas: kepala di sekitar y = 0
  body.position.y = -HIP_Y;
  upper.add(body);

  // Bayangan di lantai (sill di hero, tepi layar di dock)
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(15,23,42,0.55)');
    grad.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.9),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, GROUND + 0.02, 0.1);
  scene.add(shadow);

  // Torso atas: jaket bomber dan kaos di dalamnya
  const torsoGeo = new THREE.CapsuleGeometry(0.55, 1.1, 12, 40);
  const torsoJacket = mesh(torsoGeo, jacket, 0, -1.9, 0);
  torsoJacket.rotation.z = Math.PI / 2;
  // Capsule tegak (sumbu Y) diputar 90° di Z agar membentang horizontal sebagai bahu.
  // Skala lokal: x jadi tinggi dada, z jadi kedalaman dada.
  torsoJacket.scale.set(1.9, 1, 0.8);
  body.add(torsoJacket);

  const torsoTee = mesh(torsoGeo, tee, 0, -1.9, 0);
  torsoTee.rotation.z = Math.PI / 2;
  torsoTee.scale.set(1.9 * 0.97, 0.985, 0.8 * 0.97);
  body.add(torsoTee);

  // Badan bawah jaket dan kaos sampai pinggul
  const skirtJacket = mesh(new THREE.CylinderGeometry(0.94, 0.88, 1.9, 40, 1), jacket, 0, -2.83, 0);
  skirtJacket.scale.z = 0.42;
  body.add(skirtJacket);
  const skirtTee = mesh(new THREE.CylinderGeometry(0.91, 0.85, 1.96, 40, 1), tee, 0, -2.86, 0);
  skirtTee.scale.z = 0.4;
  body.add(skirtTee);
  const hem = mesh(new THREE.CylinderGeometry(0.885, 0.885, 0.2, 40, 1), jacketRib, 0, -3.76, 0);
  hem.scale.z = 0.435;
  body.add(hem);

  // Lanyard dan ID badge mengikuti lengkung dada
  const zTee = (y) => {
    const r = (y + 1.9) / (1.045 * 0.985);
    return 0.427 * Math.sqrt(Math.max(0, 1 - r * r));
  };
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.27, -0.98, zTee(-0.98) + 0.035),
      new THREE.Vector3(s * 0.17, -1.6, zTee(-1.6) + 0.03),
      new THREE.Vector3(s * 0.03, -2.3, zTee(-2.3) + 0.03),
    ]);
    body.add(mesh(new THREE.TubeGeometry(curve, 16, 0.024, 6, false), lanyardMat));
  }
  const badge = new THREE.Group();
  badge.position.set(0, -2.66, zTee(-2.66) + 0.04);
  badge.rotation.x = 0.28;
  badge.add(mesh(new THREE.BoxGeometry(0.46, 0.66, 0.035), badgeMat));
  badge.add(mesh(new THREE.BoxGeometry(0.14, 0.07, 0.045), lanyardMat, 0, 0.36, 0));
  badge.add(mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), badgeInk, 0, 0.1, 0.004));
  badge.add(mesh(new THREE.BoxGeometry(0.2, 0.03, 0.04), badgeInk, -0.04, 0.02, 0.004));
  badge.add(mesh(new THREE.BoxGeometry(0.12, 0.12, 0.04), badgeInk, 0, -0.18, 0.004));
  body.add(badge);

  // Leher, kerah kaos (crew neck), dan kerah rib jaket
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.235, 0.55, 28), skinShade, 0, -0.72, 0.02));
  const crew = mesh(new THREE.TorusGeometry(0.255, 0.042, 12, 36), tee, 0, -0.97, 0.03);
  crew.rotation.x = Math.PI / 2;
  crew.scale.set(1, 1.05, 1);
  body.add(crew);
  const collar = mesh(new THREE.TorusGeometry(0.33, 0.085, 14, 40), sleeveRib, 0, -0.93, -0.02);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1, 1.1, 1);
  body.add(collar);

  // ---------- Lengan ----------
  // side: -1 = sisi kiri layar, +1 = sisi kanan layar.
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.04, -1.5, 0);
    const cap = mesh(new THREE.SphereGeometry(0.235, 24, 18), sleeve);
    const upperArm = mesh(new THREE.CapsuleGeometry(0.19, 0.92, 8, 20), sleeve, 0, -0.65, 0);

    const elbow = new THREE.Group();
    elbow.position.y = -1.3;
    const joint = mesh(new THREE.SphereGeometry(0.175, 20, 14), sleeve);
    const fore = mesh(new THREE.CapsuleGeometry(0.16, 0.7, 8, 20), sleeve, 0, -0.53, 0);
    const cuff = mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.13, 24), sleeveRib, 0, -1.0, 0);

    const hand = new THREE.Group();
    hand.position.y = -1.16;
    const palm = mesh(new THREE.SphereGeometry(0.19, 20, 16), skin, 0, -0.1, 0);
    palm.scale.set(0.95, 1.2, 0.7);
    const thumb = mesh(new THREE.CapsuleGeometry(0.05, 0.1, 4, 8), skin, -side * 0.17, -0.04, 0.06);
    thumb.rotation.z = side * 0.35;
    hand.add(palm, thumb);
    for (let i = 0; i < 4; i++) {
      const finger = mesh(new THREE.CapsuleGeometry(0.036, 0.12 - Math.abs(i - 1.5) * 0.01, 4, 8), skin, -0.1 + i * 0.067, -0.34, 0.03);
      finger.rotation.x = -0.28;
      hand.add(finger);
    }

    elbow.add(joint, fore, cuff, hand);
    shoulder.add(cap, upperArm, elbow);
    body.add(shoulder);
    return { side, shoulder, elbow };
  };
  const arms = { L: makeArm(-1), R: makeArm(1) };
  const armNow = { L: [...REST], R: [...REST] };

  // ---------- Pinggul dan kaki ----------
  const pelvis = mesh(new THREE.CylinderGeometry(0.85, 0.83, 0.62, 36, 1), pants, 0, -0.18, 0);
  pelvis.scale.z = 0.44;
  hip.add(pelvis);

  const makeLeg = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.43, -0.05, 0);
    g.add(mesh(new THREE.SphereGeometry(0.34, 24, 18), pants));
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.285, LEG, 24, 1), pants, 0, -LEG / 2, 0));

    const knee = new THREE.Group();
    knee.position.y = -LEG;
    knee.add(mesh(new THREE.SphereGeometry(0.285, 24, 18), pants));
    knee.add(mesh(new THREE.CylinderGeometry(0.285, 0.215, LEG, 24, 1), pants, 0, -LEG / 2, 0));
    knee.add(mesh(new THREE.SphereGeometry(0.215, 20, 14), pants, 0, -LEG, 0));

    const foot = new THREE.Group();
    foot.position.y = -LEG;
    const upperShoe = mesh(new THREE.CapsuleGeometry(0.27, 0.5, 8, 18), sneaker, 0, -0.2, 0.3);
    upperShoe.rotation.x = Math.PI / 2;
    upperShoe.scale.set(1, 1, 0.8);
    const sl = mesh(new THREE.CapsuleGeometry(0.29, 0.52, 6, 18), sole, 0, -0.37, 0.3);
    sl.rotation.x = Math.PI / 2;
    sl.scale.set(1, 1, 0.2);
    foot.add(upperShoe, sl);
    knee.add(foot);
    g.add(knee);
    hip.add(g);
    return { side, thigh: g, knee, foot };
  };
  const legs = { L: makeLeg(-1), R: makeLeg(1) };

  // ---------- Kepala ----------
  const head = new THREE.Group();
  head.position.set(0, -0.52, 0.02); // pivot di pangkal leher
  body.add(head);

  const headCore = new THREE.Group();
  headCore.position.set(0, 0.52, 0); // pusat kepala relatif pivot
  headCore.scale.setScalar(1.14);
  head.add(headCore);

  // Tengkorak: bola yang bagian bawahnya dipersempit agar rahang/dagu lebih runcing
  const skullGeo = new THREE.SphereGeometry(0.62, 64, 48);
  const pos = skullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0) {
      const f = 1 - 0.3 * Math.pow(-y / 0.62, 1.4);
      pos.setX(i, pos.getX(i) * f);
      pos.setZ(i, pos.getZ(i) * (0.9 + 0.1 * f));
    }
  }
  skullGeo.computeVertexNormals();
  const skull = mesh(skullGeo, skin);
  skull.scale.set(0.9, 1.1, 0.94);
  headCore.add(skull);

  // Telinga
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.11, 20, 16), skin, s * 0.56, -0.04, -0.02);
    ear.scale.set(0.5, 1.05, 0.75);
    ear.rotation.z = s * -0.12;
    headCore.add(ear);
  }

  // Rambut: tutup kepala miring ke belakang + jambul depan yang disisir ke samping
  const hair = new THREE.Group();
  const hairCap = mesh(new THREE.SphereGeometry(0.655, 56, 36, 0, Math.PI * 2, 0, Math.PI * 0.47), hairMat, 0, 0.02, -0.04);
  hairCap.scale.set(0.935, 1.05, 1.0);
  hairCap.rotation.x = -0.34;
  hair.add(hairCap);
  const quiff = mesh(new THREE.SphereGeometry(0.34, 32, 24), hairMat, -0.05, 0.5, 0.15);
  quiff.scale.set(1.35, 0.3, 0.9);
  quiff.rotation.set(-0.55, 0, -0.14);
  hair.add(quiff);
  const sideL = mesh(new THREE.SphereGeometry(0.17, 20, 16), hairMat, -0.5, 0.18, -0.02);
  sideL.scale.set(0.45, 1.25, 1.1);
  const sideR = sideL.clone();
  sideR.position.x = 0.5;
  hair.add(sideL, sideR);
  headCore.add(hair);

  // Alis
  const brows = [];
  for (const s of [-1, 1]) {
    const brow = mesh(new THREE.BoxGeometry(0.22, 0.048, 0.05), hairMat, s * 0.21, 0.125, 0.555);
    brow.rotation.z = s * 0.05;
    headCore.add(brow);
    brows.push(brow);
  }

  // Mata: bola putih + iris cokelat (iris bergeser mengikuti pandangan, grup mata menipis saat kedip)
  const eyes = new THREE.Group();
  const eyeUnits = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.2, -0.015, 0.535);
    const white = mesh(new THREE.SphereGeometry(0.068, 24, 18), eyeWhite);
    white.scale.set(1.12, 1.0, 0.6);
    const gaze = new THREE.Group();
    gaze.position.z = 0.03;
    const iris = mesh(new THREE.SphereGeometry(0.046, 20, 16), irisMat);
    iris.scale.set(1, 1, 0.45);
    const pupil = mesh(new THREE.SphereGeometry(0.024, 14, 12), pupilMat, 0, 0, 0.012);
    pupil.scale.set(1, 1, 0.5);
    const glint = mesh(new THREE.SphereGeometry(0.012, 10, 8), eyeWhite, 0.016, 0.018, 0.026);
    gaze.add(iris, pupil, glint);
    e.add(white, gaze);
    eyes.add(e);
    eyeUnits.push({ e, gaze });
  }
  headCore.add(eyes);

  // Hidung
  const nose = mesh(new THREE.SphereGeometry(0.085, 24, 18), skinShade, 0, -0.15, 0.575);
  nose.scale.set(1.0, 0.95, 0.85);
  headCore.add(nose);
  const bridge = mesh(new THREE.CapsuleGeometry(0.03, 0.14, 6, 12), skin, 0, -0.04, 0.57);
  headCore.add(bridge);

  // Mulut: senyum tipis; saat berbicara atau melayang, mulut terbuka
  const lipMat = std(0x8a4b43, 0.5);
  const arc = 1.05;
  const smile = mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 28, arc), lipMat, 0, -0.2, 0.54);
  smile.rotation.z = -Math.PI / 2 - arc / 2;
  headCore.add(smile);
  const mouthOpen = mesh(new THREE.SphereGeometry(0.075, 20, 14), std(0x4a1d1b, 0.5), 0, -0.225, 0.535);
  mouthOpen.scale.set(1.1, 0.01, 0.35);
  headCore.add(mouthOpen);

  // ---------- Tampilan canvas (posisi di layar) ----------
  const view = { w: 0, h: 0, cx: 0, cy: 0 };
  let curW = 0;
  let curH = 0;
  let dockW = 0;
  let dockHidden = false;
  try {
    dockHidden = sessionStorage.getItem('avatar-dock-hidden') === '1';
  } catch (err) {
    /* penyimpanan tidak tersedia: abaikan */
  }

  // ---------- Input: kursor + sentuhan ----------
  const target = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let lastInput = -1e9;
  let touching = false;

  const setTarget = (clientX, clientY) => {
    const range = Math.max(window.innerWidth, window.innerHeight) * 0.5;
    target.x = clamp((clientX - view.cx) / range, -1, 1);
    target.y = clamp((clientY - view.cy) / range, -1, 1);
    lastInput = performance.now();
  };

  window.addEventListener('pointermove', (e) => setTarget(e.clientX, e.clientY), { passive: true });
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'mouse') touching = true;
      setTarget(e.clientX, e.clientY);
    },
    { passive: true }
  );
  const release = () => {
    touching = false;
    lastInput = performance.now();
  };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });

  // ---------- Balon narasi ----------
  let bubbleTimer = 0;
  let talkUntil = 0;
  const hideBubble = () => {
    window.clearTimeout(bubbleTimer);
    bubble.classList.remove('is-open');
  };
  const showBubble = (i) => {
    bubbleText.textContent = STEPS[i].text;
    bubble.classList.add('is-open');
    window.clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(hideBubble, 7000);
    talkUntil = performance.now() + Math.min(3200, 700 + STEPS[i].text.length * 28);
  };

  // ---------- Interaksi ----------
  let nod = 0;
  let q = 0; // 0 = di jendela, 1 = di dock
  let want = 0;
  let activeIdx = 0;
  const hit = () => {
    nod = 1;
    if (q > 0.99 && !dockHidden) showBubble(activeIdx);
  };
  stage.addEventListener('click', (e) => {
    if (!e.target.closest('button')) hit();
  });
  hitBtn?.addEventListener('click', hit);

  closeBtn?.addEventListener('click', () => {
    dockHidden = true;
    hideBubble();
    try {
      sessionStorage.setItem('avatar-dock-hidden', '1');
    } catch (err) {
      /* abaikan */
    }
    schedule();
  });
  openBtn?.addEventListener('click', () => {
    dockHidden = false;
    pendingBubble = true;
    try {
      sessionStorage.removeItem('avatar-dock-hidden');
    } catch (err) {
      /* abaikan */
    }
    schedule();
  });

  // ---------- Loop ----------
  const sections = STEPS.map((s) => document.getElementById(s.id));
  let running = false;
  let last = performance.now();
  let lastRender = 0;
  let lastCheck = -1e9;
  let blinkAt = last + 2200;
  let blinkT = -1;
  let ready = false;
  let greetUntil = 0;
  let shownIdx = -1;
  let pendingBubble = false;
  let wasDocked = false;
  let lastScrollY = window.scrollY;
  let dirY = window.scrollY;
  let dir = 0;
  let lean = 0;
  const p0 = { cx: 0, cy: 0, w: 0, h: 0 }; // titik awal lompatan (bingkai jendela)

  const frameCamera = (box, aspect) => {
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    const d = Math.max(h / (2 * TAN), w / (2 * TAN * aspect));
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    camera.position.set(cx, cy, d);
    camera.lookAt(cx, cy, 0);
  };

  const frame = (now) => {
    running = false;
    if (document.hidden) return;

    // Hemat daya: 30 fps saat diam di dock.
    const gap = !ready ? 0 : q > 0.999 && !reduceMotion ? 33 : 0;
    if (now - lastRender < gap - 3) {
      schedule();
      return;
    }
    lastRender = now;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = now / 1000;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // --- Posisi jendela (bingkai hero) dan seberapa banyak yang terlihat ---
    const sr = stage.getBoundingClientRect();
    const headerBottom = header ? Math.max(header.getBoundingClientRect().bottom, 0) : 0;
    const visTop = Math.max(sr.top, headerBottom);
    const visBot = Math.min(sr.bottom, vh);
    const vis = sr.height > 0 ? Math.max(0, visBot - visTop) / sr.height : 0;
    const photo = stage.dataset.view === 'photo';

    // --- Arah scroll (dengan jeda 24 px supaya getaran kecil tidak dihitung) ---
    const sy = window.scrollY;
    const vel = dt > 0 ? (sy - lastScrollY) / dt : 0;
    lastScrollY = sy;
    if (sy > dirY + 24) {
      dir = 1;
      dirY = sy;
    } else if (sy < dirY - 24) {
      dir = -1;
      dirY = sy;
    } else if ((dir > 0 && sy > dirY) || (dir < 0 && sy < dirY)) {
      dirY = sy;
    }

    // --- Mau di jendela atau di dock? Scroll ke bawah: loncat keluar. Scroll ke atas: kembali masuk. ---
    if (!ready) {
      want = sy > 40 && sr.top < vh * 0.5 ? 1 : 0;
      q = want;
    } else if (want === 0 && dir > 0 && sy > 40 && sr.top < vh * 0.5) {
      want = 1;
    } else if (want === 1 && dir < 0 && vis >= 0.9) {
      want = 0;
    }

    // Tanpa animasi lompat: gerak dikurangi, avatar disembunyikan, tampilan foto, atau jendela di luar layar.
    const instant = reduceMotion || dockHidden || photo || (vis < 0.04 && (q === 0 || q === 1));
    if (instant) q = want;
    else if (want > q) q = Math.min(1, q + dt / DUR_OUT);
    else if (want < q) q = Math.max(0, q - dt / DUR_IN);
    if (window.__forceQ !== undefined) q = window.__forceQ; // hook uji headless

    // --- Fase lompatan ---
    let crouch = 0; // berjongkok (sebelum loncat atau saat mendarat)
    let air = 0; // melayang
    let f = 0; // kemajuan terbang 0..1
    if (q <= T_CROUCH) {
      crouch = smooth(q / T_CROUCH);
    } else if (q < T_TAKEOFF) {
      const u = smooth(seg(q, T_CROUCH, T_TAKEOFF));
      crouch = 1 - u;
      air = u;
    } else if (q <= T_LAND) {
      air = 1;
      f = seg(q, T_TAKEOFF, T_LAND);
    } else if (q < T_IMPACT) {
      const u = smooth(seg(q, T_LAND, T_IMPACT));
      air = 1 - u;
      crouch = u;
      f = 1;
    } else {
      const u = seg(q, T_IMPACT, 1);
      crouch = Math.max(0, 1 - smooth(u) - 0.12 * Math.sin(u * Math.PI) * (1 - u));
      f = 1;
    }
    // Berjongkok tepat di tepi: q = 0 dan q = 1 berdiri tegak
    if (q <= 0) crouch = 0;
    if (q >= 1) crouch = 0;
    const docked = q > 0.999;

    // --- Geometri canvas: bingkai jendela -> busur lompatan -> dock ---
    if (q <= T_TAKEOFF || want === 0) {
      p0.cx = sr.left + sr.width / 2;
      p0.cy = sr.top + sr.height / 2;
      p0.w = sr.width;
      p0.h = sr.height;
    }
    const dh = Math.round(clamp(vh * 0.3, 200, 290));
    const dw = Math.round(dh * DOCK_ASPECT);
    const dcx = vw - 6 - dw / 2;
    const dcy = vh - dh / 2;
    const ef = smooth(f);
    const hop = clamp(vh * 0.06, 30, 60);
    const bump = 1 + 0.12 * Math.sin(Math.PI * f);
    const w = Math.max(2, Math.round(lerp(p0.w, dw, ef) * bump));
    const h = Math.max(2, Math.round(lerp(p0.h, dh, ef) * bump));
    const cx = lerp(p0.cx, dcx, ef);
    const cy = lerp(p0.cy, dcy, f * f) - hop * Math.sin(Math.PI * f);
    const x = cx - w / 2;
    const y = cy - h / 2;
    view.w = w;
    view.h = h;
    view.cx = cx;
    view.cy = cy - h * 0.3;
    canvas.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (w !== curW || h !== curH) {
      curW = w;
      curH = h;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      renderer.setSize(w, h, false);
    }
    if (dw !== dockW) {
      dockW = dw;
      dock.style.setProperty('--dock-w', `${dw}px`);
      dock.style.setProperty('--dock-h', `${dh}px`);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frameCamera(
      {
        x0: lerp(HERO_BOX.x0, DOCK_BOX.x0, ef),
        x1: lerp(HERO_BOX.x1, DOCK_BOX.x1, ef),
        y0: lerp(HERO_BOX.y0, DOCK_BOX.y0, ef),
        y1: lerp(HERO_BOX.y1, DOCK_BOX.y1, ef),
      },
      w / h
    );

    // --- Keterlihatan ---
    let op = 1;
    if (photo) op = docked ? 1 : 0;
    else if (dockHidden) op = docked ? 0 : 1;
    canvas.style.opacity = ready ? op.toFixed(2) : '0';
    dock.dataset.active = String(ready && !dockHidden && docked);
    if (openBtn) openBtn.dataset.show = String(ready && dockHidden && docked);
    stage.dataset.away = String(q > T_TAKEOFF);

    // --- Section aktif dan balon ---
    if (now - lastCheck > 100) {
      lastCheck = now;
      let idx = 0;
      sections.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= vh * 0.45) idx = i;
      });
      activeIdx = idx;
    }
    if (activeIdx !== shownIdx) {
      shownIdx = activeIdx;
      pendingBubble = true;
    }
    if (docked && !wasDocked) pendingBubble = true;
    wasDocked = docked;
    if (pendingBubble && ready && docked && !dockHidden) {
      showBubble(activeIdx);
      pendingBubble = false;
    }
    if ((!docked || dockHidden) && bubble.classList.contains('is-open')) hideBubble();

    // --- Pandangan: ikuti kursor; bila diam, menoleh ke isi halaman (kiri) saat di dock ---
    const idle = !touching && now - lastInput > 3200;
    let tx = target.x;
    let ty = target.y;
    if (idle) {
      if (docked) {
        tx = reduceMotion ? -0.5 : -0.5 + Math.sin(t * 0.6) * 0.1;
        ty = 0.04;
      } else {
        tx = reduceMotion ? 0 : Math.sin(t * 0.55) * 0.32;
        ty = reduceMotion ? 0 : Math.sin(t * 0.4 + 1) * 0.1;
      }
    }
    const flying = 1 - air * 0.85;
    tx *= flying;
    ty *= flying;
    const k = 1 - Math.exp(-7 * dt);
    look.x += (tx - look.x) * k;
    look.y += (ty - look.y) * k;

    // --- Condong ke arah scroll ---
    const leanTarget = reduceMotion ? 0 : clamp(vel / 1600, -1, 1);
    lean += (leanTarget - lean) * (1 - Math.exp(-6 * dt));

    // --- Badan: jongkok, condong, melayang ---
    const ca = 0.85 * crouch;
    const drop = 2 * LEG * (1 - Math.cos(ca));
    root.position.y = -drop;
    upper.rotation.x = 0.38 * crouch + air * 0.1;
    hip.rotation.x = air * 0.32 * Math.sin(Math.PI * clamp(f * 1.05, 0, 1)) + air * 0.05;
    hip.rotation.z = air * -0.12 * Math.sin(Math.PI * f * 2);

    head.rotation.y = look.x * 0.6;
    head.rotation.x = look.y * 0.32 + lean * 0.3 - 0.18 * crouch + air * 0.12;
    head.rotation.z = -look.x * 0.05;
    body.rotation.y = look.x * 0.16;
    eyeUnits.forEach(({ gaze }) => {
      gaze.position.x = look.x * 0.022;
      gaze.position.y = -look.y * 0.018;
    });

    // --- Kaki ---
    const tuck = Math.pow(Math.sin(Math.PI * clamp(f, 0, 1)), 0.8);
    for (const name of ['L', 'R']) {
      const leg = legs[name];
      const left = leg.side < 0;
      const fwd = crouch * 0.85 + air * tuck * (left ? 0.95 : 0.35);
      const bend = crouch * 1.7 + air * tuck * (left ? 1.45 : 1.05);
      leg.thigh.rotation.x = -fwd;
      leg.knee.rotation.x = bend;
      leg.foot.rotation.x = (fwd - bend) * (1 - air) + air * 0.5;
    }

    // --- Lengan: pose section di dock, ayun saat jongkok, terangkat saat melayang ---
    if (greetUntil === 0 && ready) greetUntil = now + 3500;
    const poseName = docked ? STEPS[activeIdx].pose : q === 0 && now < greetUntil ? 'greet' : 'rest';
    const base = POSE[poseName];
    const osc = reduceMotion || !OSC[poseName] || crouch + air > 0 ? {} : OSC[poseName](t);
    const ak = 1 - Math.exp(-(crouch + air > 0 ? 14 : 6) * dt);
    const rest = 1 - crouch - air;
    for (const name of ['L', 'R']) {
      const cur = armNow[name];
      const goal = base[name];
      const o = osc[name] || ZERO;
      const flyArm = ARMS_AIR[name];
      for (let i = 0; i < 4; i++) {
        const g = goal[i] * rest + ARMS_CROUCH[i] * crouch + flyArm[i] * air;
        cur[i] += (g - cur[i]) * ak;
      }
      const arm = arms[name];
      arm.shoulder.rotation.set(cur[2] + o[2], 0, arm.side * (cur[0] + o[0]));
      arm.elbow.rotation.set(cur[3] + o[3], 0, arm.side * (cur[1] + o[1]));
    }

    // napas
    if (!reduceMotion) {
      const b = Math.sin(t * 1.6);
      body.position.y = -HIP_Y + b * 0.012;
      body.scale.y = 1 + b * 0.005;
    }

    // bayangan di lantai mengecil saat melayang
    shadow.material.opacity = clamp(1 - air * 1.2, 0, 1);

    // kedip
    if (!reduceMotion) {
      if (blinkT < 0 && now > blinkAt) blinkT = 0;
      if (blinkT >= 0) {
        blinkT += dt;
        const bp = blinkT / 0.16;
        const v = bp < 1 ? Math.abs(Math.cos(bp * Math.PI * 0.5)) : 1;
        eyes.children.forEach((e) => (e.scale.y = Math.max(0.08, v)));
        if (bp >= 1) {
          blinkT = -1;
          blinkAt = now + 2500 + Math.random() * 3000;
          eyes.children.forEach((e) => (e.scale.y = 1));
        }
      }
    }

    // ekspresi: mulut terbuka saat melayang atau berbicara, alis naik
    let open = air * 0.9;
    if (now < talkUntil && !reduceMotion) open = Math.max(open, 0.35 + 0.35 * Math.abs(Math.sin(t * 11)));
    mouthOpen.scale.y = Math.max(0.01, open * 0.9);
    smile.visible = open < 0.25;
    brows.forEach((br) => (br.position.y = 0.125 + air * 0.035));

    // angguk saat diketuk
    if (nod > 0) {
      nod = Math.max(0, nod - dt * 1.6);
      const wv = Math.sin((1 - nod) * Math.PI * 2);
      head.rotation.x += wv * 0.18 * nod;
      brows.forEach((br) => (br.position.y += Math.sin((1 - nod) * Math.PI) * 0.035));
    }

    // perbarui plane celah jaket (ruang world) dari matriks tubuh
    body.updateWorldMatrix(true, false);
    for (let i = 0; i < slitLocal.length; i++) {
      slitWorld[i].copy(slitLocal[i]).applyMatrix4(body.matrixWorld);
    }

    if (!ready || op >= 0.02) renderer.render(scene, camera);

    if (!ready) {
      ready = true;
      stage.dataset.state = 'ready';
    }
    schedule();
  };

  const schedule = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  };

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      last = performance.now();
      lastScrollY = window.scrollY;
      schedule();
    }
  });

  // hook uji headless
  window.__avatar = {
    renderer,
    scene,
    camera,
    head,
    schedule,
    state: () => ({ q, want, active: activeIdx, bubbleOpen: bubble.classList.contains('is-open'), dockHidden }),
  };
  schedule();
}
