/* Tong pilah beroda 3D yang dipakai bersama: layar pembuka di Beranda (pembuka3d.js) dan tong hasil di halaman
   Klasifikasi (tong-klasifikasi.js). Bentuk, warna, label, dan emblemnya sama dengan tong di main.js.
   Ukuran dalam meter; tong setinggi sekitar 0,96 m sebelum diskalakan. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const batas = (x) => Math.min(1, Math.max(0, x));

/* ukuran tong: badan melebar ke atas, dinding depan miring, dinding belakang hampir tegak */
export const TINGGI = 0.92, ANGKAT = 0.035;
export const LEBAR = [0.44, 0.52], BELAKANG = [-0.26, -0.28], DEPAN = [0.2, 0.31], SUDUT = [0.05, 0.065];
export const BIBIR = ANGKAT + TINGGI;                 // tinggi mulut tong dari lantai
export const MULUT_Z = (BELAKANG[1] + DEPAN[1]) / 2;
export const MIRING = Math.atan((DEPAN[1] - DEPAN[0]) / TINGGI);
export const depanDi = (y) => DEPAN[0] + (DEPAN[1] - DEPAN[0]) * (y / TINGGI);
export const TUTUP_BUKA = -1.98;                      // tutup terbuka, bersandar ke belakang

/* enam tong dengan id yang sama seperti BIN_CATALOG di main.js */
export const JENIS_TONG = {
  residu: { id: 'residu', label: 'Residu', warna: ['#7a858c', '#5c666c'], tinta: '#f2eee4', emblem: [['M54 79l12 12M66 79L54 91']] },
  b3: { id: 'b3', label: 'Sampah B3', warna: ['#d9503f', '#ad3b2e'], tinta: '#f5eee8', emblem: [['M61 74l-7 11.5h5.5L57.5 96l8.5-13h-5.5L61 74Z', 'isi']] },
  kertas: { id: 'kertas', label: 'Kertas', warna: ['#2f78c4', '#235d9a'], tinta: '#f2eee4', emblem: [['M51 77h12l5 5v13H51V77Z'], ['M63 77v5h5M55 86h9M55 90h6']] },
  organik: { id: 'organik', label: 'Organik', warna: ['#1f7a4f', '#165c3b'], tinta: '#f2eee4', emblem: [['M60 95c-6.5-2.5-8.5-9.5-4.5-15 3-4.2 9.5-5 11.5-4.5.3 6.5-1.5 15.5-7 19.5Z'], ['M59.5 95c0-6 2.5-11 6.5-15']] },
  'daur-ulang': { id: 'daur-ulang', label: 'Daur Ulang', warna: ['#f0b43c', '#c98f1a'], tinta: '#100d07', emblem: [['M60 75l4.5 7.2h-9L60 75Zm-5.5 11.2-4.5 7.8h8m6-7.8 4.5 7.8h-8']] },
  tekstil: { id: 'tekstil', label: 'Tekstil', warna: ['#a87b52', '#85603e'], tinta: '#f2eee4', emblem: [['M54 77l-5 3.5 2.5 4 2.5-1.5v12h12V83l2.5 1.5 2.5-4-5-3.5c-1.5 2-10.5 2-12 0Z']] },
};

/* penampang tong (persegi bersudut bulat) di ketinggian y; "lebih" menggeser dinding keluar (+) atau ke dalam (-) */
function penampang(y, lebih, n = 8) {
  const t = batas(y / TINGGI);
  const hx = (LEBAR[0] + (LEBAR[1] - LEBAR[0]) * t) / 2 + lebih;
  const zb = BELAKANG[0] + (BELAKANG[1] - BELAKANG[0]) * t - lebih;
  const zd = DEPAN[0] + (DEPAN[1] - DEPAN[0]) * t + lebih;
  const cz = (zb + zd) / 2, hz = (zd - zb) / 2;
  const r = Math.max(0.01, SUDUT[0] + (SUDUT[1] - SUDUT[0]) * t + lebih);
  const pusat = [[hx - r, -(hz - r)], [-(hx - r), -(hz - r)], [-(hx - r), hz - r], [hx - r, hz - r]];
  const titik = [];
  for (let k = 0; k < 4; k++) for (let j = 0; j <= n; j++) {
    const a = (k + j / n) * Math.PI / 2;
    titik.push([pusat[k][0] + r * Math.cos(a), cz + pusat[k][1] - r * Math.sin(a)]);
  }
  return { titik, cz };
}

/* kulit tong dari pita-pita di antara penampang berurutan; tiap pita punya titik sendiri supaya tepinya tegas */
function kulit(profil, tutupBawah, tutupAtas) {
  const pos = [], uv = [], idx = [];
  for (let p = 0; p < profil.length - 1; p++) {
    const [a, b] = [profil[p], profil[p + 1]];
    const A = penampang(a[0], a[1]).titik, B = penampang(b[0], b[1]).titik, n = A.length, awal = pos.length / 3;
    for (const [P, y] of [[A, a[0]], [B, b[0]]]) P.forEach(([x, z], i) => { pos.push(x, y, z); uv.push(i / n, y); });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      idx.push(awal + i, awal + j, awal + n + i, awal + j, awal + n + j, awal + n + i);
    }
  }
  const kipas = ([y, lebih], keAtas) => {
    const { titik, cz } = penampang(y, lebih), awal = pos.length / 3, n = titik.length;
    pos.push(0, y, cz); uv.push(0.5, 0.5);
    titik.forEach(([x, z]) => { pos.push(x, y, z); uv.push(0.5, 0.5); });
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (keAtas) idx.push(awal, awal + 1 + i, awal + 1 + j); else idx.push(awal, awal + 1 + j, awal + 1 + i);
    }
  };
  if (tutupBawah) kipas(profil[0], false);
  if (tutupAtas) kipas(profil[profil.length - 1], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* tulisan label dibaca dari tingkat mip yang lebih tajam supaya tidak kabur saat tong tampak kecil */
function tajamkan(bahan) {
  bahan.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -0.9 )'); };
  bahan.customProgramCacheKey = () => 'tajam';
  return bahan;
}

/* label cetak di depan tong: emblem dan nama tong yang sama dengan kartu tong di website */
export function buatLabel(def) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = def.tinta;
  g.lineCap = g.lineJoin = 'round';
  g.save();
  g.translate(256, 196);
  g.scale(8.4, 8.4);
  g.translate(-60, -85);
  g.lineWidth = 2.2;
  for (const [d, cara] of def.emblem) { const p = new Path2D(d); if (cara === 'isi') g.fill(p); else g.stroke(p); }
  g.restore();
  g.font = '800 66px "Plus Jakarta Sans", system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(def.label, 256, 420);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* bayangan lembut di lantai di bawah tong */
export function teksturBayang() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, 'rgba(18,22,20,0.5)');
  r.addColorStop(0.5, 'rgba(18,22,20,0.2)');
  r.addColorStop(1, 'rgba(18,22,20,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/* bentuk tong dibuat sekali dan dipakai semua tong; hanya bahan dan labelnya yang berbeda */
export function buatGeometriTong() {
  return {
    luar: kulit([[0, -0.022], [0.03, 0], [0.835, 0], [0.845, 0.012], [TINGGI, 0.012], [TINGGI, -0.01]], true, false),
    dalam: kulit([[TINGGI, -0.01], [TINGGI - 0.05, -0.01], [0.1, -0.024]], false, true),
    tutup: new RoundedBoxGeometry(LEBAR[1] + 0.06, 0.04, DEPAN[1] - BELAKANG[1] + 0.08, 4, 0.016),
    pegangan: new RoundedBoxGeometry(0.22, 0.03, 0.035, 2, 0.01),
    gagang: new THREE.CylinderGeometry(0.02, 0.02, LEBAR[1] * 0.9, 16),
    penyangga: new RoundedBoxGeometry(0.035, 0.06, 0.06, 2, 0.01),
    sisir: new RoundedBoxGeometry(LEBAR[1] * 0.72, 0.045, 0.03, 2, 0.012),
    kaki: new RoundedBoxGeometry(0.08, 0.045, 0.07, 2, 0.012),
    roda: new THREE.CylinderGeometry(0.1, 0.1, 0.055, 32),
    tromol: new THREE.CylinderGeometry(0.048, 0.048, 0.06, 20),
    as: new THREE.CylinderGeometry(0.014, 0.014, LEBAR[0] + 0.06, 12),
    label: new THREE.PlaneGeometry(0.32, 0.32),
    bayang: new THREE.PlaneGeometry(0.78, 0.86),
  };
}

/* bahan yang sama untuk semua tong: karet roda, logam tromol, dan bayangan lantai */
export function buatBahanBersama() {
  return {
    karet: new THREE.MeshStandardMaterial({ color: 0x2b2e2d, roughness: 0.92 }),
    logam: new THREE.MeshStandardMaterial({ color: 0x8d9497, roughness: 0.45, metalness: 0.3 }),
    bayang: new THREE.MeshBasicMaterial({ map: teksturBayang(), transparent: true, depthWrite: false, toneMapped: false }),
  };
}

/* satu tong: grup (diletakkan di adegan), isi (bisa mengempis saat kemasukan sampah), dan engsel tutup
   (diputar pada sumbu x: 0 tertutup, TUTUP_BUKA terbuka). bahan dikembalikan supaya warnanya bisa diredupkan. */
export function buatTong(def, geo, bersama, { bayangan = true } = {}) {
  const plastik = new THREE.MeshStandardMaterial({ color: def.warna[0], roughness: 0.42 });
  const plastikTutup = new THREE.MeshStandardMaterial({ color: def.warna[1], roughness: 0.4 });
  const gelap = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.warna[0]).multiplyScalar(0.3), roughness: 0.85 });
  const grup = new THREE.Group();
  const isi = new THREE.Group();
  grup.add(isi);
  const pasang = (geometri, bahan, x, y, z, putar) => {
    const m = new THREE.Mesh(geometri, bahan);
    m.position.set(x, y, z);
    if (putar) m.rotation.set(...putar);
    m.castShadow = bayangan;
    isi.add(m);
    return m;
  };
  pasang(geo.luar, plastik, 0, ANGKAT, 0);
  pasang(geo.dalam, gelap, 0, ANGKAT, 0);
  pasang(geo.gagang, plastik, 0, BIBIR - 0.035, BELAKANG[1] - 0.05, [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    pasang(geo.penyangga, plastik, s * 0.2, BIBIR - 0.04, BELAKANG[1] - 0.025);
    pasang(geo.kaki, plastik, s * 0.14, 0.0225, DEPAN[0] - 0.06);
    pasang(geo.roda, bersama.karet, s * (LEBAR[0] / 2 + 0.002), 0.1, BELAKANG[0] - 0.035, [0, 0, Math.PI / 2]);
    pasang(geo.tromol, bersama.logam, s * (LEBAR[0] / 2 + 0.004), 0.1, BELAKANG[0] - 0.035, [0, 0, Math.PI / 2]);
  }
  pasang(geo.as, bersama.karet, 0, 0.1, BELAKANG[0] - 0.035, [0, 0, Math.PI / 2]);
  pasang(geo.sisir, plastik, 0, ANGKAT + 0.79, depanDi(0.79) + 0.012, [MIRING, 0, 0]);
  const bahanLabel = tajamkan(new THREE.MeshStandardMaterial({
    map: buatLabel(def), transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  const label = new THREE.Mesh(geo.label, bahanLabel);
  label.position.set(0, ANGKAT + 0.47, depanDi(0.47) + 0.004);
  label.rotation.x = MIRING;
  isi.add(label);
  // tutup berengsel di belakang; diputar pada sumbu engsel
  const tutupD = DEPAN[1] - BELAKANG[1] + 0.08;
  const engsel = new THREE.Group();
  engsel.position.set(0, BIBIR + 0.004, BELAKANG[1] - 0.04);
  const tutup = new THREE.Mesh(geo.tutup, plastikTutup);
  tutup.position.set(0, 0.02, tutupD / 2 - 0.015);
  const pegangan = new THREE.Mesh(geo.pegangan, plastikTutup);
  pegangan.position.set(0, -0.004, tutupD - 0.03);
  tutup.castShadow = pegangan.castShadow = bayangan;
  engsel.add(tutup, pegangan);
  isi.add(engsel);
  const alas = new THREE.Mesh(geo.bayang, bersama.bayang);
  alas.rotation.x = -Math.PI / 2;
  alas.position.set(0, 0.002, (BELAKANG[0] + DEPAN[0]) / 2 - 0.03);
  grup.add(alas);
  return { def, grup, isi, engsel, bahan: { plastik, plastikTutup, gelap, label: bahanLabel } };
}
