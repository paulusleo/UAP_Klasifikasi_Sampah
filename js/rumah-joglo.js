/* Rumah joglo 3D untuk layar pembuka Beranda: pendopo kayu jati di atas umpak batu, atap tiga tingkat bergenteng
   (emper, penanggap, brunjung) dengan wuwungan, soko guru dan tiang tepi di atas umpak, tumpang sari, dinding gebyok
   berukir di belakang, dua baris lampu gantung di teritis, papan kayu yang menuju halaman website, dan pohon beringin.
   Semua tekstur digambar di kanvas, jadi tidak ada berkas gambar tambahan.
   Setiap bagian bisa "dibangun" dengan satu nilai 0..1 (aturBangun): umpak naik dari tanah, tiang tumbuh, dinding
   berdiri, atap turun tingkat demi tingkat, papan berayun turun, lampu muncul. Nilai yang sama dijalankan mundur
   saat masuk ke Beranda dan maju lagi saat kembali ke rumah. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const batas = (x) => Math.min(1, Math.max(0, x));
const keluar = (t) => 1 - Math.pow(1 - t, 3);
const keluarBalik = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

// angka acak tetap supaya tekstur selalu sama setiap kali dimuat
function acakTetap(benih) {
  let s = benih;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function kanvas(w, h, gambar, warna = true, anisotropi = 8) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  gambar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropi;
  return t;
}

// tulisan pada tekstur dibaca dari tingkat mip yang lebih tajam supaya tidak kabur saat papan tampak kecil
export function tajamkan(bahan) {
  bahan.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -0.9 )')
      .replace('texture2D( emissiveMap, vEmissiveMapUv )', 'texture2D( emissiveMap, vEmissiveMapUv, -0.9 )');
  };
  bahan.customProgramCacheKey = () => 'tajam';
  return bahan;
}

/* ---------- tekstur ---------- */
// genteng tanah liat: satu ubin tekstur = 0,8 m
function teksturGenteng() {
  return kanvas(256, 256, (g, w, h) => {
    const r = acakTetap(11);
    g.fillStyle = '#3f1d10';
    g.fillRect(0, 0, w, h);
    const baris = 8, kolom = 5, th = h / baris, tw = w / kolom;
    for (let j = 0; j < baris; j++) for (let i = -1; i <= kolom; i++) {
      const x = (i + (j % 2) * 0.5) * tw, y = j * th, v = 0.8 + r() * 0.32;
      const gr = g.createLinearGradient(0, y, 0, y + th);
      gr.addColorStop(0, `rgb(${Math.round(128 * v)},${Math.round(60 * v)},${Math.round(36 * v)})`);
      gr.addColorStop(0.7, `rgb(${Math.round(168 * v)},${Math.round(84 * v)},${Math.round(50 * v)})`);
      gr.addColorStop(1, `rgb(${Math.round(104 * v)},${Math.round(46 * v)},${Math.round(26 * v)})`);
      g.fillStyle = gr;
      g.beginPath();
      g.roundRect(x + 1.5, y + 1, tw - 3, th + 1, [2, 2, 8, 8]);
      g.fill();
      g.fillStyle = 'rgba(255,214,180,0.09)';
      g.fillRect(x + tw * 0.4, y + 3, tw * 0.18, th - 4);
    }
  });
}

// kayu jati bergaris serat memanjang
function teksturKayu(dasar, benih) {
  return kanvas(128, 512, (g, w, h) => {
    const r = acakTetap(benih);
    g.fillStyle = dasar;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      const x = r() * w, gelap = r() < 0.62;
      g.strokeStyle = gelap ? `rgba(24,12,6,${0.1 + r() * 0.24})` : `rgba(255,210,150,${0.04 + r() * 0.07})`;
      g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 24) g.lineTo(x + Math.sin(y * 0.018 + i) * (1.5 + r() * 3), y);
      g.stroke();
    }
  });
}

// lantai papan kayu: satu ubin tekstur = 2,4 m
function teksturLantai() {
  return kanvas(512, 512, (g, w, h) => {
    const r = acakTetap(5);
    const papan = 8, tinggi = h / papan;
    for (let j = 0; j < papan; j++) {
      const v = 0.82 + r() * 0.3;
      g.fillStyle = `rgb(${Math.round(120 * v)},${Math.round(78 * v)},${Math.round(46 * v)})`;
      g.fillRect(0, j * tinggi, w, tinggi);
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = `rgba(30,16,8,${0.08 + r() * 0.16})`;
        g.lineWidth = 0.6 + r() * 1.4;
        const y = j * tinggi + r() * tinggi;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 6, w * 0.7, y + (r() - 0.5) * 6, w, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(20,10,4,0.55)';
      g.fillRect(0, j * tinggi, w, 2);
      const sambung = r() * w;
      g.fillRect(sambung, j * tinggi, 2, tinggi);
    }
  });
}

// batu andesit tersusun untuk umpak: satu ubin tekstur = 2 m x 1 m
function teksturBatu() {
  return kanvas(512, 256, (g, w, h) => {
    const r = acakTetap(9);
    g.fillStyle = '#3d3a35';
    g.fillRect(0, 0, w, h);
    const baris = 4, tb = h / baris;
    for (let j = 0; j < baris; j++) {
      let x = -(j % 2) * 64;
      while (x < w) {
        const lb = 90 + r() * 70, v = 0.8 + r() * 0.28;
        g.fillStyle = `rgb(${Math.round(118 * v)},${Math.round(112 * v)},${Math.round(102 * v)})`;
        g.fillRect(x + 2, j * tb + 2, lb - 4, tb - 4);
        x += lb;
      }
    }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.05)';
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  });
}

// paving batu halaman: satu ubin tekstur = 2,4 m
function teksturPaving() {
  return kanvas(512, 512, (g, w, h) => {
    const r = acakTetap(21);
    g.fillStyle = '#5c574e';
    g.fillRect(0, 0, w, h);
    const n = 4, s = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = 0.84 + r() * 0.22;
      g.fillStyle = `rgb(${Math.round(166 * v)},${Math.round(158 * v)},${Math.round(144 * v)})`;
      g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
    }
    for (let k = 0; k < 4200; k++) {
      g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  });
}

// gebyok: dinding kayu berukir dengan pintu kupu-kupu di tengah (8,4 m x 2,5 m)
function teksturGebyok() {
  return kanvas(1344, 400, (g, w, h) => {
    const r = acakTetap(13);
    g.fillStyle = '#3b2414';
    g.fillRect(0, 0, w, h);
    const panel = 8, pw = w / panel;
    for (let i = 0; i < panel; i++) {
      const x = i * pw, pintu = i === 3 || i === 4;
      g.fillStyle = pintu ? '#55341c' : '#4a2c17';
      g.fillRect(x + 10, 14, pw - 20, h - 28);
      g.strokeStyle = 'rgba(214,170,92,0.55)';           // garis prada keemasan
      g.lineWidth = 2;
      g.strokeRect(x + 18, 22, pw - 36, h - 44);
      if (pintu) {
        g.strokeRect(x + 30, 40, pw - 60, h * 0.36);
        g.strokeRect(x + 30, h * 0.5, pw - 60, h * 0.4);
        g.fillStyle = '#c9a25a';
        g.beginPath();
        g.arc(i === 3 ? x + pw - 24 : x + 24, h * 0.52, 5, 0, Math.PI * 2);
        g.fill();
      } else {
        // ukiran lung-lungan: sulur melengkung di tengah panel
        g.strokeStyle = 'rgba(205,160,88,0.42)';
        g.lineWidth = 2.2;
        const cx = x + pw / 2, cy = h / 2;
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2 + r() * 0.3;
          g.beginPath();
          g.moveTo(cx, cy);
          g.quadraticCurveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 96, cx + Math.cos(a + 0.9) * 34, cy + Math.sin(a + 0.9) * 120);
          g.stroke();
          g.beginPath();
          g.arc(cx + Math.cos(a + 0.9) * 34, cy + Math.sin(a + 0.9) * 120, 6, 0, Math.PI * 1.6);
          g.stroke();
        }
        g.beginPath();
        g.arc(cx, cy, 11, 0, Math.PI * 2);
        g.stroke();
      }
    }
  });
}

// papan nama kayu berukir dengan tulisan krem
function teksturPapan(teks, lebar, tinggi, ukuran) {
  return kanvas(lebar, tinggi, (g, w, h) => {
    const r = acakTetap(teks.length * 7 + 3);
    g.fillStyle = '#2e1b0f';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(0,0,0,${0.1 + r() * 0.2})`;
      g.lineWidth = 0.6 + r() * 1.6;
      const y = r() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 8, w * 0.7, y + (r() - 0.5) * 8, w, y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(214,174,104,0.8)';
    g.lineWidth = Math.max(3, h * 0.018);
    g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
    g.fillStyle = '#efe3c8';
    g.font = `800 ${ukuran}px "Plus Jakarta Sans", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(teks, w / 2, h / 2 + h * 0.01);
  }, true, 16);
}

/* ---------- bentuk ---------- */
// sisi-sisi atap limasan di antara persegi bawah (setengah lebar bx, bz, tinggi y0) dan persegi atas (ax, az, y1);
// az = 0 berarti puncaknya bubungan memanjang di sumbu x. UV dalam meter supaya genteng tidak meregang.
function atapLimas(bx, bz, y0, ax, az, y1, ubin) {
  const pos = [], uv = [];
  const sisi = (p0, p1, p2, p3) => {
    // p0-p1 tepi bawah, p3-p2 tepi atas; u sepanjang tepi bawah, v naik sepanjang lereng
    const panjang = p0.distanceTo(p1), miring = p0.clone().lerp(p1, 0.5).distanceTo(p3.clone().lerp(p2, 0.5));
    const geserAtas = (panjang - p3.distanceTo(p2)) / 2;
    const titik = [[p0, 0, 0], [p1, panjang, 0], [p2, panjang - geserAtas, miring], [p0, 0, 0], [p2, panjang - geserAtas, miring], [p3, geserAtas, miring]];
    for (const [p, u, v] of titik) { pos.push(p.x, p.y, p.z); uv.push(u / ubin, v / ubin); }
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  sisi(V(-bx, y0, bz), V(bx, y0, bz), V(ax, y1, az), V(-ax, y1, az));          // depan
  sisi(V(bx, y0, -bz), V(-bx, y0, -bz), V(-ax, y1, -az), V(ax, y1, -az));      // belakang
  sisi(V(bx, y0, bz), V(bx, y0, -bz), V(ax, y1, -az), V(ax, y1, az));          // kanan
  sisi(V(-bx, y0, -bz), V(-bx, y0, bz), V(-ax, y1, az), V(-ax, y1, -az));      // kiri
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// kotak dengan UV dalam meter (tekstur berulang sesuai ukuran, bukan meregang)
function kotakUV(w, h, d, ubin) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv, ukuran = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * ukuran[f][0] / ubin, uv.getY(i) * ukuran[f][1] / ubin);
  }
  return geo;
}

// ukuran rumah (meter): denah persegi seperti pendopo
export const UKURAN = {
  umpak: 4.7, lantai: 0.75,           // setengah lebar dan tinggi umpak batu
  tepi: 4.2, guru: 1.5,                // setengah jarak tiang tepi dan soko guru
  emper: [5.0, 3.45, 2.9, 4.15],       // tepi bawah dan atas atap emper: setengah lebar, tinggi
  penanggap: [2.9, 4.15, 1.9, 4.9],
  brunjung: [1.9, 5.2, 0.6, 7.25],     // atap puncak sampai bubungan
};

export function buatJoglo() {
  const U = UKURAN;
  const tekstur = {
    genteng: teksturGenteng(), jati: teksturKayu('#5a3820', 3), jatiTua: teksturKayu('#3a2414', 8),
    lantai: teksturLantai(), batu: teksturBatu(), paving: teksturPaving(), gebyok: teksturGebyok(),
  };
  const bahan = {
    genteng: new THREE.MeshStandardMaterial({ map: tekstur.genteng, roughness: 0.82 }),
    jati: new THREE.MeshStandardMaterial({ map: tekstur.jati, roughness: 0.62 }),
    jatiTua: new THREE.MeshStandardMaterial({ map: tekstur.jatiTua, roughness: 0.7 }),
    plafon: new THREE.MeshStandardMaterial({ map: tekstur.jati, roughness: 0.75, side: THREE.BackSide }),
    lantai: new THREE.MeshStandardMaterial({ map: tekstur.lantai, roughness: 0.55 }),
    batu: new THREE.MeshStandardMaterial({ map: tekstur.batu, roughness: 0.92 }),
    umpak: new THREE.MeshStandardMaterial({ color: 0x8c8579, roughness: 0.9 }),
    gebyok: new THREE.MeshStandardMaterial({ map: tekstur.gebyok, roughness: 0.6, emissive: 0xffa040, emissiveIntensity: 0 }),
    bubungan: new THREE.MeshStandardMaterial({ color: 0x5e2a17, roughness: 0.8 }),
    lampu: new THREE.MeshStandardMaterial({ color: 0xf3e6cc, roughness: 0.25, emissive: 0xffb45e, emissiveIntensity: 0 }),
    kuningan: new THREE.MeshStandardMaterial({ color: 0xb38a3e, roughness: 0.35, metalness: 0.8 }),
  };
  const grup = new THREE.Group();
  const bagian = [];
  const daftar = (obj, mulai, akhir, jenis, jauh = 0) => {
    obj.userData.asal = { pos: obj.position.clone(), rot: obj.rotation.clone(), skala: obj.scale.clone() };
    bagian.push({ obj, mulai, akhir, jenis, jauh });
    return obj;
  };
  const mesh = (geo, b, bayang = true) => {
    const m = new THREE.Mesh(geo, b);
    m.castShadow = bayang;
    m.receiveShadow = true;
    return m;
  };

  // umpak batu, lantai papan, dan anak tangga di depan
  const dasar = new THREE.Group();
  const umpakBatu = mesh(kotakUV(U.umpak * 2, U.lantai, U.umpak * 2, 1), bahan.batu);
  umpakBatu.position.y = U.lantai / 2;
  const lantai = mesh(kotakUV(U.umpak * 2 - 0.3, 0.06, U.umpak * 2 - 0.3, 2.4), bahan.lantai);
  lantai.position.y = U.lantai + 0.03;
  dasar.add(umpakBatu, lantai);
  for (let k = 0; k < 3; k++) {
    const t = mesh(kotakUV(3.0, U.lantai * (3 - k) / 3, 0.36, 1), bahan.batu);
    t.position.set(0, U.lantai * (3 - k) / 6, U.umpak + 0.18 + k * 0.36);
    dasar.add(t);
  }
  grup.add(daftar(dasar, 0, 0.16, 'naik', 1.2));

  // tiang: soko guru di tengah, tiang tepi di keliling, masing-masing di atas umpak
  const tepiXZ = [];
  for (const x of [-U.tepi, -U.guru, U.guru, U.tepi]) { tepiXZ.push([x, U.tepi], [x, -U.tepi]); }
  for (const z of [-U.guru, U.guru]) { tepiXZ.push([-U.tepi, z], [U.tepi, z]); }
  const atasTepi = U.emper[1] + (U.emper[0] - U.tepi) * (U.emper[3] - U.emper[1]) / (U.emper[0] - U.emper[2]) - 0.32;
  const pasangTiang = (x, z, puncak, sisi, urutan) => {
    const alas = mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.22, 4), bahan.umpak);
    alas.rotation.y = Math.PI / 4;
    alas.position.set(x, U.lantai + 0.11, z);
    grup.add(daftar(alas, 0.12 + urutan * 0.004, 0.2 + urutan * 0.004, 'muncul'));
    const tinggi = puncak - (U.lantai + 0.22);
    const geo = new THREE.BoxGeometry(sisi, tinggi, sisi);
    geo.translate(0, tinggi / 2, 0);
    const t = mesh(geo, bahan.jati);
    t.position.set(x, U.lantai + 0.22, z);
    grup.add(daftar(t, 0.18 + urutan * 0.008, 0.34 + urutan * 0.008, 'tumbuh'));
  };
  tepiXZ.forEach(([x, z], i) => pasangTiang(x, z, atasTepi, 0.18, i));
  [[-U.guru, U.guru], [U.guru, U.guru], [-U.guru, -U.guru], [U.guru, -U.guru]].forEach(([x, z], i) => pasangTiang(x, z, U.penanggap[3] + 0.05, 0.26, 12 + i));

  // balok keliling di atas tiang tepi dan di atas soko guru, lalu tumpang sari bertumpuk di dalam brunjung
  const balok = new THREE.Group();
  const cincin = (h, y, tebal, b) => {
    for (const s of [-1, 1]) {
      const bx = mesh(new THREE.BoxGeometry(h * 2 + tebal, tebal, tebal), b);
      bx.position.set(0, y, s * h);
      const bz = mesh(new THREE.BoxGeometry(tebal, tebal, h * 2 + tebal), b);
      bz.position.set(s * h, y, 0);
      balok.add(bx, bz);
    }
  };
  cincin(U.tepi, atasTepi + 0.1, 0.2, bahan.jatiTua);
  cincin(U.guru, U.penanggap[3] + 0.15, 0.24, bahan.jatiTua);
  for (let k = 0; k < 4; k++) cincin(U.guru - 0.12 * k, U.penanggap[3] + 0.35 + k * 0.14, 0.13, k % 2 ? bahan.jati : bahan.jatiTua);
  grup.add(daftar(balok, 0.34, 0.46, 'muncul'));

  // gebyok di belakang: berdiri dari posisi rebah (engsel di lantai)
  const engselGebyok = new THREE.Group();
  engselGebyok.position.set(0, U.lantai + 0.06, -U.tepi + 0.05);
  const tinggiGebyok = atasTepi - U.lantai - 0.06;
  const gebyok = mesh(new THREE.BoxGeometry(U.tepi * 2, tinggiGebyok, 0.08), [bahan.jatiTua, bahan.jatiTua, bahan.jatiTua, bahan.jatiTua, bahan.gebyok, bahan.jatiTua]);
  gebyok.position.y = tinggiGebyok / 2;
  engselGebyok.add(gebyok);
  grup.add(daftar(engselGebyok, 0.4, 0.56, 'lipat'));

  // atap tiga tingkat, turun dari atas satu per satu; sisi bawahnya kayu
  const atap = (b, ubin, bahanAtas) => {
    const geo = atapLimas(...b, ubin);
    const g = new THREE.Group();
    g.add(mesh(geo, bahanAtas), mesh(geo, bahan.plafon, false));
    return g;
  };
  const [e0, e1, e2, e3] = U.emper, [p0, p1, p2, p3] = U.penanggap, [b0, b1, b2, b3] = U.brunjung;
  const emper = atap([e0, e0, e1, e2, e2, e3], 0.8, bahan.genteng);
  const penanggap = atap([p0, p0, p1, p2, p2, p3], 0.8, bahan.genteng);
  const brunjung = atap([b0, b0, b1, b2, 0, b3], 0.8, bahan.genteng);
  // lambang sari: pita tegak berventilasi di antara penanggap dan brunjung
  const lambang = new THREE.Group();
  for (const s of [-1, 1]) {
    const a = mesh(new THREE.BoxGeometry(U.penanggap[2] * 2, U.brunjung[1] - U.penanggap[3], 0.06), bahan.jatiTua);
    a.position.set(0, (U.penanggap[3] + U.brunjung[1]) / 2, s * U.penanggap[2]);
    const b = mesh(new THREE.BoxGeometry(0.06, U.brunjung[1] - U.penanggap[3], U.penanggap[2] * 2), bahan.jatiTua);
    b.position.set(s * U.penanggap[2], (U.penanggap[3] + U.brunjung[1]) / 2, 0);
    lambang.add(a, b);
  }
  // lisplang: papan tepi di keliling atap emper dan penanggap
  const lisplang = (h, y, tebal) => {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const a = mesh(new THREE.BoxGeometry(h * 2 + 0.1, tebal, 0.05), bahan.jatiTua);
      a.position.set(0, y - tebal / 2 + 0.02, s * h);
      const b = mesh(new THREE.BoxGeometry(0.05, tebal, h * 2 + 0.1), bahan.jatiTua);
      b.position.set(s * h, y - tebal / 2 + 0.02, 0);
      g.add(a, b);
    }
    return g;
  };
  emper.add(lisplang(e0, e1, 0.16));
  penanggap.add(lisplang(p0, p1, 0.12));
  // bubungan dan hiasan di kedua ujungnya
  const bubungan = new THREE.Group();
  const batang = mesh(new THREE.CylinderGeometry(0.11, 0.11, U.brunjung[2] * 2 + 0.3, 12), bahan.bubungan);
  batang.rotation.z = Math.PI / 2;
  batang.position.y = U.brunjung[3] + 0.06;
  bubungan.add(batang);
  for (const s of [-1, 1]) {
    const ujung = mesh(new THREE.ConeGeometry(0.16, 0.5, 8), bahan.bubungan);
    ujung.position.set(s * (U.brunjung[2] + 0.15), U.brunjung[3] + 0.3, 0);
    ujung.rotation.z = -s * 0.35;
    bubungan.add(ujung);
  }
  grup.add(daftar(emper, 0.46, 0.64, 'jatuh', 3.2), daftar(penanggap, 0.54, 0.72, 'jatuh', 3.4), daftar(lambang, 0.6, 0.74, 'muncul'), daftar(brunjung, 0.62, 0.82, 'jatuh', 3.8), daftar(bubungan, 0.76, 0.88, 'muncul'));

  // lampu gantung: satu baris di teritis emper, satu baris di teritis penanggap
  const lampu = [];
  const geoBola = new THREE.SphereGeometry(0.1, 16, 12), geoTutup = new THREE.CylinderGeometry(0.04, 0.09, 0.07, 12), geoTali = new THREE.CylinderGeometry(0.006, 0.006, 1, 4);
  const pasangLampu = (x, yAtas, z, turun, urutan) => {
    const g = new THREE.Group();
    g.position.set(x, yAtas, z);
    const tali = new THREE.Mesh(geoTali, bahan.kuningan);
    tali.scale.y = turun;
    tali.position.y = -turun / 2;
    const tutup = new THREE.Mesh(geoTutup, bahan.kuningan);
    tutup.position.y = -turun - 0.02;
    const bola = new THREE.Mesh(geoBola, bahan.lampu.clone());
    bola.position.y = -turun - 0.12;
    g.add(tali, tutup, bola);
    g.userData = { u: x, bahan: bola.material };
    grup.add(daftar(g, 0.84 + urutan * 0.004, 0.94 + urutan * 0.004, 'muncul'));
    lampu.push(g);
  };
  let urutan = 0;
  for (let x = -4.5; x <= 4.51; x += 0.75) if (Math.abs(x) > 1.4) pasangLampu(x, U.emper[1] - 0.12, U.emper[0] - 0.12, 0.2, urutan++);
  for (let x = -2.6; x <= 2.61; x += 0.65) pasangLampu(x, U.penanggap[1] - 0.1, U.penanggap[0] - 0.1, 0.26, urutan++);

  // papan kayu yang menuju halaman website, berayun turun dari balok depan; papan nama besar di tengah
  const papan = [], engselPapan = [];
  const PAPAN = [['Klasifikasi', 'klasifikasi.html', -3.42], ['Dataset', 'dataset.html', -2.22], ['Evaluasi', 'evaluasi.html', 2.22], ['Panduan', 'panduan.html', 3.42]];
  PAPAN.forEach(([teks, href, x], i) => {
    const t = teksturPapan(teks, 1024, 392, 182);
    const b = tajamkan(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 }));
    const engsel = new THREE.Group();
    engsel.position.set(x, atasTepi + 0.02, U.tepi + 0.06);
    const p = mesh(new THREE.BoxGeometry(1.12, 0.44, 0.05), [bahan.jatiTua, bahan.jatiTua, bahan.jatiTua, bahan.jatiTua, b, bahan.jatiTua]);
    p.position.y = -0.95;
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(geoTali, bahan.kuningan);
      r.scale.y = 0.73;
      r.position.set(s * 0.42, -0.365, 0);
      engsel.add(r);
    }
    engsel.add(p);
    p.userData = { href, teks, bahan: b };
    papan.push(p);
    grup.add(daftar(engsel, 0.74 + i * 0.03, 0.9 + i * 0.03, 'ayun'));
    engselPapan.push(engsel);
  });
  const namaTekstur = teksturPapan('PilahSampah', 2048, 392, 236);
  const namaBahan = tajamkan(new THREE.MeshStandardMaterial({ map: namaTekstur, roughness: 0.6, emissive: 0xffffff, emissiveMap: namaTekstur, emissiveIntensity: 0 }));
  const nama = mesh(new THREE.BoxGeometry(2.5, 0.5, 0.06), [bahan.jatiTua, bahan.jatiTua, bahan.jatiTua, bahan.jatiTua, namaBahan, bahan.jatiTua]);
  nama.position.set(0, atasTepi - 0.5, U.tepi + 0.12);
  grup.add(daftar(nama, 0.72, 0.86, 'muncul'));

  /* jalankan bangunan sampai nilai b (0 = belum ada, 1 = berdiri lengkap) */
  const aturBangun = (b) => {
    for (const p of bagian) {
      const t = batas((b - p.mulai) / (p.akhir - p.mulai)), a = p.obj.userData.asal;
      p.obj.visible = t > 0.002;
      if (!p.obj.visible) continue;
      if (p.jenis === 'naik') p.obj.position.y = a.pos.y - (1 - keluar(t)) * p.jauh;
      else if (p.jenis === 'tumbuh') p.obj.scale.y = Math.max(0.002, keluar(t));
      else if (p.jenis === 'jatuh') p.obj.position.y = a.pos.y + (1 - keluarBalik(t)) * p.jauh;
      else if (p.jenis === 'lipat') p.obj.rotation.x = a.rot.x - (1 - keluarBalik(t)) * Math.PI / 2;
      else if (p.jenis === 'ayun') p.obj.rotation.x = a.rot.x + Math.PI / 2 * Math.pow(1 - t, 2) * Math.cos(t * 9);
      else if (p.jenis === 'muncul') p.obj.scale.copy(a.skala).multiplyScalar(Math.max(0.002, keluarBalik(t)));
    }
  };

  /* lampu menyala dari kiri ke kanan (nyala 0..1); papan dan gebyok ikut sedikit bercahaya saat malam */
  const aturLampu = (nyala, malam) => {
    for (const l of lampu) {
      const hidup = batas((nyala * 1.15 - (l.userData.u + 4.6) / 9.2) / 0.08);
      l.userData.bahan.emissiveIntensity = 3.2 * hidup;
      l.userData.bahan.color.setHex(hidup > 0.02 ? 0xffe6bd : 0xf3e6cc);
    }
    for (const p of papan) p.userData.bahan.emissiveIntensity = 0.22 * nyala * malam;
    namaBahan.emissiveIntensity = 0.28 * nyala * malam;
    bahan.gebyok.emissiveIntensity = 0.05 * nyala * malam;
  };

  // papan yang disorot kursor sedikit terangkat dan lebih terang
  let sorotan = null;
  const sorot = (p) => {
    if (sorotan === p) return;
    if (sorotan) sorotan.scale.setScalar(1);
    sorotan = p;
    if (p) p.scale.setScalar(1.08);
  };

  // angin sepoi: lampu gantung berayun pelan, papan bergoyang sedikit di talinya (setelah aturBangun tiap bingkai)
  const aturAngin = (waktu, kuat) => {
    lampu.forEach((l, k) => {
      l.rotation.z = Math.sin(waktu * 1.4 + l.userData.u * 0.8) * 0.06 * kuat;
      l.rotation.x = Math.cos(waktu * 1.1 + k * 0.7) * 0.04 * kuat;
    });
    engselPapan.forEach((e, k) => { if (e.visible) e.rotation.x += Math.sin(waktu * 1.25 + k * 1.7) * 0.06 * kuat; });
  };

  const hapus = () => {
    Object.values(tekstur).forEach((t) => t.dispose());
    lampu.forEach((l) => l.userData.bahan.dispose());
    papan.forEach((p) => p.userData.bahan.map.dispose());
    namaTekstur.dispose();
  };

  return { grup, aturBangun, aturLampu, aturAngin, papan, sorot, lampu, hapus, atasTepi, tekstur };
}

/* ---------- pohon beringin dan angin ---------- */
// angin sepoi-sepoi bersama: waktu dan kuat hembusan, diperbarui tiap bingkai oleh pembuka3d.js
export const ANGIN = { waktu: { value: 0 }, kuat: { value: 0.6 } };

// sisipkan goyangan angin ke shader: pucuk bergoyang lebih jauh dari pangkal; daun berkibar; akar gantung berayun seperti bandul
function denganAngin(bahan, tinggi, { berkibar = false, berayun = false } = {}) {
  bahan.onBeforeCompile = (s) => {
    s.uniforms.anginWaktu = ANGIN.waktu;
    s.uniforms.anginKuat = ANGIN.kuat;
    s.vertexShader = `uniform float anginWaktu;\nuniform float anginKuat;\n${berayun ? 'attribute float aGantung;\n' : ''}` + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${berayun ? `float ayun = aGantung * aGantung;
      transformed.x += sin(anginWaktu * 1.1 + position.x * 0.8 + position.z) * 0.14 * anginKuat * ayun;
      transformed.z += cos(anginWaktu * 0.9 + position.z * 0.8 + position.x) * 0.09 * anginKuat * ayun;` : ''}`)
      .replace('#include <project_vertex>', `
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      float naik = clamp(mvPosition.y / ${tinggi.toFixed(2)}, 0.0, 1.3);
      float lentur = naik * naik;
      float hembus = sin(anginWaktu * 0.8 + mvPosition.x * 0.3) * 0.6 + sin(anginWaktu * 1.7 + mvPosition.z * 0.5) * 0.3 + sin(anginWaktu * 3.4 + mvPosition.x) * 0.1;
      mvPosition.x += hembus * anginKuat * lentur * 0.34;
      mvPosition.z += sin(anginWaktu * 0.65 + mvPosition.x * 0.25 + 1.7) * anginKuat * lentur * 0.14;
      ${berkibar ? `mvPosition.y += sin(anginWaktu * 5.5 + mvPosition.x * 3.0 + mvPosition.z * 2.5) * 0.06 * anginKuat * naik;
      mvPosition.x += cos(anginWaktu * 4.6 + mvPosition.z * 3.0) * 0.04 * anginKuat * naik;` : ''}
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  bahan.customProgramCacheKey = () => `angin-${tinggi.toFixed(2)}-${berkibar}-${berayun}`;
  return bahan;
}

// kulit beringin: abu muda, halus, dengan lentisel dan guratan memanjang
function teksturKulitBeringin() {
  return kanvas(256, 512, (g, w, h) => {
    const r = acakTetap(31);
    g.fillStyle = '#8b857b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4600; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(44,38,30,${0.04 + r() * 0.08})` : `rgba(222,214,200,${0.03 + r() * 0.06})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
    }
    for (let i = 0; i < 46; i++) {
      const x = r() * w;
      g.strokeStyle = `rgba(56,48,38,${0.14 + r() * 0.2})`;
      g.lineWidth = 0.8 + r() * 2.2;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 4, y);
      g.stroke();
    }
    for (let i = 0; i < 300; i++) {
      g.fillStyle = 'rgba(204,196,178,0.5)';
      g.fillRect(r() * w, r() * h, 3 + r() * 4, 1.2);
    }
  });
}

// segerombol daun beringin kecil (lonjong meruncing, mengilap) di ranting tipis; satu bidang sekitar 0,7 m
function teksturGerombolBeringin() {
  return kanvas(512, 512, (g, w, h) => {
    const r = acakTetap(43);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(78,62,44,0.8)';
    g.lineWidth = 2;
    for (let k = 0; k < 7; k++) {
      const a = r() * Math.PI * 2, pj = 70 + r() * 80;
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.quadraticCurveTo(w / 2 + Math.cos(a + 0.4) * pj * 0.5, h / 2 + Math.sin(a + 0.4) * pj * 0.5, w / 2 + Math.cos(a) * pj, h / 2 + Math.sin(a) * pj);
      g.stroke();
    }
    for (let i = 0; i < 170; i++) {
      const a = r() * Math.PI * 2, rr = Math.pow(r(), 0.6) * w * 0.45;
      const v = 0.7 + r() * 0.55, kuning = r() * 0.25, pj = 22 + r() * 14, lb = 9 + r() * 5;
      g.save();
      g.translate(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr);
      g.rotate(r() * Math.PI * 2);
      const gr = g.createLinearGradient(-lb, 0, lb, 0);
      gr.addColorStop(0, `rgb(${Math.round((26 + 26 * kuning) * v)},${Math.round(52 * v)},${Math.round(26 * v)})`);
      gr.addColorStop(0.5, `rgb(${Math.round((58 + 52 * kuning) * v)},${Math.round((98 + 18 * kuning) * v)},${Math.round(46 * v)})`);
      gr.addColorStop(1, `rgb(${Math.round((26 + 26 * kuning) * v)},${Math.round(52 * v)},${Math.round(26 * v)})`);
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, -pj);
      g.quadraticCurveTo(lb, -pj * 0.15, 0, pj);
      g.quadraticCurveTo(-lb, -pj * 0.15, 0, -pj);
      g.fill();
      g.strokeStyle = 'rgba(212,226,160,0.3)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, -pj);
      g.lineTo(0, pj);
      g.stroke();
      g.restore();
    }
  });
}

// bayangan lembut di tanah di bawah tajuk: beberapa gradasi bulat bertumpuk supaya tepinya tidak bulat sempurna
function teksturBayangTajuk() {
  return kanvas(256, 256, (g, w, h) => {
    const r = acakTetap(61);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = r() * w * 0.1, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, rr = w * (0.26 + r() * 0.1);
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(20,24,18,0.075)');
      gr.addColorStop(0.6, 'rgba(20,24,18,0.04)');
      gr.addColorStop(1, 'rgba(20,24,18,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
  }, false);
}

// tabung yang mengecil di sepanjang kurva (dahan, akar), dengan UV dalam meter
function tabung(kurva, r0, r1, segP, segK) {
  const bingkai = kurva.computeFrenetFrames(segP, false), panjang = kurva.getLength();
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= segP; i++) {
    const t = i / segP, p = kurva.getPointAt(t), rr = r0 + (r1 - r0) * t;
    const N = bingkai.normals[i], B = bingkai.binormals[i];
    for (let j = 0; j <= segK; j++) {
      const a = j / segK * Math.PI * 2;
      const n = new THREE.Vector3().addScaledVector(N, Math.cos(a)).addScaledVector(B, Math.sin(a)).normalize();
      pos.push(p.x + n.x * rr, p.y + n.y * rr, p.z + n.z * rr);
      nor.push(n.x, n.y, n.z);
      uv.push(j / segK * 1.5, t * panjang * 1.2);
    }
  }
  for (let i = 0; i < segP; i++) for (let j = 0; j < segK; j++) {
    const a = i * (segK + 1) + j, b = a + segK + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// tabung berpenampang lonjong tegak (akar banir pipih seperti papan), sebagian terbenam di tanah
function tabungPipih(kurva, w0, w1, h0, h1, segP, segK) {
  const pos = [], uv = [], idx = [], atas = new THREE.Vector3(0, 1, 0), panjang = kurva.getLength();
  for (let i = 0; i <= segP; i++) {
    const t = i / segP, p = kurva.getPointAt(t), T = kurva.getTangentAt(t);
    const S = new THREE.Vector3().crossVectors(T, atas).normalize(), Vt = new THREE.Vector3().crossVectors(S, T).normalize();
    const w = w0 + (w1 - w0) * t, h = h0 + (h1 - h0) * t;
    for (let j = 0; j <= segK; j++) {
      const a = j / segK * Math.PI * 2;
      const q = p.clone().addScaledVector(S, Math.cos(a) * w).addScaledVector(Vt, Math.sin(a) * h);
      pos.push(q.x, q.y, q.z);
      uv.push(j / segK * 1.5, t * panjang * 1.2);
    }
  }
  for (let i = 0; i < segP; i++) for (let j = 0; j < segK; j++) {
    const a = i * (segK + 1) + j, b = a + segK + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- daun gugur ---------- */
// dua daun beringin di satu tekstur: kiri segar dan licin, kanan kering dengan bercak dan tepi menggelap.
// warnanya dibuat pucat supaya tiap daun bisa diwarnai sendiri (hijau, kuning, cokelat). Latar tiap sel diisi
// warna daun karena bentuk daunnya berasal dari geometri, dan supaya mipmap tidak menggelapkan daun yang tampak kecil.
function teksturDaunGugur() {
  return kanvas(256, 256, (g, w, h) => {
    const r = acakTetap(71);
    g.fillStyle = '#e4e1cf';
    g.fillRect(0, 0, w / 2, h);
    g.fillStyle = '#d6c39f';
    g.fillRect(w / 2, 0, w / 2, h);
    for (let k = 0; k < 2; k++) {
      const pj = h * 0.44, lb = w * 0.19;
      // lonjong dengan ujung meruncing (atas) dan pangkal membulat (bawah)
      const bentuk = new Path2D();
      bentuk.moveTo(0, -pj);
      bentuk.bezierCurveTo(lb * 0.5, -pj * 0.75, lb * 1.05, -pj * 0.2, lb * 0.9, pj * 0.35);
      bentuk.bezierCurveTo(lb * 0.75, pj * 0.8, lb * 0.25, pj * 0.92, 0, pj * 0.9);
      bentuk.bezierCurveTo(-lb * 0.25, pj * 0.92, -lb * 0.75, pj * 0.8, -lb * 0.9, pj * 0.35);
      bentuk.bezierCurveTo(-lb * 1.05, -pj * 0.2, -lb * 0.5, -pj * 0.75, 0, -pj);
      g.save();
      g.translate(w * (0.25 + k * 0.5), h * 0.47);
      g.strokeStyle = k ? '#a08a66' : '#c9c4a8';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, pj * 0.85);
      g.lineTo(0, pj * 1.1);
      g.stroke();
      const gr = g.createLinearGradient(-lb, 0, lb, 0);
      gr.addColorStop(0, k ? '#c9b48e' : '#dcdac6');
      gr.addColorStop(0.5, k ? '#e6d5b0' : '#f4f2e6');
      gr.addColorStop(1, k ? '#c9b48e' : '#dcdac6');
      g.fillStyle = gr;
      g.fill(bentuk);
      g.save();
      g.clip(bentuk);
      g.strokeStyle = 'rgba(255,255,244,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -pj);
      g.lineTo(0, pj);
      g.stroke();
      g.lineWidth = 1;
      for (let i = -4; i <= 4; i++) {
        const y = i * pj * 0.19;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, y);
          g.quadraticCurveTo(s * lb * 0.4, y - pj * 0.07, s * lb, y - pj * 0.13);
          g.stroke();
        }
      }
      if (k) {
        for (let i = 0; i < 24; i++) {
          g.fillStyle = `rgba(96,64,32,${0.15 + r() * 0.3})`;
          g.beginPath();
          g.arc((r() - 0.5) * lb * 1.8, (r() - 0.5) * pj * 1.8, 2 + r() * 6, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = 'rgba(86,56,28,0.6)';
        g.lineWidth = 7;
        g.stroke(bentuk);
      }
      g.restore();
      g.restore();
    }
  });
}

// daun yang berbaring di tanah, dibentuk langsung dari 10 titik (ujung, sisi, pangkal, dan tulang daun): terlipat di
// tulang daun dan ujung-pangkalnya terangkat (daun kering lebih melengkung). Tidak memakai alphaTest yang berat bagi GPU.
const TITIK_DAUN = [[0, 0.5], [0.11, 0.36], [0.2, 0.1], [0.17, -0.24], [0, -0.47], [-0.17, -0.24], [-0.2, 0.1], [-0.11, 0.36], [0, 0.1], [0, -0.24]];
function geoDaunGugur(u0, lipat, lengkung) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(TITIK_DAUN.flatMap(([x, y]) => [x, Math.abs(x) * lipat + y * y * lengkung, -y]), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(TITIK_DAUN.flatMap(([x, y]) => [u0 + 0.25 + x * 0.88, 0.53 + y * 0.88]), 2));
  geo.setIndex([0, 8, 1, 1, 8, 2, 8, 9, 2, 2, 9, 3, 9, 4, 3, 0, 7, 8, 7, 6, 8, 8, 6, 9, 6, 5, 9, 9, 5, 4]);
  geo.computeVertexNormals();
  return geo;
}

// daun yang baru gugur berserakan di bawah tajuk: merata di bawah tajuk, menumpuk di sela akar dan cekungan,
// sebagian keluar dari bayangan pohon, dan bila arah diberikan (sudut di ruang pohon) sebagian terbawa angin ke sana
function buatDaunGugur(r, payung, arah) {
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
  const titik = [];
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    titik.push([Math.cos(a) * d * payung.x, Math.sin(a) * d * payung.z]);
  }
  for (let k = 0; k < 10; k++) {
    const a = r() * Math.PI * 2, d = 1.3 + r() * 4.5, cx = Math.cos(a) * d, cz = Math.sin(a) * d, n = 25 + Math.floor(r() * 30);
    for (let i = 0; i < n; i++) titik.push([cx + gauss() * 0.45, cz + gauss() * 0.45]);
  }
  for (let i = 0; i < 180; i++) {
    const a = r() * Math.PI * 2, d = 1 + Math.pow(r(), 1.8) * 0.6;
    titik.push([Math.cos(a) * d * payung.x, Math.sin(a) * d * payung.z]);
  }
  if (arah !== undefined) {
    for (let i = 0; i < 300; i++) {
      const a = arah + gauss() * 0.35, jauh = payung.x * (0.6 + Math.pow(r(), 1.6) * 1.4);
      titik.push([Math.cos(a) * jauh, Math.sin(a) * jauh]);
    }
  }
  // warna daun gugur (sRGB): yang segar hijau sampai kuning, yang kering oker sampai cokelat tua
  const WARNA = [
    [['#5f8a30', 0.28], ['#9aa63a', 0.22], ['#e0b934', 0.32], ['#ecc84e', 0.18]],
    [['#d39a3c', 0.35], ['#bf6f2c', 0.3], ['#8f5630', 0.22], ['#6a4529', 0.13]],
  ];
  const pilihWarna = (daftar) => { let x = r(); for (const [w, p] of daftar) { if ((x -= p) <= 0) return w; } return daftar[0][0]; };
  const kelompok = [[], []];
  titik.forEach(([x, z]) => {
    const d = Math.hypot(x, z);
    if (d < 1.05) { const k = (1.05 + r() * 0.3) / Math.max(d, 0.01); x *= k; z *= k; }
    kelompok[r() < 0.4 ? 0 : 1].push([x, z]);
  });
  const tekstur = teksturDaunGugur();
  const bahan = new THREE.MeshLambertMaterial({ map: tekstur, side: THREE.DoubleSide });
  const geo = [geoDaunGugur(0, 0.06, 0.05), geoDaunGugur(0.5, 0.18, 0.14)];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(), warna = new THREE.Color();
  const mesh = kelompok.map((daftar, jenis) => {
    const m = new THREE.InstancedMesh(geo[jenis], bahan, daftar.length);
    daftar.forEach(([x, z], i) => {
      // sedikit di bawah bayangan tajuk (y 0,02) supaya ikut gelap; sebagian miring karena menumpuk di atas daun lain
      p.set(x, 0.006 + r() * 0.01, z);
      q.setFromEuler(e.set((r() - 0.5) * 0.3, r() * Math.PI * 2, (r() - 0.5) * 0.3));
      m.setMatrixAt(i, m4.compose(p, q, s.setScalar(0.2 + r() * 0.1)));
      m.setColorAt(i, warna.set(pilihWarna(WARNA[jenis])).multiplyScalar(0.85 + r() * 0.25));
    });
    m.receiveShadow = true;
    return m;
  });
  return {
    mesh,
    jumlah: titik.length,
    hapus: () => { tekstur.dispose(); bahan.dispose(); geo.forEach((x) => x.dispose()); },
  };
}

/* pohon beringin, disusun dari ciri beringin dan ara tua di foto referensi: batang pendek dan gemuk dari banyak akar
   yang menyatu (beralur dalam), akar banir pipih berkelok di tanah, dahan besar menjulur jauh dan meliuk lalu naik ke
   tajuk, tajuk payung jauh lebih lebar dari tingginya yang tersusun dari gumpalan seperti kembang kol (atas terang,
   bawah gelap), tirai akar halus yang menjuntai, dan beberapa akar tiang tebal sampai ke tanah. */
export function buatBeringin(benih, { arahDaun } = {}) {
  const r = acakTetap(benih);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const geoKayu = [], geoAkar = [], titikDahan = [], ujungDahan = [];
  const tinggiBatang = 3.0;

  // batang: inti dikelilingi empat belas akar yang menyatu, menonjol, dan sedikit terpilin
  const inti = new THREE.CylinderGeometry(0.4, 0.56, tinggiBatang + 0.6, 14);
  inti.translate(0, (tinggiBatang + 0.6) / 2, 0);
  geoKayu.push(inti);
  for (let k = 0; k < 14; k++) {
    const sudut = k / 14 * Math.PI * 2 + r() * 0.25, pilin = 0.25 + r() * 0.5, rDasar = 0.66 + r() * 0.12, titik = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6, rr = rDasar * (1 - t * 0.42) + (t < 0.2 ? 0.3 * (1 - t / 0.2) : 0);
      titik.push(V(Math.cos(sudut + t * pilin) * rr, t * (tinggiBatang + 0.5), Math.sin(sudut + t * pilin) * rr));
    }
    geoKayu.push(tabung(new THREE.CatmullRomCurve3(titik), 0.2 + r() * 0.09, 0.14 + r() * 0.04, 14, 8));
  }
  // akar banir: pipih seperti papan, berkelok menjalar jauh di tanah
  for (let k = 0; k < 9; k++) {
    const sudut = k / 9 * Math.PI * 2 + r() * 0.3, jauh = 2.4 + r() * 2.2;
    const arah = V(Math.cos(sudut), 0, Math.sin(sudut)), sisi = V(-arah.z, 0, arah.x);
    const titik = [
      arah.clone().multiplyScalar(0.5).add(V(0, 1.0, 0)),
      arah.clone().multiplyScalar(1.1).add(V(0, 0.38, 0)),
      arah.clone().multiplyScalar(0.3 + jauh * 0.5).addScaledVector(sisi, (r() - 0.5) * 0.9).add(V(0, 0.14, 0)),
      arah.clone().multiplyScalar(jauh).addScaledVector(sisi, (r() - 0.5) * 1.2).add(V(0, 0.02, 0)),
    ];
    geoKayu.push(tabungPipih(new THREE.CatmullRomCurve3(titik), 0.22, 0.07, 0.5, 0.06, 16, 10));
  }
  // kurva meliuk tak beraturan dari a ke b: titik antaranya bergeser ke samping dan melengkung turun di tengah
  const liuk = (a, b, geser, turun) => {
    const sisi = V(a.z - b.z, 0, b.x - a.x).normalize(), titik = [a];
    for (let s = 1; s < 5; s++) {
      const t = s / 5;
      titik.push(a.clone().lerp(b, t).addScaledVector(sisi, (r() - 0.5) * geser).add(V(0, (r() - 0.5) * geser * 0.4 - Math.sin(t * Math.PI) * turun, 0)));
    }
    titik.push(b);
    return new THREE.CatmullRomCurve3(titik);
  };
  // dahan: menjulur hampir mendatar sambil meliuk, bercabang di tengah dan di ujung
  const dahan = (asal, arah, panjang, r0, tingkat) => {
    const akhir = asal.clone().addScaledVector(arah, panjang), r1 = r0 * 0.58;
    const kurva = liuk(asal, akhir, panjang * 0.2, panjang * 0.07);
    geoKayu.push(tabung(kurva, r0, r1, 16, 9));
    [0.3, 0.5, 0.7, 0.9].forEach((t) => titikDahan.push(kurva.getPointAt(t)));
    if (tingkat === 0) { ujungDahan.push(akhir); return; }
    if (r() < 0.75) {
      const t = 0.35 + r() * 0.3, arahSamping = arah.clone().applyAxisAngle(V(0, 1, 0), (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.6));
      arahSamping.y = 0.15 + r() * 0.3;
      dahan(kurva.getPointAt(t), arahSamping.normalize(), panjang * (0.45 + r() * 0.15), (r0 + (r1 - r0) * t) * 0.6, tingkat - 1);
    }
    const n = r() < 0.35 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const arahAnak = arah.clone().applyAxisAngle(V(0, 1, 0), (k - (n - 1) / 2) * (0.5 + r() * 0.35) + (r() - 0.5) * 0.3);
      arahAnak.y = Math.max(0, arahAnak.y) * 0.6 + 0.12 + r() * 0.28;
      dahan(akhir, arahAnak.normalize(), panjang * (0.5 + r() * 0.15), r1 * 0.92, tingkat - 1);
    }
  };
  // batang pecah menjadi lima cabang besar yang naik miring, lalu masing-masing menjulur jauh ke luar
  for (let k = 0; k < 5; k++) {
    const sudut = k / 5 * Math.PI * 2 + r() * 0.5;
    const asal = V(Math.cos(sudut) * 0.25, tinggiBatang - 0.3 + r() * 0.4, Math.sin(sudut) * 0.25);
    const siku = asal.clone().addScaledVector(V(Math.cos(sudut) * 0.8, 1, Math.sin(sudut) * 0.8).normalize(), 1.4 + r() * 0.9);
    geoKayu.push(tabung(liuk(asal, siku, 0.3, 0), 0.44, 0.34, 10, 10));
    titikDahan.push(siku.clone());
    const nJulur = r() < 0.5 ? 2 : 3;
    for (let m = 0; m < nJulur; m++) {
      const s2 = sudut + (m - (nJulur - 1) / 2) * (0.6 + r() * 0.3);
      dahan(siku, V(Math.cos(s2), 0.1 + r() * 0.2, Math.sin(s2)).normalize(), 2.4 + r() * 1.0, 0.3, 2);
    }
  }
  // tirai akar halus: berkelompok di dahan bagian luar, ujungnya berayun seperti bandul
  const akarGantung = (p, panjang, r0, r1, bandul, k) => {
    const titik = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      titik.push(V(p.x + Math.sin(t * 2.6 + k) * (0.04 + r0 * 0.6), p.y - t * panjang, p.z + Math.cos(t * 2.1 + k) * (0.04 + r0 * 0.6)));
    }
    const g = tabung(new THREE.CatmullRomCurve3(titik), r0, r1, 6, 4);
    const n = g.attributes.position.count, gantung = new Float32Array(n);
    for (let i = 0; i < n; i++) gantung[i] = Math.min(1, (p.y - g.attributes.position.getY(i)) / panjang) * bandul;
    g.setAttribute('aGantung', new THREE.BufferAttribute(gantung, 1));
    g.deleteAttribute('normal');
    g.computeVertexNormals();
    geoAkar.push(g);
  };
  const titikLuar = titikDahan.filter((p) => p.y > 3.8 && Math.hypot(p.x, p.z) > 2.2);
  for (let b = 0; b < 34; b++) {
    const asal = titikLuar[Math.floor(r() * titikLuar.length)];
    const banyak = 6 + Math.floor(r() * 9), panjangDasar = 1.2 + r() * Math.min(2.8, asal.y - 1.6);
    for (let k = 0; k < banyak; k++) {
      const p = asal.clone().add(V((r() - 0.5) * 0.5, -r() * 0.15, (r() - 0.5) * 0.5));
      akarGantung(p, panjangDasar * (0.55 + r() * 0.5), 0.006 + r() * 0.006, 0.002, 1, b * 17 + k);
    }
  }
  // akar tiang: tiga sampai lima helai akar terpilin menjadi satu, turun ke tanah lalu melebar di pangkalnya
  const calonTiang = titikDahan.filter((p) => p.y > 4 && Math.hypot(p.x, p.z) > 2.6 && Math.hypot(p.x, p.z) < 6);
  const tiang = [];
  for (let coba = 0; coba < 60 && tiang.length < 6; coba++) {
    const p = calonTiang[Math.floor(r() * calonTiang.length)];
    if (p && tiang.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.8)) tiang.push(p);
  }
  tiang.forEach((p) => {
    const helai = 3 + Math.floor(r() * 3), tebal = 0.06 + r() * 0.04;
    for (let h = 0; h < helai; h++) {
      const fase = h / helai * Math.PI * 2 + r(), titik = [];
      for (let s = 0; s <= 8; s++) {
        const t = s / 8, rr = tebal * 1.2 + (t > 0.82 ? (t - 0.82) / 0.18 * 0.4 : 0), sdt = fase + t * 2.4;
        titik.push(V(p.x + Math.cos(sdt) * rr + Math.sin(t * 3 + h) * 0.04, p.y * (1 - t) - (s === 8 ? 0.06 : 0), p.z + Math.sin(sdt) * rr));
      }
      geoKayu.push(tabung(new THREE.CatmullRomCurve3(titik), tebal * 0.6, tebal * (1.1 + r() * 0.3), 14, 6));
    }
  });

  const batang = mergeGeometries(geoKayu, false), akar = mergeGeometries(geoAkar, false);
  geoKayu.concat(geoAkar).forEach((g) => g.dispose());

  // tajuk payung: gumpalan di ujung dahan ditambah gumpalan di permukaan payung supaya penuh dan bergelombang
  const gumpal = ujungDahan.map((p) => ({ p: p.clone().add(V(0, 0.4, 0)), r: 1.0 + r() * 0.6 }));
  const PAYUNG = { x: 8.2, z: 7.6, bawah: 4.9, atas: 10.2 };
  titikDahan.filter((p) => p.y > 4.5 && Math.hypot(p.x, p.z) > 3).forEach((p) => { if (r() < 0.25) gumpal.push({ p: p.clone().add(V(0, 0.5, 0)), r: 0.9 + r() * 0.6 }); });
  for (let k = 0; k < 66; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const tinggiGumpal = PAYUNG.bawah + (PAYUNG.atas - PAYUNG.bawah) * Math.sqrt(Math.max(0, 1 - d * d)) * (0.78 + r() * 0.22);
    gumpal.push({ p: V(Math.cos(a) * d * PAYUNG.x, tinggiGumpal, Math.sin(a) * d * PAYUNG.z), r: 1.2 + r() * 0.9 });
  }
  const kartu = [];
  for (const gp of gumpal) {
    const n = Math.round(6 + gp.r * 7);
    for (let k = 0; k < n; k++) {
      const d = V(r() * 2 - 1, r() * 1.7 - 0.55, r() * 2 - 1).normalize();
      kartu.push({ p: gp.p.clone().addScaledVector(d, gp.r * (0.5 + r() * 0.5)), d, terang: 0.5 + 0.32 * (d.y * 0.5 + 0.5) + 0.18 * (gp.p.y - PAYUNG.bawah) / (PAYUNG.atas - PAYUNG.bawah) });
    }
  }
  const tinggi = PAYUNG.atas;
  const kulitT = teksturKulitBeringin(), daunT = teksturGerombolBeringin();
  const kayu = denganAngin(new THREE.MeshStandardMaterial({ map: kulitT, bumpMap: kulitT, bumpScale: 1.4, roughness: 0.92 }), tinggi);
  const kayuAkar = denganAngin(new THREE.MeshStandardMaterial({ map: kulitT, color: 0x9c8670, roughness: 0.9 }), tinggi, { berayun: true });
  const daun = denganAngin(new THREE.MeshLambertMaterial({ map: daunT, alphaTest: 0.42, side: THREE.DoubleSide }), tinggi, { berkibar: true });

  const pohon = new THREE.Group();
  const batangMesh = new THREE.Mesh(batang, kayu), akarMesh = new THREE.Mesh(akar, kayuAkar);
  batangMesh.castShadow = batangMesh.receiveShadow = akarMesh.castShadow = true;
  pohon.add(batangMesh, akarMesh);
  const tajuk = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), daun, kartu.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qz = new THREE.Quaternion(), s = new THREE.Vector3(), warna = new THREE.Color();
  kartu.forEach((k, i) => {
    q.setFromUnitVectors(V(0, 0, 1), k.d.clone().add(V((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7)).normalize());
    q.multiply(qz.setFromAxisAngle(V(0, 0, 1), r() * 6.28));
    m4.compose(k.p, q, s.setScalar(0.85 + r() * 0.55));
    tajuk.setMatrixAt(i, m4);
    // atas tajuk terkena cahaya: lebih terang dan kekuningan; bawah dan dalam gumpalan gelap
    const t = Math.min(1.15, k.terang);
    tajuk.setColorAt(i, warna.setRGB(t * (0.86 + t * 0.12 + r() * 0.06), t * (0.95 + r() * 0.06), t * (0.72 + r() * 0.1)));
  });
  pohon.add(tajuk);
  const bayangT = teksturBayangTajuk();
  const bayangBahan = new THREE.MeshBasicMaterial({ map: bayangT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const bayangan = new THREE.Mesh(new THREE.PlaneGeometry(PAYUNG.x * 2.3, PAYUNG.z * 2.3), bayangBahan);
  bayangan.rotation.x = -Math.PI / 2;
  bayangan.position.y = 0.02;
  pohon.add(bayangan);
  const daunGugur = buatDaunGugur(r, PAYUNG, arahDaun);
  pohon.add(...daunGugur.mesh);

  return {
    pohon,
    jumlahDaun: kartu.length,
    jumlahDaunGugur: daunGugur.jumlah,
    hapus: () => { daunGugur.hapus(); [kulitT, daunT, bayangT].forEach((t) => t.dispose()); [kayu, kayuAkar, daun, bayangBahan].forEach((b) => b.dispose()); [batang, akar, tajuk.geometry, bayangan.geometry].forEach((g) => g.dispose()); },
  };
}
