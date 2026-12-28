/* Tampilan dan gerak halaman (tanpa logika klasifikasi).
   - layar pembuka (Beranda): tampil sekali per sesi, bisa dibuka lagi dari puncak Beranda
   - nav menyusut saat scroll, animasi muncul, kalimat menyala per kata
   - chip kata yang berputar di judul, tab "Cara kerja" yang jalan sendiri
   - angka dari data/metrics.json lewat atribut data-metric
   Semua gerak berhenti bila "kurangi animasi" aktif. */
(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.remove('tanpa-js');
  const kurangiGerak = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAMA = { battery: 'Baterai', biological: 'Organik', cardboard: 'Kardus', clothes: 'Pakaian', glass: 'Kaca', metal: 'Logam', paper: 'Kertas', plastic: 'Plastik', shoes: 'Sepatu', trash: 'Residu' };
  const angkaID = new Intl.NumberFormat('id-ID');

  /* ---------- angka dari metrics.json ---------- */
  const ambil = (obj, jalur) => jalur.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const FORMAT = {
    ribu: (v) => angkaID.format(v),
    persen: (v) => (v * 100).toFixed(2) + '%',
    mb: (v) => v.toFixed(2) + ' MB',
    ms: (v) => Math.round(v) + ' ms',
  };
  function isiAngka(m) {
    document.querySelectorAll('[data-metric]').forEach((el) => {
      const v = ambil(m, el.dataset.metric);
      if (typeof v !== 'number') return;
      el.textContent = (FORMAT[el.dataset.format] || FORMAT.ribu)(v);
    });
    document.querySelectorAll('[data-selisih]').forEach((el) => {
      const [a, b] = el.dataset.selisih.split('|').map((j) => ambil(m, j));
      if (typeof a === 'number' && typeof b === 'number') el.textContent = '+' + ((a - b) * 100).toFixed(2) + ' poin';
    });
    document.querySelectorAll('[data-meter]').forEach((el) => {
      const v = ambil(m, el.dataset.meter);
      // shortcut: skala batang tetap 85–100%, perlu diubah bila akurasi model turun di bawah 85%
      if (typeof v === 'number') el.style.setProperty('--p', Math.max(0.02, Math.min(1, (v - 0.85) / 0.15)).toFixed(4));
    });
    const wadah = document.querySelector('[data-tertukar]');
    const daftar = m.top_confusions && m.top_confusions.ensemble;
    if (wadah && Array.isArray(daftar)) {
      const uji = ambil(m, 'dataset.split.test');
      const panah = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
      wadah.innerHTML = daftar.slice(0, 5).map((c) => `
        <article class="kartu-tertukar">
          <div class="kartu-tertukar__foto">
            <img src="samples/${c.true}_1.jpg" alt="Contoh ${NAMA[c.true] || c.true}" loading="lazy" decoding="async">${panah}<img src="samples/${c.pred}_1.jpg" alt="Contoh ${NAMA[c.pred] || c.pred}" loading="lazy" decoding="async">
          </div>
          <b>${NAMA[c.true] || c.true} dikira ${(NAMA[c.pred] || c.pred).toLowerCase()}</b>
          <small>${angkaID.format(c.count)} foto dari ${typeof uji === 'number' ? angkaID.format(uji) : '—'}</small>
        </article>`).join('');
    }
  }
  const butuhAngka = document.querySelector('[data-metric], [data-meter], [data-tertukar], [data-selisih]');
  const angkaSiap = butuhAngka
    ? fetch('data/metrics.json', { cache: 'no-cache' }).then((r) => r.json()).then(isiAngka).catch(() => {})
    : Promise.resolve();

  /* ---------- nav menyusut ---------- */
  const nav = document.querySelector('.nav');
  if (nav) {
    const cek = () => nav.classList.toggle('is-ringkas', window.scrollY > 140);
    cek();
    window.addEventListener('scroll', cek, { passive: true });
  }

  /* ---------- gulir halus (pola gulir lunablack.co.za) ----------
     Roda tetikus tidak melompat: halaman meluncur pelan dan berat ke tujuan dengan redaman (sekitar 2,2 per detik,
     mendekati luncuran Luna Black); gulir dari kode memakai redaman lebih cepat. Yang digeser tetap posisi
     gulir asli, jadi elemen sticky, nav, dan semua pemicu scroll tetap jalan. Hanya untuk tetikus dan trackpad;
     sentuhan, keyboard, dan bilah gulir tetap bawaan browser. Mati bila "kurangi animasi" aktif. */
  const gulir = (() => {
    const nyala = !kurangiGerak && window.matchMedia('(pointer: fine)').matches;
    const REDAMAN_RODA = 2.2, REDAMAN_KODE = 4.5;
    let tujuan = 0, posisi = 0, ditulis = 0, jalan = false, lalu = 0, redaman = REDAMAN_RODA;
    const maks = () => Math.max(0, root.scrollHeight - window.innerHeight);
    const terkunci = () => root.style.overflow === 'hidden' || document.body.style.overflow === 'hidden';
    const henti = () => { jalan = false; tujuan = posisi = window.scrollY; };
    const langkah = (t) => {
      if (!jalan) return;
      if (terkunci()) { henti(); return; }
      // halaman bergeser sendiri (mis. gambar di atas selesai dimuat): ikut geser supaya luncuran tidak tersentak
      const geserLuar = window.scrollY - ditulis;
      if (Math.abs(geserLuar) > 1.5) { posisi += geserLuar; tujuan += geserLuar; }
      const dt = Math.min(0.05, (t - lalu) / 1000);
      lalu = t;
      posisi += (tujuan - posisi) * (1 - Math.exp(-dt * redaman));
      if (Math.abs(tujuan - posisi) < 0.5) posisi = tujuan;
      window.scrollTo({ top: posisi, behavior: 'instant' });
      ditulis = window.scrollY;
      if (posisi === tujuan) { jalan = false; return; }
      requestAnimationFrame(langkah);
    };
    const mulai = () => {
      if (jalan) return;
      jalan = true;
      lalu = performance.now();
      ditulis = window.scrollY;
      requestAnimationFrame(langkah);
    };
    const ke = (y) => {
      if (!nyala) { window.scrollTo({ top: y, behavior: 'smooth' }); return; }
      if (!jalan) posisi = window.scrollY;
      tujuan = Math.max(0, Math.min(maks(), y));
      redaman = REDAMAN_KODE;
      mulai();
    };
    if (nyala) {
      // bagian yang bisa digulir sendiri (daftar, tabel lebar) tetap memakai gulir bawaannya
      const gulirSendiri = (el, dy) => {
        for (; el && el !== document.body && el !== root; el = el.parentElement) {
          if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
          if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
        }
        return false;
      };
      window.addEventListener('wheel', (e) => {
        if (e.defaultPrevented || e.ctrlKey || terkunci()) return;
        const satuan = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
        const dy = e.deltaY * satuan;
        if (!dy || Math.abs(e.deltaX * satuan) > Math.abs(dy) || gulirSendiri(e.target, dy)) return;
        e.preventDefault();
        if (!jalan) posisi = tujuan = window.scrollY;
        tujuan = Math.max(0, Math.min(maks(), tujuan + Math.max(-240, Math.min(240, dy))));
        redaman = REDAMAN_RODA;
        mulai();
      }, { passive: false });
      // keyboard, klik (bilah gulir, tautan), atau sentuhan mengambil alih: luncuran berhenti di tempat
      ['keydown', 'pointerdown', 'touchstart'].forEach((jenis) => window.addEventListener(jenis, () => { if (jalan) henti(); }, { passive: true }));
    }
    return { ke };
  })();

  /* ---------- muncul saat scroll ---------- */
  const amati = 'IntersectionObserver' in window
    ? new IntersectionObserver((entri) => {
        entri.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-tampil'); amati.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 })
    : null;
  document.querySelectorAll('[data-muncul], .meter').forEach((el) => {
    if (amati && !kurangiGerak) amati.observe(el); else el.classList.add('is-tampil');
  });

  /* ---------- kalimat menyala per kata ---------- */
  const kalimat = document.querySelector('[data-nyala]');
  if (kalimat) {
    angkaSiap.then(() => {
      const pecah = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === Node.TEXT_NODE) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((bag) => {
              if (!bag) return;
              if (/^\s+$/.test(bag)) { frag.appendChild(document.createTextNode(bag)); return; }
              const s = document.createElement('span'); s.className = 'kata'; s.textContent = bag; frag.appendChild(s);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === Node.ELEMENT_NODE) {
            n.classList.add('kata');
          }
        });
      };
      pecah(kalimat);
      const kata = [...kalimat.querySelectorAll('.kata')];
      if (kurangiGerak) { kata.forEach((k) => k.classList.add('nyala')); return; }
      // tiap kata berubah dari buram dan pucat ke tajam dan gelap sepanjang tiga langkah kata, berurutan mengikuti gulir
      let jadwal = 0;
      const LEBAR = 3;
      const perbarui = () => {
        jadwal = 0;
        const r = kalimat.getBoundingClientRect();
        const vh = window.innerHeight;
        const p = Math.max(0, Math.min(1, (vh * 0.82 - r.top) / (r.height + vh * 0.35)));
        kata.forEach((k, i) => {
          const v = Math.max(0, Math.min(1, (p * (kata.length + LEBAR) - i) / LEBAR));
          k.style.setProperty('--k', v.toFixed(3));
          k.classList.toggle('nyala', v >= 1);
        });
      };
      window.addEventListener('scroll', () => { if (!jadwal) jadwal = requestAnimationFrame(perbarui); }, { passive: true });
      perbarui();
    });
  }

  /* ---------- judul naik dari balik garis (pola gulir lunablack.co.za) ----------
     Tiap kata judul dibungkus topeng; saat judul masuk layar, kata-katanya naik dari bawah garis, berurutan per
     baris. Tata letak tidak berubah: pembungkusnya inline-block dengan spasi yang sama di antara kata. */
  const judulNaik = kurangiGerak || !('IntersectionObserver' in window) ? []
    : [...document.querySelectorAll('.judul-2, .judul-besar')].filter((h) => !h.closest('.hero'));
  if (judulNaik.length) {
    const bungkus = (isi) => {
      const luar = document.createElement('span'), dalam = document.createElement('span');
      luar.className = 'naik';
      dalam.append(isi);
      luar.appendChild(dalam);
      return luar;
    };
    const pecahJudul = (el) => {
      [...el.childNodes].forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((bag) => {
            if (bag) frag.appendChild(/^\s+$/.test(bag) ? document.createTextNode(bag) : bungkus(bag));
          });
          n.replaceWith(frag);
        } else if (n.nodeType === Node.ELEMENT_NODE && n.tagName !== 'BR') {
          const tempat = document.createComment('');
          n.replaceWith(tempat);
          tempat.replaceWith(bungkus(n));
        }
      });
    };
    // jeda tiap kata: baris berikutnya menyusul sedikit, kata dalam satu baris beruntun cepat
    const tandaiBaris = (el) => {
      let baris = -1, atas = null, urut = 0;
      el.querySelectorAll('.naik').forEach((s) => {
        const y = s.offsetTop;
        if (atas === null || Math.abs(y - atas) > 4) { baris += 1; atas = y; urut = 0; }
        s.style.setProperty('--tunda-naik', (baris * 0.1 + urut * 0.035).toFixed(3) + 's');
        urut += 1;
      });
    };
    const amatiJudul = new IntersectionObserver((entri) => entri.forEach((e) => {
      if (!e.isIntersecting) return;
      tandaiBaris(e.target);
      e.target.classList.add('is-naik');
      amatiJudul.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.2 });
    judulNaik.forEach((h) => { pecahJudul(h); h.classList.add('judul-naik'); amatiJudul.observe(h); });
  }

  /* ---------- bentuk yang terbuka mengikuti gulir (pola gulir lunablack.co.za) ----------
     Elemen ber-data-gulir mendapat --g: 0 saat tepi atasnya baru masuk dari bawah layar, 1 setelah naik sejauh
     data-gulir × tinggi layar. CSS memakai --g untuk membuka topeng lengkung dan melebarkan pita. */
  const ikutGulir = kurangiGerak ? [] : [...document.querySelectorAll('[data-gulir]')];
  if (ikutGulir.length) {
    let jadwal = 0;
    const ukurGulir = () => {
      jadwal = 0;
      const vh = window.innerHeight;
      ikutGulir.forEach((el) => {
        const g = (vh - el.getBoundingClientRect().top) / (vh * (parseFloat(el.dataset.gulir) || 0.6));
        el.style.setProperty('--g', Math.max(0, Math.min(1, g)).toFixed(4));
      });
    };
    window.addEventListener('scroll', () => { if (!jadwal) jadwal = requestAnimationFrame(ukurGulir); }, { passive: true });
    window.addEventListener('resize', ukurGulir);
    ukurGulir();
  }

  /* ---------- galeri foto berputar (pola beranda gosparrow.ca) ----------
     Kartu foto mula-mula bertumpuk di tengah, angka besar naik dari balik garis, lalu kartu dibagikan ke lintasan elips
     dan berputar pelan (satu putaran sekitar 80 detik). Di layar lebar lintasannya seperti cincin: kartu di separuh
     atas lebih kecil dan lewat di balik angka, kartu di separuh bawah lewat di depannya. Kursor di atas kartu
     memperlambat putaran dan mengangkat kartu itu. Putaran berhenti saat galeri tidak terlihat. */
  document.querySelectorAll('[data-orbit]').forEach((panggung) => {
    const kartu = [...panggung.querySelectorAll('.orbit__kartu')];
    const n = kartu.length;
    if (!n) return;
    // kemiringan dan ukuran sedikit berbeda tiap kartu (tetap sama tiap kunjungan), plus miringnya saat bertumpuk
    const MIRING = [-6, 3, -2, 5, -4, 2, 6, -3, 1, -5], UKURAN = [0.98, 1.04, 0.95, 1.02, 0.97, 1.05, 0.96, 1.01, 1.03, 0.94];
    const TUMPUK = [-8, 5, -3, 9, -6, 2, 7, -4, 4, -9];
    const PUTARAN = 80;
    const angkat = kartu.map(() => 0);
    let rx = 0, ry = 0, cincin = true, sudut = -Math.PI / 2, kec = 1, kecTarget = 1, disorot = null, t0 = null, lalu = 0, jalan = false;
    // lintasan dibatasi supaya kartu terbesar (skala 1,05, terangkat 1,08, dan miring) tetap di dalam panggung
    // dan tidak menutupi keterangan di bawahnya
    const ukur = () => {
      const r = panggung.getBoundingClientRect();
      cincin = r.width >= 700;
      // ke samping kartu boleh masuk ke tepi halaman asal tidak keluar layar
      const ruangX = Math.min(r.left + r.width / 2, window.innerWidth - r.left - r.width / 2);
      rx = Math.max(0, Math.min(r.width * (cincin ? 0.4 : 0.36), ruangX - kartu[0].offsetWidth * 0.62));
      ry = Math.max(0, Math.min(r.height * (cincin ? 0.29 : 0.36), r.height / 2 - kartu[0].offsetHeight * 0.62));
    };
    const halus = (k) => 1 - Math.pow(1 - k, 3);
    const batas = (v) => Math.max(0, Math.min(1, v));
    const tata = (t) => {
      kartu.forEach((el, i) => {
        const a = sudut + (i / n) * Math.PI * 2;
        const dalam = (Math.sin(a) + 1) / 2;                       // 0 = belakang (atas), 1 = depan (bawah)
        const k = t0 === null ? 1 : halus(batas((t - t0 - 0.45 - i * 0.07) / 1.15));
        const muncul = t0 === null ? 1 : batas((t - t0) / 0.35);
        const s = (0.86 + (UKURAN[i % 10] * (cincin ? 0.8 + 0.2 * dalam : 1) - 0.86) * k) * (1 + 0.08 * angkat[i]);
        const rot = TUMPUK[i % 10] + (MIRING[i % 10] - TUMPUK[i % 10]) * k;
        el.style.transform = `translate(-50%, -50%) translate(${(Math.cos(a) * rx * k).toFixed(1)}px, ${(Math.sin(a) * ry * k).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(3)})`;
        el.style.opacity = muncul.toFixed(3);
        el.style.zIndex = el === disorot ? 30 : cincin && dalam < 0.5 ? 1 + Math.round(dalam * 6) : 6 + Math.round(dalam * 10);
      });
    };
    window.addEventListener('resize', () => { ukur(); if (!jalan) tata(t0 === null ? 0 : performance.now() / 1000); });
    ukur();
    if (kurangiGerak) {                                               // tanpa gerak: kartu langsung di lintasannya
      angkaSiap.then(() => { panggung.classList.add('is-mulai'); tata(0); });
      return;
    }
    const langkah = (ms) => {
      if (!jalan) return;
      const t = ms / 1000, dt = Math.min(0.05, t - lalu);
      lalu = t;
      kec += (kecTarget - kec) * (1 - Math.exp(-dt * 4));
      sudut += dt * kec * (Math.PI * 2 / PUTARAN);
      kartu.forEach((el, i) => { angkat[i] += ((el === disorot ? 1 : 0) - angkat[i]) * (1 - Math.exp(-dt * 10)); });
      tata(t);
      requestAnimationFrame(langkah);
    };
    kartu.forEach((el) => {
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { disorot = el; kecTarget = 0.12; } });
      el.addEventListener('pointerleave', () => { if (disorot === el) disorot = null; kecTarget = 1; });
    });
    // mulai saat galeri terlihat (setelah angkanya terisi); berhenti saat keluar layar
    angkaSiap.then(() => new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (t0 === null) { t0 = performance.now() / 1000; panggung.classList.add('is-mulai'); }
        if (!jalan) { jalan = true; lalu = performance.now() / 1000; requestAnimationFrame(langkah); }
      } else jalan = false;
    }, { threshold: 0.2 }).observe(panggung));
  });

  /* ---------- chip kata yang berputar ---------- */
  document.querySelectorAll('[data-putar]').forEach((chip) => {
    const rolFoto = chip.querySelector('.chip-putar__rol');
    const jendela = chip.querySelector('.chip-putar__kata');
    const rolKata = chip.querySelector('.chip-putar__kata-rol');
    if (!rolFoto || !jendela || !rolKata) return;
    // salinan item pertama di akhir supaya putaran terus maju tanpa loncat balik
    rolFoto.appendChild(rolFoto.firstElementChild.cloneNode(true));
    rolKata.appendChild(rolKata.firstElementChild.cloneNode(true));
    const kata = [...rolKata.children];
    const jumlah = kata.length - 1;
    let i = 0;
    const lebar = () => kata.map((k) => Math.ceil(k.getBoundingClientRect().width));
    let ukuran = lebar();
    const pasang = (idx, animasi) => {
      chip.style.transition = animasi ? '' : 'none';
      [rolFoto, rolKata, jendela].forEach((el) => { el.style.transition = animasi ? '' : 'none'; });
      rolFoto.style.transform = `translateY(${-idx}em)`;
      rolKata.style.transform = `translateY(calc(${-idx} * var(--tinggi)))`;
      jendela.style.width = ukuran[idx] + 'px';
      chip.style.setProperty('--warna', kata[idx].dataset.warna);
      chip.style.setProperty('--teks', kata[idx].dataset.teks);
    };
    document.fonts && document.fonts.ready.then(() => { ukuran = lebar(); pasang(i, false); });
    pasang(0, false);
    if (kurangiGerak) return;
    window.addEventListener('resize', () => { ukuran = lebar(); pasang(i, false); });
    setInterval(() => {
      if (document.hidden || i >= jumlah) return;  // tunggu kembali ke awal bila timer reset tertunda
      i += 1;
      pasang(i, true);
      if (i === jumlah) setTimeout(() => { i = 0; pasang(0, false); }, 800);
    }, 2400);
  });

  /* ---------- tab "Cara kerja" ---------- */
  document.querySelectorAll('[data-langkah]').forEach((wadah) => {
    const tab = [...wadah.querySelectorAll('.langkah')];
    const panel = [...wadah.querySelectorAll('.panel-langkah')];
    const DURASI = 6000;
    let aktif = 0, timer = 0, terlihat = false, dijeda = false;
    const tampilkan = (k, fokus) => {
      aktif = k;
      tab.forEach((t, j) => {
        const on = j === k;
        t.classList.toggle('is-aktif', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        t.classList.remove('is-jalan');
      });
      panel.forEach((p, j) => { p.classList.toggle('is-aktif', j === k); p.hidden = false; p.setAttribute('aria-hidden', j === k ? 'false' : 'true'); });
      if (fokus) tab[k].focus();
      jalan();
    };
    const jalan = () => {
      clearTimeout(timer);
      if (kurangiGerak || !terlihat || dijeda) return;
      const t = tab[aktif];
      void t.offsetWidth;
      t.style.setProperty('--durasi', DURASI + 'ms');
      t.classList.add('is-jalan');
      timer = setTimeout(() => tampilkan((aktif + 1) % tab.length), DURASI);
    };
    tab.forEach((t, j) => {
      t.addEventListener('click', () => { dijeda = true; tampilkan(j); });
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); dijeda = true; tampilkan((j + 1) % tab.length, true); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); dijeda = true; tampilkan((j - 1 + tab.length) % tab.length, true); }
      });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((e) => { terlihat = e[0].isIntersecting; terlihat ? jalan() : clearTimeout(timer); }, { threshold: 0.35 }).observe(wadah);
    }
    tampilkan(0);
  });

  /* ---------- layar pembuka: tong pilah 3D di halaman rumah dengan sampah berjatuhan. Digulir (atau tombol Masuk)
     untuk masuk ke Beranda; di puncak Beranda, gulir ke atas lagi, tarik layar ke bawah, atau klik logo untuk kembali.
     Tampil sendiri sekali per sesi; ?pembuka di URL memaksanya tampil. ---------- */
  const jendelaHero = document.querySelector('.jendela[data-demo]');
  const mulaiDemo = () => { if (jendelaHero) jendelaHero.classList.add('is-demo'); };
  const pembuka = document.getElementById('pembuka');
  if (!pembuka || kurangiGerak) { if (pembuka) pembuka.remove(); mulaiDemo(); return; }
  const paksa = new URLSearchParams(location.search).has('pembuka');
  let sudah = false;
  try { sudah = sessionStorage.getItem('pilah-pembuka') === '1'; } catch (e) { /* mode privat */ }

  const lainnya = [...document.body.children].filter((el) => el !== pembuka && el.tagName !== 'SCRIPT');
  const kanvas = pembuka.querySelector('.pembuka__kanvas');
  const atas = pembuka.querySelector('.pembuka__atas');
  const status = pembuka.querySelector('.pembuka__status');
  const tombolSuara = pembuka.querySelector('[data-suara]');
  const tombolSuasana = [...pembuka.querySelectorAll('[data-suasana]')];
  const pemilihSuasana = pembuka.querySelector('.pembuka__suasana');
  // suasana rumah (malam atau siang) diingat seperti mode lampu di dwaynekoh.com
  let suasanaMalam = true;
  try { suasanaMalam = localStorage.getItem('pilah-suasana') !== 'siang'; } catch (e) { /* abaikan */ }
  const aturSuasana = (malam, langsung) => {
    suasanaMalam = malam;
    tombolSuasana.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.suasana === 'malam') === malam)));
    try { localStorage.setItem('pilah-suasana', malam ? 'malam' : 'siang'); } catch (e) { /* abaikan */ }
    if (adegan) adegan.aturMalam(malam, langsung);
    if (suara) suara.aturMalam(malam);
  };
  tombolSuasana.forEach((b) => b.addEventListener('click', () => aturSuasana(b.dataset.suasana === 'malam')));
  tombolSuara.addEventListener('click', () => aturSuara(!suaraNyala));
  // bila suara pernah dinyalakan, lagu mulai pada klik atau tombol pertama (peramban melarang suara sebelum itu)
  const mulaiSuaraTertunda = (e) => { if (suaraNyala && aktif && e.target !== tombolSuara) siapkanSuara().then((s) => { if (suaraNyala && aktif) s.mulai(); }).catch(() => {}); };
  pembuka.addEventListener('pointerdown', mulaiSuaraTertunda);
  window.addEventListener('keydown', mulaiSuaraTertunda);
  const batas = (v) => Math.min(1, Math.max(0, v));
  const layarSentuh = window.matchMedia('(pointer: coarse)').matches;

  let adegan = null, memuat = false, gagal = false, aktif = false, berjalan = false;
  let suara = null, suaraNyala = false;
  try { suaraNyala = localStorage.getItem('pilah-suara') === 'nyala'; } catch (e) { /* abaikan */ }
  const siapkanSuara = () => (suara ? Promise.resolve(suara) : import(new URL('js/suara-rumah.js?v=1', document.baseURI).href)
    .then((m) => { suara = suara || m.buatSuara(); suara.aturMalam(suasanaMalam); return suara; }));
  const aturSuara = (nyala) => {
    suaraNyala = nyala;
    tombolSuara.setAttribute('aria-pressed', String(nyala));
    try { localStorage.setItem('pilah-suara', nyala ? 'nyala' : 'mati'); } catch (e) { /* abaikan */ }
    if (nyala) siapkanSuara().then((s) => { if (suaraNyala && aktif) s.mulai(); }).catch(() => {});
    else if (suara) suara.redam();
  };
  let target = 0, maju = 0, asal = 0, otomatis = false, inputTerakhir = 0, lalu = 0;
  let mx = 0, my = 0, mxH = 0, myH = 0;
  const ukurUlang = () => { if (adegan) adegan.ukur(); };

  // petunjuk singkat di Beranda tentang cara kembali ke layar tong (sekali per sesi)
  let petunjuk = null, petunjukWaktu = 0;
  const sembunyikanPetunjuk = () => { clearTimeout(petunjukWaktu); if (petunjuk) petunjuk.classList.remove('is-tampil'); };
  const tampilkanPetunjuk = () => {
    try {
      if (sessionStorage.getItem('pilah-petunjuk') === '1') return;
      sessionStorage.setItem('pilah-petunjuk', '1');
    } catch (e) { /* abaikan */ }
    if (!petunjuk) {
      petunjuk = document.createElement('p');
      petunjuk.className = 'petunjuk-kembali';
      petunjuk.setAttribute('aria-hidden', 'true');
      petunjuk.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></svg>'
        + (layarSentuh ? 'Tarik layar ke bawah untuk kembali ke rumah' : 'Gulir ke atas untuk kembali ke rumah');
      document.body.appendChild(petunjuk);
    }
    requestAnimationFrame(() => petunjuk.classList.add('is-tampil'));
    petunjukWaktu = setTimeout(sembunyikanPetunjuk, 4500);
    window.addEventListener('scroll', sembunyikanPetunjuk, { once: true, passive: true });
  };

  // adegan 3D dimuat terpisah (Three.js dari CDN); tanpa WebGL atau tanpa internet, layar pembuka dilewati
  const muatAdegan = () => {
    if (adegan || memuat) return;
    memuat = true;
    const muatPersen = (p) => {
      pembuka.style.setProperty('--muat', p.toFixed(3));
      status.textContent = `Memuat rumah ${Math.round(p * 100)}%`;
    };
    muatPersen(0);
    import(new URL('js/pembuka3d.js?v=48', document.baseURI).href)
      .then((m) => m.buatAdegan(kanvas, { kemajuan: muatPersen }))
      .then((a) => {
        adegan = a;
        adegan.ukur();
        adegan.aturMalam(suasanaMalam, true);
        pembuka.style.setProperty('--muat', '1');
        pembuka.classList.add('is-termuat');
        setTimeout(() => { status.textContent = ''; }, 600);
      })
      .catch(() => {
        gagal = true;
        if (tombolRumah) tombolRumah.hidden = true;
        tutup(true);
      });
  };

  // setelah dilepas, perjalanan ke Beranda (atau kembali ke rumah) berjalan dengan durasi tetap dan percepatan halus
  const halus = (k) => (1 - Math.cos(Math.PI * k)) / 2;
  let lintasan = null;
  const jalankan = (ke) => {
    otomatis = true;
    target = ke;
    lintasan = { dari: maju, ke, mulai: performance.now(), durasi: 1000 + Math.abs(ke - maju) * 3000 };
  };
  const geser = (d) => { otomatis = false; lintasan = null; target = batas(target + d); inputTerakhir = performance.now(); };
  const masuk = () => jalankan(1);
  const kembali = () => jalankan(0);

  const bingkai = (t) => {
    const dt = Math.min(0.05, (t - lalu) / 1000);
    lalu = t;
    // dilepas di tengah jalan: lanjut bila sudah lewat 30% dari titik awal, kalau belum kembali ke titik awal
    if (!otomatis && target > 0 && target < 1 && t - inputTerakhir > 260) jalankan(Math.abs(target - asal) > 0.3 ? 1 - asal : asal);
    if (lintasan) {
      const k = batas((t - lintasan.mulai) / lintasan.durasi);
      maju = lintasan.dari + (lintasan.ke - lintasan.dari) * halus(k);
      if (k >= 1) lintasan = null;
    } else maju += (target - maju) * (1 - Math.exp(-dt * 4.5));
    if (target === 0 && maju < 0.002) { maju = 0; asal = 0; }
    mxH += (mx - mxH) * (1 - Math.exp(-dt * 3));
    myH += (my - myH) * (1 - Math.exp(-dt * 3));
    if (adegan) adegan.gambar(maju, mxH, myH, t / 1000);
    kanvas.style.opacity = batas(1 - (maju - 0.62) / 0.37).toFixed(3);
    const teks = batas(1 - maju / 0.28).toFixed(3);
    atas.style.opacity = teks;
    pemilihSuasana.style.opacity = teks;
    pembuka.style.setProperty('--latar', batas(1 - (maju - 0.6) / 0.39).toFixed(3));
    if (target === 1 && maju > 0.985) tutup(false);
    if (!aktif) { berjalan = false; return; }
    requestAnimationFrame(bingkai);
  };

  /* dariBeranda: dibuka dari Beranda, jadi adegan mulai dari keadaan "sudah masuk" lalu mundur ke tong */
  const buka = (dariBeranda) => {
    if (aktif || gagal) return;
    aktif = true;
    sembunyikanPetunjuk();
    pembuka.hidden = false;
    pembuka.classList.remove('is-lewati', 'is-selesai');
    root.style.overflow = 'hidden';
    lainnya.forEach((el) => el.setAttribute('inert', ''));
    asal = dariBeranda ? 1 : 0;
    maju = target = asal;
    otomatis = false;
    lintasan = null;
    window.addEventListener('resize', ukurUlang);
    muatAdegan();
    if (suaraNyala && suara) suara.mulai();
    pembuka.focus({ preventScroll: true });
    if (!berjalan) { berjalan = true; lalu = performance.now(); requestAnimationFrame(bingkai); }
  };

  const tutup = (cepat) => {
    if (!aktif) return;
    aktif = false;
    if (suara) suara.redam();
    pembuka.classList.add(cepat ? 'is-lewati' : 'is-selesai');
    try { sessionStorage.setItem('pilah-pembuka', '1'); } catch (e) { /* abaikan */ }
    lainnya.forEach((el) => el.removeAttribute('inert'));
    window.removeEventListener('resize', ukurUlang);
    setTimeout(mulaiDemo, 250);
    // scroll dibuka sedikit lebih lambat supaya sisa gulir trackpad tidak ikut menggeser Beranda;
    // adegan 3D disimpan supaya bisa dibuka lagi tanpa memuat ulang
    setTimeout(() => {
      if (aktif) return;
      root.style.overflow = '';
      pembuka.hidden = true;
      if (!gagal) tampilkanPetunjuk();
    }, cepat ? 380 : 480);
  };

  pembuka.querySelector('[data-lewati]').addEventListener('click', () => tutup(true));
  window.addEventListener('keydown', (e) => {
    if (aktif) {
      if (e.key === 'Escape') { tutup(true); return; }
      const diTombol = e.target.closest && e.target.closest('button, a');
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (!diTombol && (e.key === ' ' || e.key === 'Enter'))) { e.preventDefault(); masuk(); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); kembali(); }
      return;
    }
    // di puncak Beranda, panah atas atau Page Up membuka layar tong lagi
    const bebas = e.target === document.body || e.target === root;
    if (!gagal && bebas && window.scrollY <= 0 && (e.key === 'ArrowUp' || e.key === 'PageUp')) { e.preventDefault(); buka(true); kembali(); }
  });

  // gulir: menggerakkan layar pembuka saat tampil; di Beranda, hanya gerakan gulir ke atas yang DIMULAI
  // saat halaman sudah di paling atas yang membukanya lagi, jadi sisa gulir dari bawah tidak ikut membuka
  let rodaTerakhir = 0, aliranDiAtas = false, kumpulRoda = 0;
  window.addEventListener('wheel', (e) => {
    const sekarang = performance.now();
    if (sekarang - rodaTerakhir > 260) { aliranDiAtas = window.scrollY <= 0; kumpulRoda = 0; }
    rodaTerakhir = sekarang;
    const satuan = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const d = e.deltaY * satuan;
    if (aktif) { e.preventDefault(); geser(d / (window.innerHeight * 2.2)); return; }
    if (gagal || !aliranDiAtas || window.scrollY > 0 || d >= 0) { kumpulRoda = 0; return; }
    e.preventDefault();
    kumpulRoda -= d;
    if (kumpulRoda > 90) { buka(true); geser(-(kumpulRoda - 90) / (window.innerHeight * 2.2)); }
  }, { passive: false });

  // sentuh: sama seperti gulir; di puncak Beranda, menarik layar ke bawah membuka layar tong lagi
  let sentuhY = null, tarikDiAtas = false, kumpulTarik = 0;
  window.addEventListener('touchstart', (e) => {
    sentuhY = e.touches[0].clientY;
    tarikDiAtas = !aktif && window.scrollY <= 0;
    kumpulTarik = 0;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (sentuhY === null) return;
    const y = e.touches[0].clientY, d = sentuhY - y;      // d > 0: jari naik, artinya menggulir ke bawah
    if (aktif) { e.preventDefault(); geser(d / (window.innerHeight * 0.8)); sentuhY = y; return; }
    if (gagal || !tarikDiAtas || window.scrollY > 0) return;
    if (d > 0 && kumpulTarik === 0) { tarikDiAtas = false; return; }   // gulir biasa ke bawah
    e.preventDefault();
    kumpulTarik = Math.max(0, kumpulTarik - d);
    sentuhY = y;
    if (kumpulTarik > 36) { buka(true); geser(-(kumpulTarik - 36) / (window.innerHeight * 0.8)); }
  }, { passive: false });
  window.addEventListener('touchend', () => { sentuhY = null; }, { passive: true });

  const papanDi = (e) => (adegan && aktif && maju < 0.02
    ? adegan.sorot((e.clientX / pembuka.clientWidth) * 2 - 1, 1 - (e.clientY / pembuka.clientHeight) * 2) : null);
  pembuka.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = (e.clientX / pembuka.clientWidth) * 2 - 1;
    my = (e.clientY / pembuka.clientHeight) * 2 - 1;
    kanvas.style.cursor = papanDi(e) ? 'pointer' : '';
  });
  kanvas.addEventListener('click', (e) => {
    const href = papanDi(e);
    if (!href) return;
    try { sessionStorage.setItem('pilah-pembuka', '1'); } catch (er) { /* abaikan */ }
    window.location.href = href;
  });

  const kembaliKeRumah = () => {
    if (gagal) return;
    // sisa jarak terakhir langsung dilompati: layar rumah menutupi halaman, jadi lompatannya tidak terlihat
    const bukaLagi = () => { window.scrollTo({ top: 0, behavior: 'instant' }); buka(true); kembali(); };
    if (window.scrollY <= 0) { bukaLagi(); return; }
    gulir.ke(0);
    const mulai = performance.now();
    const tunggu = () => (window.scrollY <= 60 || performance.now() - mulai > 1800 ? bukaLagi() : requestAnimationFrame(tunggu));
    requestAnimationFrame(tunggu);
  };
  const tombolRumah = document.querySelector('[data-kembali-rumah]');
  if (tombolRumah) {
    tombolRumah.hidden = false;
    tombolRumah.closest('.hero').classList.add('ada-rumah');
    tombolRumah.addEventListener('click', kembaliKeRumah);
  }
  // logo di navigasi Beranda juga kembali ke layar rumah
  const logoNav = document.querySelector('.nav .logo');
  if (logoNav) {
    logoNav.setAttribute('aria-label', 'PilahSampah, kembali ke rumah');
    logoNav.addEventListener('click', (e) => {
      if (gagal) return;
      e.preventDefault();
      kembaliKeRumah();
    });
  }

  aturSuasana(suasanaMalam);
  tombolSuara.setAttribute('aria-pressed', String(suaraNyala));
  pembuka.classList.add('is-siap');
  if (!sudah || paksa) buka(false);
  else { pembuka.hidden = true; mulaiDemo(); }
})();
