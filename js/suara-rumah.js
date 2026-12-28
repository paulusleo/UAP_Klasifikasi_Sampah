/* Suara layar rumah: gendhing pendek bernada slendro yang disintesis langsung di peramban (Web Audio), cocok dengan
   joglonya. Saron dengan ombak (dua nada yang sedikit berbeda, seperti gamelan asli), peking di sela ketukan, kempul,
   dan gong di akhir setiap gongan, ditambah desir angin sepoi dan jangkrik saat malam. Tidak ada berkas audio.
   Hanya berbunyi setelah pengguna menyalakan tombol Suara (peramban tidak mengizinkan suara sebelum ada klik). */
export function buatSuara() {
  const Konteks = window.AudioContext || window.webkitAudioContext;
  const ctx = new Konteks();
  const utama = ctx.createGain();
  utama.gain.value = 0;
  utama.connect(ctx.destination);

  // gema ruang terbuka: impuls berupa derau yang meluruh
  const gema = ctx.createConvolver();
  const panjangGema = Math.round(ctx.sampleRate * 3.2);
  const impuls = ctx.createBuffer(2, panjangGema, ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = impuls.getChannelData(k);
    for (let i = 0; i < panjangGema; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / panjangGema, 2.8);
  }
  gema.buffer = impuls;
  const basah = ctx.createGain();
  basah.gain.value = 0.3;
  gema.connect(basah).connect(utama);
  const musik = ctx.createGain();
  musik.gain.value = 0.85;
  musik.connect(utama);
  musik.connect(gema);

  // laras slendro (perkiraan): nada 1 2 3 5 6, lalu 1 tinggi
  const DASAR = 293.7;
  const SLENDRO = { 1: 1, 2: 1.143, 3: 1.315, 5: 1.512, 6: 1.736 };
  const frek = (n, oktaf = 0) => DASAR * SLENDRO[n] * Math.pow(2, oktaf);

  // bilah logam (saron, peking): dua osilator berbeda tipis (ombak) dan parsial tinggi, meluruh pelan
  const bilah = (f, w, kuat, luruh) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(kuat, w + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, w + luruh);
    g.connect(musik);
    for (const [r, a] of [[1, 1], [1.004, 0.7], [2.76, 0.16], [5.4, 0.04]]) {
      const o = ctx.createOscillator(), ga = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * r;
      ga.gain.value = a;
      o.connect(ga).connect(g);
      o.start(w);
      o.stop(w + luruh + 0.05);
    }
  };
  // gong dan kempul: nada rendah dengan ombak lambat dan dengung panjang, nadanya sedikit turun di awal
  const gong = (w, f, kuat, luruh) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(kuat, w + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, w + luruh);
    g.connect(musik);
    for (const [r, a] of [[1, 1], [1.012, 0.8], [2.01, 0.22], [2.96, 0.07]]) {
      const o = ctx.createOscillator(), ga = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * r * 1.012, w);
      o.frequency.exponentialRampToValueAtTime(f * r, w + 0.45);
      ga.gain.value = a;
      o.connect(ga).connect(g);
      o.start(w);
      o.stop(w + luruh + 0.1);
    }
  };

  // balungan 16 ketukan; kempul di tengah gongan, gong di ketukan terakhir
  const BALUNGAN = ['2', '1', '2', '6', '2', '1', '2', '6', '3', '5', '3', '2', '6', '5', '3', '2'];
  const KETUK = 0.95;
  let ketukan = 0, waktuBerikut = 0, waktuJangkrik = 0, penjadwal = 0, jalan = false, sudahMulai = false, malam = 1;

  // desir angin: derau cokelat lewat saringan, naik turun pelan seperti hembusan sepoi
  const derau = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  {
    const d = derau.getChannelData(0);
    let akhir = 0;
    for (let i = 0; i < d.length; i++) { akhir = (akhir + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = akhir * 3.2; }
  }
  const sumberAngin = ctx.createBufferSource();
  sumberAngin.buffer = derau;
  sumberAngin.loop = true;
  const saringAngin = ctx.createBiquadFilter();
  saringAngin.type = 'bandpass';
  saringAngin.frequency.value = 480;
  saringAngin.Q.value = 0.5;
  const kerasAngin = ctx.createGain();
  kerasAngin.gain.value = 0.06;
  const hembus = ctx.createOscillator();
  hembus.frequency.value = 0.08;
  const hembusKuat = ctx.createGain();
  hembusKuat.gain.value = 0.04;
  hembus.connect(hembusKuat).connect(kerasAngin.gain);
  sumberAngin.connect(saringAngin).connect(kerasAngin).connect(utama);

  // jangkrik saat malam: semburan pendek nada tinggi
  const kerasJangkrik = ctx.createGain();
  kerasJangkrik.gain.value = 1;
  kerasJangkrik.connect(utama);
  const jangkrik = (w) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 4300 + Math.random() * 600;
    g.gain.value = 0;
    for (let k = 0; k < 3; k++) {
      const a = w + k * 0.055;
      g.gain.setValueAtTime(0, a);
      g.gain.linearRampToValueAtTime(0.012, a + 0.006);
      g.gain.linearRampToValueAtTime(0, a + 0.03);
    }
    o.connect(g).connect(kerasJangkrik);
    o.start(w);
    o.stop(w + 0.2);
  };

  // penjadwal: memasang nada sedikit di depan waktu sekarang supaya ketukannya tetap rapi
  const jadwal = () => {
    while (waktuBerikut < ctx.currentTime + 0.35) {
      const i = ketukan % 16, n = BALUNGAN[i];
      bilah(frek(n), waktuBerikut, 0.15, 2.4);
      if (i % 2 === 1) bilah(frek(BALUNGAN[(i + 1) % 16], 1), waktuBerikut + KETUK / 2, 0.045, 1.2);
      if (i === 7) gong(waktuBerikut, 98, 0.2, 3.4);
      if (i === 15) gong(waktuBerikut, 69, 0.42, 7);
      ketukan++;
      waktuBerikut += KETUK;
    }
    while (malam && waktuJangkrik < ctx.currentTime + 0.35) {
      jangkrik(waktuJangkrik);
      waktuJangkrik += 0.45 + Math.random() * 0.9;
    }
  };

  return {
    mulai() {
      ctx.resume();
      if (!sudahMulai) { sudahMulai = true; sumberAngin.start(); hembus.start(); }
      if (!jalan) {
        jalan = true;
        waktuBerikut = waktuJangkrik = ctx.currentTime + 0.15;
        penjadwal = setInterval(jadwal, 100);
        jadwal();
      }
      utama.gain.cancelScheduledValues(ctx.currentTime);
      utama.gain.setTargetAtTime(0.5, ctx.currentTime, 0.7);
    },
    redam() {
      utama.gain.cancelScheduledValues(ctx.currentTime);
      utama.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
      clearInterval(penjadwal);
      jalan = false;
      setTimeout(() => { if (!jalan) ctx.suspend(); }, 1800);
    },
    aturMalam(ya) {
      malam = ya ? 1 : 0;
      kerasJangkrik.gain.setTargetAtTime(ya ? 1 : 0, ctx.currentTime, 0.5);
    },
    berbunyi: () => jalan && ctx.state === 'running',
  };
}
