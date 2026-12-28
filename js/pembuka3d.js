/* Layar pembuka 3D di Beranda, mengikuti pola The Lantern House (dwaynekoh.com) dengan rumah Indonesia: sebuah joglo
   kayu jati (rumah-joglo.js) membangun dirinya saat dibuka, lampu-lampunya menyala satu per satu saat malam, papan
   kayunya bisa diklik menuju halaman website, dan rumahnya terbongkar saat masuk ke Beranda lalu berdiri lagi saat
   kembali. Di halaman depannya berjajar lima tong pilah plastik (warna dan label sama dengan website), dan sampah hasil
   pindaian Poly Haven (CC0) terus berjatuhan masuk ke tong yang benar.
   Input dan transisi diatur tampilan.js; modul ini menggambar adegan sesuai nilai "maju" dan mode siang/malam. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buatJoglo, buatBeringin, ANGIN } from './rumah-joglo.js?v=19';
import { BIBIR, MULUT_Z, TUTUP_BUKA, JENIS_TONG, buatGeometriTong, buatBahanBersama, buatTong } from './tong3d.js?v=1';

const ASAL = new URL('../img/pembuka3d/', import.meta.url);
const batas = (x) => Math.min(1, Math.max(0, x));
const tangga = (a, b, x) => { const t = batas((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const acak = (a, b) => a + Math.random() * (b - a);

const JARAK = 0.74;                            // jarak antartong
const G = 6;                                   // gravitasi, sedikit diperlambat supaya jatuhnya terbaca

/* lima tong, dari yang terjauh sampai yang terdekat kamera; bentuk, warna, dan label dari tong3d.js */
const TONG = [
  { ...JENIS_TONG.residu, sampah: ['kantong', 'rokok'] },
  { ...JENIS_TONG.b3, sampah: ['pemutih', 'bohlam'] },
  { ...JENIS_TONG.kertas, sampah: ['kardus', 'kertas'] },
  { ...JENIS_TONG.organik, sampah: ['pisang', 'apel'] },
  { ...JENIS_TONG['daur-ulang'], sampah: ['galon', 'kaleng'] },
];

/* sampah hasil pindaian: berkas GLB, ukuran (diagonal, meter), berat (kuatnya hentakan tong), kertas melayang */
const SAMPAH = {
  kantong: { berkas: 'trashbag', ukuran: 0.4, berat: 0.9 },
  rokok: { berkas: 'cigarette_pack', ukuran: 0.16, berat: 0.2 },
  pemutih: { berkas: 'bleach_bottle', ukuran: 0.32, berat: 0.75 },
  bohlam: { berkas: 'lightbulb_01', ukuran: 0.16, berat: 0.25 },
  kardus: { berkas: 'cardboard_box_01', ukuran: 0.38, berat: 0.7 },
  kertas: { berkas: 'office_notepads', ukuran: 0.34, berat: 0.08, melayang: true },
  pisang: { berkas: 'bananas', ukuran: 0.27, berat: 0.4 },
  apel: { berkas: 'food_apple_01', ukuran: 0.17, berat: 0.35 },
  galon: { berkas: 'plastic_bottle_gallon', ukuran: 0.38, berat: 1 },
  kaleng: { berkas: 'can_rusted', ukuran: 0.2, berat: 0.5 },
};

/* satu benda dari berkas GLB: semua bagiannya digabung, dipusatkan, dan diskalakan ke ukuran diagonal tertentu */
function bendaDari(gltf, ukuran) {
  gltf.scene.updateMatrixWorld(true);
  const isi = new THREE.Group();
  gltf.scene.traverse((n) => {
    if (!n.isMesh) return;
    const m = new THREE.Mesh(n.geometry, n.material);
    m.applyMatrix4(n.matrixWorld);
    m.castShadow = true;
    isi.add(m);
  });
  const kotak = new THREE.Box3().setFromObject(isi);
  const pusat = kotak.getCenter(new THREE.Vector3());
  isi.children.forEach((m) => m.position.sub(pusat));
  isi.scale.setScalar(ukuran / kotak.getSize(new THREE.Vector3()).length());
  return isi;
}

const SKALA = 1.15;                                   // tong 1,1 m, seukuran tong beroda 240 liter

/* langit: kubah bergradasi (siang biru, malam biru tua) dan bintang yang hanya tampak saat malam */
function buatLangit() {
  const bahan = new THREE.ShaderMaterial({
    uniforms: { malam: { value: 0 } },
    vertexShader: 'varying vec3 vArah; void main() { vArah = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float malam; varying vec3 vArah;
      void main() {
        float t = smoothstep(-0.05, 0.6, vArah.y);
        vec3 siang = mix(vec3(0.86, 0.9, 0.93), vec3(0.42, 0.62, 0.86), t);
        vec3 gelap = mix(vec3(0.1, 0.13, 0.22), vec3(0.016, 0.024, 0.06), t);
        gl_FragColor = vec4(mix(siang, gelap, malam), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const kubah = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), bahan);
  const titik = [];
  let s = 77;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2, y = 0.12 + r() * 0.88, rr = Math.sqrt(1 - y * y);
    titik.push(Math.cos(a) * rr * 65, y * 65, Math.sin(a) * rr * 65);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(titik, 3));
  const bintangBahan = new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const bintang = new THREE.Points(geo, bintangBahan);
  const grup = new THREE.Group();
  grup.add(kubah, bintang);
  return { grup, atur: (m) => { bahan.uniforms.malam.value = m; bintangBahan.opacity = 0.85 * m; } };
}

export async function buatAdegan(kanvas, { kemajuan } = {}) {
  const hp = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  // muat model sampah sambil melaporkan kemajuannya (untuk tulisan "Memuat rumah 64%")
  const jenisSampah = Object.keys(SAMPAH);
  const terisi = new Array(jenisSampah.length).fill(0);
  const lapor = () => { if (kemajuan) kemajuan(terisi.reduce((a, b) => a + b, 0) / terisi.length); };
  const muat = new GLTFLoader();
  let berkas;
  try {
    [berkas] = await Promise.all([
      Promise.all(jenisSampah.map((j, i) => muat.loadAsync(new URL(`${SAMPAH[j].berkas}.glb`, ASAL).href, (e) => {
        if (e.lengthComputable) { terisi[i] = Math.min(0.99, e.loaded / e.total); lapor(); }
      }).then((g) => { terisi[i] = 1; lapor(); return g; }))),
      // tulisan di papan dan label tong memakai huruf website; bila lambat dimuat, dipakai huruf cadangan
      Promise.race([document.fonts.load('800 66px "Plus Jakarta Sans"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}),
    ]);
  } catch (e) {
    renderer.dispose();
    throw e;
  }

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const langitCahaya = new THREE.HemisphereLight(0xdfe9f7, 0xb3ad9f, 0.75);
  const matahari = new THREE.DirectionalLight(0xfff3e0, 2.2);
  matahari.position.set(-9, 15, 11);
  matahari.target.position.set(0.5, 0, 2);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(hp ? 1024 : 2048, hp ? 1024 : 2048);
  Object.assign(matahari.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
  matahari.shadow.radius = 6;
  matahari.shadow.blurSamples = 12;
  matahari.shadow.bias = -0.0005;
  // malam: cahaya hangat dari lampu di bawah atap pendopo dan di teritis depan
  const lampuDalam = new THREE.PointLight(0xffb468, 0, 0, 2);
  lampuDalam.position.set(0, 4.2, 0.6);
  const lampuDepan = [-2.8, 2.8].map((x) => { const l = new THREE.PointLight(0xffb468, 0, 0, 2); l.position.set(x, 3.1, 5.2); return l; });
  scene.add(langitCahaya, matahari, matahari.target, lampuDalam, ...lampuDepan);

  const langit = buatLangit();
  scene.add(langit.grup);
  scene.fog = new THREE.Fog(0x000000, 24, 62);
  const KABUT = { siang: new THREE.Color().setRGB(0.86, 0.9, 0.93), malam: new THREE.Color().setRGB(0.1, 0.13, 0.22) };
  // halaman berpaving batu tempat rumah dan tong berdiri
  const joglo = buatJoglo();
  const pav = joglo.tekstur.paving;
  pav.repeat.set(60 / 2.4, 60 / 2.4);
  const halaman = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: pav, roughness: 0.88 }));
  halaman.rotation.x = -Math.PI / 2;
  halaman.receiveShadow = true;
  scene.add(halaman, joglo.grup);
  // dua beringin tua membingkai rumah seperti pohon di dwaynekoh.com: kiri dan kanan, sedikit di belakang rumah
  // [benih, x dan z di layar lebar, x dan z di layar tegak, skala, putaran]
  const POHON = [[7, -13, -6, -8.6, -10, 0.95, 0.4], [23, 14, -9, 9.2, -13, 0.9, 2.3]];
  const pohon = POHON.map(([benih, x, z, xt, zt, skala, putar]) => {
    // sebagian daun gugur terbawa angin ke halaman depan rumah; sudutnya dihitung di ruang pohon yang sudah diputar
    const p = buatBeringin(benih, { arahDaun: Math.atan2(7 - z, 0.5 - x) + putar });
    p.letak = { x, z, xt, zt };
    p.pohon.rotation.y = putar;
    p.skala = skala;
    scene.add(p.pohon);
    return p;
  });

  /* bentuk tong dibuat sekali dan dipakai kelima tong; hanya bahan dan labelnya yang berbeda */
  const geo = buatGeometriTong();
  const bersama = buatBahanBersama();
  const bibir = BIBIR * SKALA;

  const tong = TONG.map((def) => {
    const { grup, isi, engsel } = buatTong(def, geo, bersama);
    grup.scale.setScalar(SKALA);
    grup.rotation.y = acak(-0.05, 0.05);
    scene.add(grup);
    return { def, grup, isi, engsel, mulut: new THREE.Vector3(), denyut: [], pTutup: 0, arah: Math.random() < 0.5 ? -1 : 1, fase: acak(0, 6.28) };
  });

  /* kolam sampah: tiap jenis punya beberapa salinan yang dipakai bergantian */
  const kolam = jenisSampah.flatMap((jenis, i) => {
    const contoh = bendaDari(berkas[i], SAMPAH[jenis].ukuran * SKALA);
    return Array.from({ length: 3 }, () => {
      const obj = contoh.clone();
      obj.visible = false;
      scene.add(obj);
      return { obj, jenis, def: SAMPAH[jenis], skala: obj.scale.x, aktif: false, v: new THREE.Vector3(), w: new THREE.Vector3(), awal: new THREE.Vector3(), sasaran: new THREE.Vector3() };
    });
  });

  const kamera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);
  const posDasar = new THREE.Vector3(), lihat = new THREE.Vector3(), posAkhir = new THREE.Vector3(), lihatAkhir = new THREE.Vector3(), titik = new THREE.Vector3();
  let lebarAkhir = 0, tinggiAkhir = 0;
  const ukur = () => {
    const w = kanvas.clientWidth || window.innerWidth, h = kanvas.clientHeight || window.innerHeight;
    lebarAkhir = w;
    tinggiAkhir = h;
    renderer.setSize(w, h, false);
    kamera.aspect = w / h;
    const c = batas((kamera.aspect - 0.55) / 1.0);       // 0 = layar tegak (HP), 1 = layar lebar
    const campur = (a, b) => a + (b - a) * c;
    kamera.fov = campur(52, 34);
    kamera.updateProjectionMatrix();
    posDasar.set(campur(1.0, 1.2), campur(6.2, 5.2), campur(25, 20.5));
    lihat.set(campur(0.6, 1.0), campur(1.5, 2.0), campur(4, 1.5));
    // tong berjajar di halaman depan kanan rumah; di layar tegak berjajar di depan tangga
    tong.forEach((t, j) => {
      const xl = 1.9 + j * 0.86, zl = 7.6;
      const xt = -1.45 + j * 0.74, zt = 13.8;
      t.grup.position.set(xt + (xl - xt) * c, 0, zt + (zl - zt) * c);
      t.mulut.set(t.grup.position.x, bibir, t.grup.position.z + MULUT_Z * SKALA);
    });
    pohon.forEach(({ pohon: p, letak: l }) => p.position.set(l.xt + (l.x - l.xt) * c, 0, l.zt + (l.z - l.zt) * c));
    const kuning = tong[4].grup.position;               // kamera akhirnya menghampiri tong kuning
    posAkhir.set(kuning.x + 0.7, 1.6, kuning.z + 3.1);
    lihatAkhir.set(kuning.x, 0.6, kuning.z);
    kamera.position.copy(posDasar);
    kamera.lookAt(lihat);
    kamera.updateMatrixWorld();
  };

  /* jatuhnya sampah: tiap sampah diarahkan ke mulut tongnya, jatuh dengan gravitasi sambil berputar */
  let jam = 0, berikutnya = 0, antrean = [], bangun = 0;
  const kejut = (t, kuat) => { t.denyut.push([jam, kuat]); if (t.denyut.length > 6) t.denyut.shift(); };
  const lempar = () => {
    if (!antrean.length) antrean = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
    const iT = antrean.pop(), t = tong[iT];
    const jenis = t.def.sampah[Math.random() < 0.5 ? 0 : 1];
    const s = kolam.find((k) => !k.aktif && k.jenis === jenis);
    if (!s) return;
    const geser = (s.def.ukuran > 0.3 ? 0.03 : 0.07) * SKALA;
    s.sasaran.set(t.mulut.x + acak(-geser, geser), bibir, t.mulut.z + acak(-geser, geser));
    // muncul tepat di atas tepi atas layar, segaris dengan tong tujuannya
    const p = s.sasaran.clone().project(kamera);
    p.y = acak(1.12, 1.32);
    p.unproject(kamera);
    s.awal.set(p.x + acak(-0.25, 0.25), Math.max(p.y, bibir + 1), s.sasaran.z + acak(0, 0.22));
    s.obj.position.copy(s.awal);
    s.obj.rotation.set(acak(0, 6.28), acak(0, 6.28), acak(0, 6.28));
    s.obj.scale.setScalar(s.skala);
    s.obj.visible = true;
    Object.assign(s, { aktif: true, masuk: false, layu: 0, umur: 0, tong: iT, fase: acak(0, 6.28) });
    const h = s.awal.y - bibir;
    if (s.def.melayang) {
      s.durasi = h / 0.85;
      s.w.set(0, 0, 0);
      return;
    }
    const u = acak(0, 0.5);
    const waktu = (-u + Math.sqrt(u * u + 2 * G * h)) / G;
    s.v.set((s.sasaran.x - s.awal.x) / waktu, -u, (s.sasaran.z - s.awal.z) / waktu);
    const putar = s.def.berat > 0.6 ? 1.6 : 2.8;
    s.w.set(acak(-putar, putar), acak(-putar, putar), acak(-putar, putar));
  };
  const masuk = (s) => {
    s.masuk = true;
    kejut(tong[s.tong], s.def.berat);
    s.v.set(0, s.def.melayang ? -0.6 : Math.min(s.v.y, -0.8) * 0.6, 0);
  };
  const perbarui = (dt, maju) => {
    jam += dt;
    // sampah baru dilempar setelah rumah berdiri, dan berhenti begitu digulir
    const deras = (1 - batas(maju / 0.03)) * (bangun > 0.97 ? 1 : 0);
    if (deras > 0 && jam >= berikutnya) {
      lempar();
      berikutnya = jam + acak(0.17, 0.32) / deras;
    }
    for (const s of kolam) {
      if (!s.aktif) continue;
      const o = s.obj, t = tong[s.tong];
      if (s.def.melayang && !s.masuk) {
        // kertas melayang: turun pelan sambil berayun seperti daun
        s.umur += dt;
        const k = Math.min(1, s.umur / s.durasi), a = s.umur * 2.3 + s.fase;
        o.position.set(
          s.awal.x + (s.sasaran.x - s.awal.x) * k + Math.sin(a) * 0.26 * (1 - k),
          s.awal.y + (s.sasaran.y - s.awal.y) * k,
          s.awal.z + (s.sasaran.z - s.awal.z) * k + Math.cos(a * 0.6) * 0.08 * (1 - k));
        o.rotation.set(0.6 * Math.cos(a), s.fase + s.umur * 0.6, 0.55 * Math.sin(a));
        if (k >= 1) masuk(s);
      } else {
        s.v.y -= G * dt;
        o.position.addScaledVector(s.v, dt);
        o.rotation.x += s.w.x * dt;
        o.rotation.y += s.w.y * dt;
        o.rotation.z += s.w.z * dt;
        if (!s.masuk && o.position.y < bibir) masuk(s);
      }
      if (s.masuk) {
        const tarik = Math.min(1, dt * 10);                // dinding tong menahan sampah tetap di dalam
        o.position.x += (t.mulut.x - o.position.x) * tarik;
        o.position.z += (t.mulut.z - o.position.z) * tarik;
        if (o.position.y < bibir - 0.55) { s.aktif = false; o.visible = false; }
      } else if (t.pTutup > 0.25 || bangun < 0.9) {
        s.layu = Math.min(1, s.layu + dt * 5);              // tutup menutup atau rumah dibongkar: sampah di udara memudar
        o.scale.setScalar(s.skala * (1 - s.layu));
        if (s.layu >= 1) { s.aktif = false; o.visible = false; }
      }
    }
  };

  /* siang dan malam: saat malam langit gelap berbintang, lalu lampu rumah menyala satu per satu dari kiri ke kanan */
  const SIANG = { langit: new THREE.Color(0xdfe9f7), tanah: new THREE.Color(0xb3ad9f), matahari: new THREE.Color(0xfff3e0) };
  const MALAM = { langit: new THREE.Color(0x34456a), tanah: new THREE.Color(0x12161e), matahari: new THREE.Color(0x9fb2ff) };
  let malam = 1, malamTarget = 1, nyala = 0;
  const aturMalam = (ya, langsung) => {
    malamTarget = ya ? 1 : 0;
    if (langsung) malam = malamTarget;
  };
  const suasana = (dt) => {
    malam += (malamTarget - malam) * (1 - Math.exp(-dt * 2.4));
    const boleh = malamTarget && malam > 0.45 && bangun > 0.95;
    nyala = boleh ? Math.min(1, nyala + dt / 1.6) : Math.max(0, nyala - dt * (bangun < 0.95 ? 3 : 2));
    langit.atur(malam);
    scene.fog.color.copy(KABUT.siang).lerp(KABUT.malam, malam);
    langitCahaya.color.copy(SIANG.langit).lerp(MALAM.langit, malam);
    langitCahaya.groundColor.copy(SIANG.tanah).lerp(MALAM.tanah, malam);
    langitCahaya.intensity = 0.75 - 0.42 * malam;
    matahari.color.copy(SIANG.matahari).lerp(MALAM.matahari, malam);
    matahari.intensity = 2.2 - 1.85 * malam;
    scene.environmentIntensity = 0.6 - 0.45 * malam;
    lampuDalam.intensity = 46 * nyala;
    for (const l of lampuDepan) l.intensity = 22 * nyala;
    joglo.aturLampu(nyala, malam);
  };

  /* papan kayu: disorot saat kursor di atasnya, diklik untuk membuka halamannya */
  const penunjuk = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const papanDi = (x, y) => {
    if (bangun < 0.98) return null;
    ndc.set(x, y);
    penunjuk.setFromCamera(ndc, kamera);
    const kena = penunjuk.intersectObjects(joglo.papan, false)[0];
    return kena ? kena.object : null;
  };
  const sorot = (x, y) => { const p = papanDi(x, y); joglo.sorot(p); return p ? p.userData.href : null; };

  ukur();
  joglo.aturBangun(0);
  kolam.forEach((s) => { s.obj.visible = true; });
  pohon.forEach((p) => p.pohon.scale.setScalar(1));
  await renderer.compileAsync(scene, kamera).catch(() => {});
  kolam.forEach((s) => { s.obj.visible = false; });

  // bila bingkai rata-rata lebih lambat dari 26 fps, bayangan dimatikan (resolusi tetap, supaya tulisan tidak kabur)
  let rataBingkai = 1 / 60, ringan = false;
  let awal = null, lalu = null;
  const gambar = (maju, mx, my, detik) => {
    if (kanvas.clientWidth !== lebarAkhir || kanvas.clientHeight !== tinggiAkhir) ukur();
    if (awal === null) awal = lalu = detik;
    const dt = Math.min(0.05, Math.max(0, detik - lalu));
    lalu = detik;
    rataBingkai += (dt - rataBingkai) * 0.02;
    if (!ringan && detik - awal > 5 && rataBingkai > 1 / 26) { ringan = true; matahari.castShadow = false; renderer.shadowMap.needsUpdate = true; }

    // rumah membangun dirinya saat pertama tampil, terbongkar saat masuk ke Beranda, berdiri lagi saat kembali
    const bangunMuncul = batas((detik - awal - 0.25) / 3.6);
    bangun = Math.min(bangunMuncul, 1 - tangga(0.12, 0.6, maju));
    joglo.aturBangun(bangun);
    pohon.forEach((p, i) => p.pohon.scale.setScalar(p.skala * Math.max(0.001, tangga(0.05 + i * 0.05, 0.4 + i * 0.05, bangunMuncul))));
    // angin sepoi-sepoi: hembusan naik turun pelan; pohon, lampu gantung, dan papan ikut bergoyang
    const kuatAngin = Math.max(0.15, 0.52 + 0.26 * Math.sin(detik * 0.21) + 0.16 * Math.sin(detik * 0.53 + 1.3));
    ANGIN.waktu.value = detik;
    ANGIN.kuat.value = kuatAngin;
    joglo.aturAngin(detik, kuatAngin);
    tong.forEach((t, j) => t.grup.scale.setScalar(SKALA * Math.max(0.001, 1 - Math.pow(1 - tangga(0.86 + j * 0.02, 0.96 + j * 0.02, bangunMuncul), 3))));
    perbarui(dt, maju);
    suasana(dt);

    // tutup menutup satu per satu dari tong terjauh: makin cepat saat jatuh, lalu memantul sedikit
    tong.forEach((t, j) => {
      const p = batas((maju - 0.04 - j * 0.05) / 0.16);
      const sudut = p < 0.72 ? TUTUP_BUKA * (1 - (p / 0.72) ** 2) : -0.14 * Math.sin(Math.PI * (p - 0.72) / 0.28);
      if (t.pTutup < 0.72 && p >= 0.72) kejut(t, 0.7);
      t.pTutup = p;
      let e = 0, l = 0;
      for (const [t0, a] of t.denyut) {
        const u = jam - t0;
        if (u < 1.6) {
          e += a * Math.exp(-9 * u) * Math.sin(u * 30);
          l += a * Math.exp(-3.2 * u) * Math.sin(u * 10.5);
        }
      }
      // tutup yang terbuka ikut bergoyang saat ada sampah masuk; badan tong mengempis sedikit lalu kembali
      t.engsel.rotation.x = sudut + (1 - batas(p / 0.72)) * (0.07 * l + 0.012 * Math.sin(jam * 1.2 + t.fase));
      t.isi.scale.set(1 + 0.012 * e, 1 - 0.024 * e, 1 + 0.012 * e);
      t.isi.rotation.z = 0.008 * e * t.arah;
    });

    // kamera mendekat pelan saat dibuka, mengikuti kursor sedikit, lalu menghampiri tong kuning saat masuk ke Beranda
    const muncul = 1 - Math.pow(1 - Math.min(1, (detik - awal) / 3.2), 3);
    const terbang = tangga(0.46, 1, maju);
    kamera.position.lerpVectors(posDasar, posAkhir, terbang);
    kamera.position.x += mx * 0.35 + 0.08 * Math.sin(detik * 0.21);
    kamera.position.y += -my * 0.18 + (1 - muncul) * 1.6;
    kamera.position.z += (1 - muncul) * 4;
    kamera.lookAt(titik.lerpVectors(lihat, lihatAkhir, terbang));
    renderer.render(scene, kamera);
  };

  const hapus = () => {
    const tekstur = new Set();
    scene.traverse((n) => {
      if (!n.isMesh && !n.isPoints) return;
      n.geometry.dispose();
      [].concat(n.material).forEach((b) => {
        ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach((k) => { if (b[k]) tekstur.add(b[k]); });
        b.dispose();
      });
    });
    tekstur.forEach((t) => t.dispose());
    joglo.hapus();
    pohon.forEach((p) => p.hapus());
    scene.environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  return { gambar, ukur, hapus, aturMalam, sorot };
}
