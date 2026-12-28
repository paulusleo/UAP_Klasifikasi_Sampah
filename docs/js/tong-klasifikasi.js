/* Tong hasil di halaman Klasifikasi: tong beroda 3D yang sama dengan layar pembuka (tong3d.js), berjajar lima seperti
   deretan tong sebelumnya. Saat hasil keluar, tong yang disarankan bergeser ke tengah dan melompat kecil, tong lain
   mundur dan meredup, tutupnya terbuka, foto yang dianalisis jatuh masuk sebagai kartu foto, tong mengempis sebentar,
   lalu tutupnya menutup dan memantul. Klik panggung untuk memutar ulang.
   Hanya menggambar saat ada gerak (hemat GPU laptop) dan menunggu sampai panggung terlihat; tanpa gerak saat
   "kurangi animasi" aktif. Dimuat main.js; bila WebGL atau Three.js tidak tersedia, tong SVG tetap dipakai. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BIBIR, MULUT_Z, TUTUP_BUKA, JENIS_TONG, buatGeometriTong, buatBahanBersama, buatTong } from './tong3d.js?v=1';

const URUTAN = ['organik', 'kertas', 'daur-ulang', 'b3', 'residu', 'tekstil'];      // sama dengan BIN_CATALOG di main.js
const SLOT = { '-2': { z: -0.32, s: 0.72 }, '-1': { z: -0.06, s: 0.84 }, 0: { z: 0.3, s: 1.12 }, 1: { z: -0.06, s: 0.84 }, 2: { z: -0.32, s: 0.72 } };
const G = 7.5;                                                                        // gravitasi kartu foto
const batas = (x) => Math.min(1, Math.max(0, x));
const halus = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const lewat = (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);         // sedikit melewati tujuan lalu kembali

export function dukung() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) { return false; }
}

export async function pasang(wadah, { kurangiGerak = false } = {}) {
  try { await document.fonts.load('800 66px "Plus Jakarta Sans"'); } catch (e) { /* label memakai huruf cadangan */ }
  const kanvas = document.createElement('canvas');
  kanvas.setAttribute('aria-hidden', 'true');
  wadah.appendChild(kanvas);
  const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const matahari = new THREE.DirectionalLight(0xfff1e0, 1.4);
  matahari.position.set(-2, 4, 3);
  scene.add(matahari, new THREE.HemisphereLight(0xe8efe9, 0x1b221e, 0.45));
  const kamera = new THREE.PerspectiveCamera(24, 2, 0.1, 40);
  const LIHAT = new THREE.Vector3(0, 0.8, 0);
  kamera.position.set(0, 1.4, 5);
  kamera.lookAt(LIHAT);

  /* enam tong; yang tidak sedang dipakai mengecil sampai hilang */
  const geo = buatGeometriTong();
  const bersama = buatBahanBersama();
  const tong = new Map();
  URUTAN.forEach((id) => {
    const t = buatTong(JENIS_TONG[id], geo, bersama, { bayangan: false });
    t.dasar = [t.bahan.plastik.color.clone(), t.bahan.plastikTutup.color.clone(), t.bahan.gelap.color.clone()];
    t.sekarang = { x: 0, z: 0, s: 0, r: 1, putar: 0 };
    t.awal = { ...t.sekarang };
    t.tujuan = { ...t.sekarang };
    t.slot = null;
    scene.add(t.grup);
    tong.set(id, t);
  });

  /* tong di samping diredupkan: warnanya dipudarkan ke abu-abu dan digelapkan */
  const abu = new THREE.Color(), tmp = new THREE.Color();
  const warnai = (t, r) => {
    [t.bahan.plastik, t.bahan.plastikTutup, t.bahan.gelap].forEach((b, i) => {
      tmp.copy(t.dasar[i]);
      const l = tmp.r * 0.3 + tmp.g * 0.59 + tmp.b * 0.11;
      b.color.copy(tmp.lerp(abu.setRGB(l, l, l), 0.45 * r).multiplyScalar(1 - 0.5 * r));
      b.envMapIntensity = 1 - 0.55 * r;
    });
    t.bahan.label.color.setScalar(1 - 0.5 * r);
  };
  const letakkan = (t, angkat = 0) => {
    const s = t.sekarang;
    t.grup.visible = s.s > 0.002;
    t.grup.position.set(s.x, angkat, s.z);
    t.grup.scale.setScalar(Math.max(0.002, s.s));
    t.grup.rotation.y = s.putar;
    warnai(t, s.r);
  };

  /* nama tong di bawah tong samping (tong tengah memakai nama besar di bawah panggung) */
  const label = new Map();
  URUTAN.forEach((id) => {
    const el = document.createElement('span');
    el.className = 'bin-3d__label';
    el.textContent = JENIS_TONG[id].label;
    wadah.appendChild(el);
    label.set(id, el);
  });
  const v = new THREE.Vector3();
  let lebar = 1, tinggi = 1;
  const letakkanLabel = () => {
    tong.forEach((t, id) => {
      const el = label.get(id), s = t.sekarang;
      const tampak = t.grup.visible && t.slot !== null && t.slot !== 0 && s.s > 0.3;
      el.style.opacity = tampak ? Math.min(1, (s.s - 0.3) * 3).toFixed(2) : '0';
      if (!tampak) return;
      v.set(s.x, 0, s.z + 0.3 * s.s).project(kamera);
      el.style.left = (((v.x + 1) / 2) * lebar).toFixed(1) + 'px';
      el.style.top = (((1 - v.y) / 2) * tinggi + 6).toFixed(1) + 'px';
    });
  };

  /* kartu foto: bingkai putih seperti foto cetak, foto dipotong persegi di tengah */
  const kartuBahan = new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide });
  const kartu = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4), kartuBahan);
  kartu.visible = false;
  scene.add(kartu);
  const pasangFoto = (foto) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 300;
    const g = c.getContext('2d');
    g.fillStyle = '#f7f6f1';
    g.fillRect(0, 0, 256, 300);
    if (foto && foto.width && foto.height) {
      const s = Math.min(foto.width, foto.height);
      g.drawImage(foto, (foto.width - s) / 2, (foto.height - s) / 2, s, s, 14, 14, 228, 228);
    } else {
      g.fillStyle = '#c9ccc6';
      g.fillRect(14, 14, 228, 228);
    }
    if (kartuBahan.map) kartuBahan.map.dispose();
    kartuBahan.map = new THREE.CanvasTexture(c);
    kartuBahan.map.colorSpace = THREE.SRGBColorSpace;
    kartuBahan.needsUpdate = true;
  };

  /* susunan: tong aktif di tengah, empat tong lain mengapit seperti deretan tong sebelumnya */
  let aktif = null, jarak = 0.85, tampilLuar = true;
  const aturTujuan = () => {
    const sisi = URUTAN.filter((id) => id !== aktif).slice(0, 4);
    const posisi = { [aktif]: 0, [sisi[0]]: -2, [sisi[1]]: -1, [sisi[2]]: 1, [sisi[3]]: 2 };
    tong.forEach((t, id) => {
      const slot = posisi[id];
      if (slot === undefined || (!tampilLuar && Math.abs(slot) === 2)) {
        t.slot = null;
        t.tujuan = { ...t.sekarang, s: 0 };
        return;
      }
      const d = SLOT[slot];
      t.slot = slot;
      t.tujuan = { x: slot * jarak, z: d.z, s: d.s, r: slot === 0 ? 0 : 1, putar: -slot * 0.1 };
    });
  };
  const terapkanSeketika = () => tong.forEach((t) => { t.sekarang = { ...t.tujuan }; letakkan(t); });

  const ukur = () => {
    lebar = Math.max(1, wadah.clientWidth);
    tinggi = Math.max(1, wadah.clientHeight);
    renderer.setSize(lebar, tinggi, false);
    kamera.aspect = lebar / tinggi;
    kamera.updateProjectionMatrix();
    // jarak antartong menyesuaikan lebar pandang supaya lima tong muat; bila terlalu sempit, cukup tiga tong
    const setengah = kamera.position.distanceTo(LIHAT) * Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2)) * kamera.aspect;
    jarak = Math.min(1.05, (setengah - 0.36) / 2);
    tampilLuar = jarak >= 0.6;
    if (!tampilLuar) jarak = Math.min(1.05, setengah - 0.5);
  };

  /* gerak: susun ulang deretan, lalu jatuhkan kartu foto ke tong aktif */
  let jalan = false, susun = null, jatuh = null, antre = false, terlihat = false;
  const gambar = () => { renderer.render(scene, kamera); letakkanLabel(); };
  const mulaiSusun = (t) => {
    tong.forEach((tg) => {
      if (tg.sekarang.s <= 0.002) tg.sekarang = { ...tg.tujuan, s: 0 };           // tong yang baru muncul tumbuh di tempatnya
      tg.awal = { ...tg.sekarang };
      tg.lompat = tg.slot === 0 && tg.awal.s > 0.002 && tg.awal.r > 0.5;        // tong yang baru menjadi aktif melompat kecil
    });
    susun = { mulai: t, lama: 0.75 };
  };
  const majuSusun = (t) => {
    let semua = true;
    tong.forEach((tg) => {
      const tunda = tg.awal.s <= 0.002 ? 0.06 * Math.abs(tg.slot || 0) : 0;
      const k = batas((t - susun.mulai - tunda) / susun.lama);
      if (k < 1) semua = false;
      const e = halus(k), a = tg.awal, b = tg.tujuan, s = tg.sekarang;
      s.x = a.x + (b.x - a.x) * e;
      s.z = a.z + (b.z - a.z) * e;
      s.s = a.s + (b.s - a.s) * (a.s <= 0.002 ? lewat(k) : e);
      s.r = a.r + (b.r - a.r) * e;
      s.putar = a.putar + (b.putar - a.putar) * e;
      letakkan(tg, tg.lompat ? Math.sin(Math.PI * k) * 0.09 : 0);
    });
    if (semua) susun = null;
  };
  const mulaiJatuh = (t) => {
    const tg = tong.get(aktif);
    if (!tg) return;
    jatuh = { mulai: t, tong: tg, masuk: 0, tutup: 0, geserX: (Math.random() - 0.5) * 0.25, putar0: (Math.random() - 0.5) * 0.5 };
  };
  const majuJatuh = (t) => {
    const j = jatuh, tg = j.tong, s = tg.sekarang.s, u = t - j.mulai;
    const bibir = BIBIR * s, mulutZ = tg.sekarang.z + MULUT_Z * s;
    // tutup terbuka cepat dan sedikit terayun ke belakang, menunggu kartu masuk, lalu menutup makin cepat dan memantul
    let sudut = TUTUP_BUKA;
    if (u < 0.45) sudut = TUTUP_BUKA * lewat(u / 0.45);
    if (j.tutup && t > j.tutup) {
      const p = (t - j.tutup) / 0.34;
      sudut = p < 1 ? TUTUP_BUKA * (1 - p * p) : -0.13 * Math.abs(Math.sin((p - 1) * 4.8)) * Math.exp(-(p - 1) * 2.4);
    }
    tg.engsel.rotation.x = sudut;
    // kartu foto muncul di atas mulut tong, lalu jatuh berputar masuk
    if (u > 0.16) {
      const turun = Math.max(0, u - 0.42);
      const y = bibir + 0.66 * s - 0.5 * G * turun * turun;
      const muncul = lewat(batas((u - 0.16) / 0.2));
      kartu.visible = y > bibir - 0.45 * s;
      kartu.position.set(tg.sekarang.x + j.geserX * (1 - batas(turun / 0.35)), y, mulutZ + 0.05 * s);
      kartu.rotation.set(-0.15 - turun * 2.6, 0, j.putar0 * (1 - turun) + turun * 1.4);
      kartu.scale.setScalar(Math.max(0.001, muncul * s));
      if (!j.masuk && y < bibir - 0.02 * s) { j.masuk = t; j.tutup = t + 0.14; }
    }
    // tong mengempis sebentar saat kartu masuk, lalu kembali
    if (j.masuk) {
      const q = t - j.masuk, d = Math.exp(-q * 6) * Math.cos(q * 20);
      tg.isi.scale.set(1 + 0.025 * d, 1 - 0.05 * d, 1 + 0.025 * d);
    }
    if (j.tutup && t > j.tutup + 0.34 + 1.1) {
      tg.engsel.rotation.x = 0;
      tg.isi.scale.set(1, 1, 1);
      kartu.visible = false;
      jatuh = null;
    }
  };
  const langkah = (ms) => {
    const t = ms / 1000;
    if (susun) {
      majuSusun(t);
      if (!susun && antre) { antre = false; mulaiJatuh(t); }
    }
    if (jatuh) majuJatuh(t);
    gambar();
    if (susun || jatuh) requestAnimationFrame(langkah);
    else jalan = false;
  };
  const bangunkan = () => {
    if (jalan) return;
    jalan = true;
    requestAnimationFrame(langkah);
  };

  // gerak menunggu sampai panggung terlihat (mis. setelah halaman bergulir ke hasil)
  new IntersectionObserver(([e]) => {
    terlihat = e.isIntersecting;
    if (terlihat && antre && !susun && !jatuh) { antre = false; mulaiJatuh(performance.now() / 1000); bangunkan(); }
  }, { threshold: 0.6 }).observe(wadah);
  new ResizeObserver(() => {
    ukur();
    if (aktif) { aturTujuan(); if (!susun) terapkanSeketika(); }
    if (!jalan) gambar();
  }).observe(wadah);

  // bentuk semua bahan dulu supaya animasi pertama tidak tersendat
  ukur();
  tong.forEach((t) => { t.grup.visible = true; });
  kartu.visible = true;
  try { await renderer.compileAsync(scene, kamera); } catch (e) { /* dibentuk saat digambar */ }
  tong.forEach((t) => { t.grup.visible = false; });
  kartu.visible = false;

  wadah.addEventListener('click', () => {
    if (!aktif || jatuh || susun || kurangiGerak) return;
    mulaiJatuh(performance.now() / 1000);
    bangunkan();
  });

  return {
    /* id: id tong (organik, kertas, daur-ulang, b3, residu, tekstil); foto: kanvas berisi foto yang dianalisis */
    tampilkan(id, foto, animasi = true) {
      if (!tong.has(id)) id = 'residu';
      pasangFoto(foto);
      const ganti = id !== aktif;
      aktif = id;
      aturTujuan();
      if (kurangiGerak) { terapkanSeketika(); gambar(); return; }
      if (!terlihat) {                                       // belum terlihat: susun langsung, jatuhkan saat terlihat
        if (!susun) terapkanSeketika();
        antre = animasi;
        gambar();
        return;
      }
      const t = performance.now() / 1000;
      jatuh = null;
      kartu.visible = false;
      tong.forEach((tg) => { tg.engsel.rotation.x = 0; tg.isi.scale.set(1, 1, 1); });
      if (ganti) { mulaiSusun(t); antre = animasi; } else if (animasi) mulaiJatuh(t);
      bangunkan();
    },
  };
}
