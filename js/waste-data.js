/**
 * Domain metadata for all 10 waste classes in PilahSampah
 * Order matches docs/data/metrics.json -> class_names exactly.
 * Icon accents tuned for low-glare readability on matte obsidian surfaces.
 */
window.WASTE_CLASSES = [
  'battery',
  'biological',
  'cardboard',
  'clothes',
  'glass',
  'metal',
  'paper',
  'plastic',
  'shoes',
  'trash'
];

window.WASTE_INFO = {
  battery: {
    id: 'battery',
    nameId: 'Baterai Bekas',
    nameEn: 'battery',
    binGroup: 'b3',
    binLabel: 'Tong Merah — Sampah B3',
    badgeClass: 'bin-b3',
    iconBg: 'rgba(184, 92, 82, 0.16)',
    iconColor: '#d48279',
    shortDesc: 'Limbah elektronik berbahaya yang mengandung logam berat (merkuri, kadmium, litium) dan tidak boleh dibuang ke tempat sampah biasa.',
    examples: 'Baterai AA/AAA, baterai koin, baterai ponsel, aki kering kecil.',
    tips: [
      'Tutup kedua kutub baterai dengan isolasi non-konduktif untuk mencegah korsleting.',
      'Simpan di wadah kering tertutup dan jauhkan dari paparan panas langsung.',
      'Serahkan ke drop-box e-waste, bank sampah B3, atau fasilitas daur ulang resmi.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4"/><path d="M11 10l-2 2h4l-2 2"/></svg>'
  },
  biological: {
    id: 'biological',
    nameId: 'Sampah Organik',
    nameEn: 'biological',
    binGroup: 'organik',
    binLabel: 'Tong Hijau — Organik & Kompos',
    badgeClass: 'bin-organik',
    iconBg: 'rgba(95, 146, 114, 0.16)',
    iconColor: '#8fbf9f',
    shortDesc: 'Sisa bahan alami yang mudah terurai secara biologis dan sangat cocok diolah menjadi kompos, eco-enzyme, atau pakan maggot BSF.',
    examples: 'Sisa makanan, kulit buah, potongan sayur, daun kering, ampas kopi.',
    tips: [
      'Pisahkan dari kemasan plastik, karet gelang, atau tusuk gigi sebelum dikomposkan.',
      'Tiriskan cairan berlebih agar tidak menimbulkan bau menyengat di wadah.',
      'Olah melalui komposter rumah tangga, lubang biopori, atau setor ke pengolah organik.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>'
  },
  cardboard: {
    id: 'cardboard',
    nameId: 'Kardus & Karton',
    nameEn: 'cardboard',
    binGroup: 'daur-ulang',
    binLabel: 'Tong Biru — Kertas & Kardus',
    badgeClass: 'bin-daur-ulang',
    iconBg: 'rgba(104, 148, 179, 0.16)',
    iconColor: '#8ebad9',
    shortDesc: 'Kemasan berbasis serat selulosa tebal yang bernilai daur ulang tinggi selama kondisinya bersih dan tidak terkontaminasi minyak.',
    examples: 'Kotak paket belanja, kardus kemasan minuman, karton makanan kering.',
    tips: [
      'Lepaskan lakban plastik, staples logam, dan label pengiriman sebisa mungkin.',
      'Lipat hingga pipih agar hemat ruang penyimpanan dan mudah diangkut.',
      'Pastikan kering; bagian yang basah oleh minyak makanan sebaiknya masuk residu.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>'
  },
  clothes: {
    id: 'clothes',
    nameId: 'Pakaian & Tekstil',
    nameEn: 'clothes',
    binGroup: 'tekstil',
    binLabel: 'Drop-box Tekstil / Donasi',
    badgeClass: 'bin-tekstil',
    iconBg: 'rgba(181, 134, 76, 0.16)',
    iconColor: '#d1a46b',
    shortDesc: 'Limbah tekstil rumah tangga yang dapat diperpanjang masa pakainya melalui donasi, upcycling, atau daur ulang serat kain.',
    examples: 'Kaus, kemeja, celana kain, jaket, seprai, potongan kain bekas.',
    tips: [
      'Cuci dan pastikan pakaian kering sebelum dimasukkan ke kantong donasi.',
      'Pakaian layak pakai disalurkan ke lembaga sosial atau thrifting komunitas.',
      'Kain rusak dapat dijadikan lap serbaguna atau diserahkan ke pendaur ulang tekstil.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23Z"/></svg>'
  },
  glass: {
    id: 'glass',
    nameId: 'Kaca & Beling',
    nameEn: 'glass',
    binGroup: 'daur-ulang',
    binLabel: 'Tong Kuning — Kaca Daur Ulang',
    badgeClass: 'bin-daur-ulang',
    iconBg: 'rgba(197, 160, 89, 0.16)',
    iconColor: '#dfc384',
    shortDesc: 'Material kaca dapat didaur ulang berulang kali tanpa menurunkan kualitas, tetapi membutuhkan pengamanan khusus bila pecah.',
    examples: 'Botol sirup, toples selai, botol minuman kaca, gelas beling.',
    tips: [
      'Bilas sisa minuman atau makanan di dalam botol dan lepaskan tutup logam/plastiknya.',
      'Jika kaca sudah pecah, bungkus rapat dengan koran/kardus tebal dan beri label "Pecahan Kaca".',
      'Pisahkan dari kaca cermin atau lampu neon karena komposisi kimianya berbeda.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4"/><path d="M10 2v4l-3 5v9a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9l-3-5V2"/></svg>'
  },
  metal: {
    id: 'metal',
    nameId: 'Logam & Kaleng',
    nameEn: 'metal',
    binGroup: 'daur-ulang',
    binLabel: 'Tong Kuning — Logam Daur Ulang',
    badgeClass: 'bin-daur-ulang',
    iconBg: 'rgba(197, 160, 89, 0.16)',
    iconColor: '#dfc384',
    shortDesc: 'Aluminium dan baja memiliki nilai ekonomis tinggi dan menghemat hingga 95% energi saat didaur ulang dibanding produksi bahan baru.',
    examples: 'Kaleng minuman aluminium, kaleng sarden, tutup botol logam, peralatan besi kecil.',
    tips: [
      'Kosongkan dan bilas kaleng dari sisa makanan/minuman agar tidak menarik hama.',
      'Pipihkan kaleng aluminium bila aman dilakukan untuk mengurangi volume sampah.',
      'Hati-hati dengan tepi tutup kaleng yang tajam; lipat ke dalam sebelum dibuang.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="7" ry="2.5"/><path d="M5 5v14c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5V5"/><path d="M5 12c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5"/></svg>'
  },
  paper: {
    id: 'paper',
    nameId: 'Kertas',
    nameEn: 'paper',
    binGroup: 'daur-ulang',
    binLabel: 'Tong Biru — Kertas Daur Ulang',
    badgeClass: 'bin-daur-ulang',
    iconBg: 'rgba(104, 148, 179, 0.16)',
    iconColor: '#8ebad9',
    shortDesc: 'Kertas bersih sangat mudah diolah kembali menjadi pulp kertas baru selama tidak berlapis plastik tebal atau berminyak.',
    examples: 'Kertas HVS, koran, majalah, buku catatan bekas, amplop kertas.',
    tips: [
      'Kumpulkan dalam keadaan rata dan kering, jauhkan dari sampah basah.',
      'Lepaskan klip kertas, spiral kawat, atau sampul plastik mika terlebih dahulu.',
      'Tisu bekas dan kertas struk termal tidak cocok didaur ulang, pisahkan ke residu.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>'
  },
  plastic: {
    id: 'plastic',
    nameId: 'Plastik',
    nameEn: 'plastic',
    binGroup: 'daur-ulang',
    binLabel: 'Tong Kuning — Plastik Daur Ulang',
    badgeClass: 'bin-daur-ulang',
    iconBg: 'rgba(197, 160, 89, 0.16)',
    iconColor: '#dfc384',
    shortDesc: 'Material polimer sintetis yang sangat lama terurai di alam (ratusan tahun), sehingga pemilahan sejak sumber sangat krusial.',
    examples: 'Botol air mineral (PET), gelas plastik, botol sampo (HDPE), wadah makanan plastik.',
    tips: [
      'Kosongkan isi botol, bilas singkat, lalu keringkan agar tidak berjamur.',
      'Remukkan botol dan pisahkan label/tutup plastik bila bank sampah mensyaratkannya.',
      'Cek kode resin (1 PET, 2 HDPE, 5 PP) yang paling luas diterima fasilitas daur ulang.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v3l-2.5 3.5A2 2 0 0 0 7 10.65V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-8.35a2 2 0 0 0-.5-1.15L14 6V3"/><path d="M7 14h10"/></svg>'
  },
  shoes: {
    id: 'shoes',
    nameId: 'Sepatu & Alas Kaki',
    nameEn: 'shoes',
    binGroup: 'tekstil',
    binLabel: 'Drop-box Alas Kaki / Donasi',
    badgeClass: 'bin-tekstil',
    iconBg: 'rgba(181, 134, 76, 0.16)',
    iconColor: '#d1a46b',
    shortDesc: 'Alas kaki tersusun dari gabungan karet, busa, kulit sintetis, dan tekstil yang sulit dipisahkan bila dibuang ke TPA.',
    examples: 'Sepatu olahraga, sepatu sekolah, sandal karet, sepatu kulit bekas.',
    tips: [
      'Ikat sepasang sepatu bersama-sama agar tidak terpisah saat disortir.',
      'Jika masih layak pakai, bersihkan dan sumbangkan ke komunitas atau panti sosial.',
      'Untuk sepatu rusak berat, manfaatkan program daur ulang sol karet dari merek/komunitas.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16v-5a2 2 0 0 1 2-2h3l2 3h5a4 4 0 0 1 4 4v2H4v-2Z"/><path d="M4 18h16"/></svg>'
  },
  trash: {
    id: 'trash',
    nameId: 'Sampah Residu',
    nameEn: 'trash',
    binGroup: 'residu',
    binLabel: 'Tong Abu-abu — Residu',
    badgeClass: 'bin-residu',
    iconBg: 'rgba(130, 123, 112, 0.18)',
    iconColor: '#b5ada0',
    shortDesc: 'Sampah campuran atau material multi-lapis yang sulit atau tidak ekonomis untuk didaur ulang maupun dikomposkan saat ini.',
    examples: 'Kemasan sachet multi-lapis, puntung rokok, popok, tisu kotor, styrofoam kotor.',
    tips: [
      'Pastikan tidak ada sampah daur ulang atau B3 yang masih tercampur di dalamnya.',
      'Kemas rapat agar tidak tercecer saat diangkut petugas kebersihan ke TPA.',
      'Kurangi timbulan residu dengan beralih ke produk isi ulang dan wadah guna ulang.'
    ],
    svg: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
  }
};
