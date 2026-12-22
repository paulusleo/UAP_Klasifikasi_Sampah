/* Tampilan dan gerak halaman (tanpa logika klasifikasi).
   - layar pembuka sekali per sesi (Beranda)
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
      let jadwal = 0;
      const perbarui = () => {
        jadwal = 0;
        const r = kalimat.getBoundingClientRect();
        const vh = window.innerHeight;
        const p = Math.max(0, Math.min(1, (vh * 0.82 - r.top) / (r.height + vh * 0.35)));
        const n = Math.round(p * kata.length);
        kata.forEach((k, i) => k.classList.toggle('nyala', i < n));
      };
      window.addEventListener('scroll', () => { if (!jadwal) jadwal = requestAnimationFrame(perbarui); }, { passive: true });
      perbarui();
    });
  }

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
      if (document.hidden) return;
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

  /* ---------- layar pembuka + demo singkat di jendela hero ---------- */
  const jendelaHero = document.querySelector('.jendela[data-demo]');
  const mulaiDemo = () => { if (jendelaHero) jendelaHero.classList.add('is-demo'); };
  const pembuka = document.getElementById('pembuka');
  if (!pembuka) { mulaiDemo(); return; }
  let sudah = false;
  try { sudah = sessionStorage.getItem('pilah-pembuka') === '1'; } catch (e) { /* mode privat */ }
  if (sudah || kurangiGerak) { pembuka.remove(); mulaiDemo(); return; }
  root.style.overflow = 'hidden';
  const angka = pembuka.querySelector('.pembuka__angka');
  const mulai = performance.now();
  const MIN = 1500;
  let selesaiMuat = document.readyState === 'complete';
  window.addEventListener('load', () => { selesaiMuat = true; });
  const tutup = () => {
    if (pembuka.classList.contains('is-selesai')) return;
    pembuka.classList.add('is-selesai');
    root.style.overflow = '';
    try { sessionStorage.setItem('pilah-pembuka', '1'); } catch (e) { /* abaikan */ }
    setTimeout(mulaiDemo, 350);
    setTimeout(() => pembuka.remove(), 1000);
  };
  const detak = (t) => {
    const jalanMs = t - mulai;
    // angka naik sesuai waktu, berhenti di 90% sampai halaman benar-benar selesai dimuat
    let p = Math.min(1, jalanMs / MIN);
    p = 1 - Math.pow(1 - p, 3);
    let n = Math.round(p * (selesaiMuat ? 100 : 90));
    if (angka) angka.textContent = String(n).padStart(3, '0') + ' %';
    if (n >= 100 || jalanMs > 6000) { if (angka) angka.textContent = '100 %'; setTimeout(tutup, 220); return; }
    requestAnimationFrame(detak);
  };
  requestAnimationFrame(detak);
  pembuka.addEventListener('click', tutup);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); }, { once: true });
})();
