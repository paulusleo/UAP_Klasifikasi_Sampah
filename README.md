# PilahSampah: Klasifikasi Sampah dari Foto

PilahSampah adalah website untuk menebak jenis sampah rumah tangga dari sebuah foto, lalu memberi tahu **tong mana yang tepat** dan **cara membuangnya**. Model CNN (transfer learning MobileNetV2 dan EfficientNetB0) dijalankan langsung di browser dengan **TensorFlow.js**, jadi foto tidak dikirim ke server mana pun.

Model gabungan (ensemble) mencapai **akurasi 93.69%** dan **F1-macro 93.10%** pada 1.839 foto uji yang tidak pernah dipakai saat pelatihan.

**Coba langsung:** https://paulusleo.github.io/UAP_Klasifikasi_Sampah/

| Beranda | Halaman Klasifikasi |
|---|---|
| ![Beranda PilahSampah](screenshots/beranda.jpg) | ![Halaman Klasifikasi dengan hasil dan peta fokus](screenshots/klasifikasi.jpg) |

## Daftar isi

1. [Tentang proyek](#tentang-proyek)
2. [Dataset](#dataset)
3. [Metode](#metode)
4. [Hasil](#hasil)
5. [Cara menjalankan](#cara-menjalankan)
6. [Struktur folder](#struktur-folder)
7. [Teknologi](#teknologi)

## Tentang proyek

Memilah sampah sering membingungkan: kardus basah masuk mana, baterai boleh dicampur atau tidak, botol kaca dan plastik dipisah atau tidak. PilahSampah membantu dengan cara sederhana: **ambil foto, lalu lihat hasilnya.**

Yang bisa dilakukan di website:

- **Klasifikasi foto** dari unggahan, kamera, atau 20 foto contoh (2 per kelas).
- **10 jenis sampah**: baterai, organik, kardus, pakaian, kaca, logam, kertas, plastik, sepatu, dan residu.
- **Tong tujuan dan cara membuang** untuk setiap jenis, misalnya plastik masuk tong kuning dan baterai masuk tong merah (B3).
- **Peta fokus (CAM)** yang menunjukkan bagian foto yang paling diperhatikan model saat menebak.
- **Pilihan model**: gabungan (dipakai sebagai default), EfficientNetB0, atau MobileNetV2, lengkap dengan lima tebakan teratas.
- **Halaman Dataset, Evaluasi, dan Panduan** berisi grafik dan tabel dari hasil pelatihan.

## Dataset

| Keterangan | Nilai |
|---|---|
| Nama | Garbage Classification V2 |
| Sumber | [Kaggle (sumn2u)](https://www.kaggle.com/datasets/sumn2u/garbage-classification-v2) |
| Jumlah gambar | 12.259 gambar, 10 kelas |
| Pembersihan | 12.259 file dicek: 0 file rusak, 0 duplikat (MD5), 0 label bentrok |
| Pembagian (stratified) | latih 8.581 (70%), validasi 1.839 (15%), uji 1.839 (15%) |
| Ukuran input model | 224 × 224 piksel, RGB |

Pembagian lengkap setiap file ada di [`data_split/split.csv`](data_split/split.csv) (kolom `file,label,split,md5`).

### Jumlah gambar per kelas

| Kelas | Arti | Tong tujuan | Latih | Validasi | Uji | Total |
|---|---|---|---:|---:|---:|---:|
| battery | Baterai | Tong merah (B3) | 529 | 114 | 113 | 756 |
| biological | Organik / sisa makanan | Tong hijau | 489 | 105 | 105 | 699 |
| cardboard | Kardus | Tong biru | 988 | 212 | 211 | 1.411 |
| clothes | Pakaian | Kotak donasi tekstil | 1.325 | 283 | 284 | 1.892 |
| glass | Kaca | Tong kuning | 1.215 | 260 | 261 | 1.736 |
| metal | Logam dan kaleng | Tong kuning | 651 | 139 | 140 | 930 |
| paper | Kertas | Tong biru | 935 | 201 | 200 | 1.336 |
| plastic | Plastik | Tong kuning | 1.118 | 239 | 240 | 1.597 |
| shoes | Sepatu | Kotak donasi alas kaki | 1.014 | 218 | 217 | 1.449 |
| trash | Residu | Tong abu-abu | 317 | 68 | 68 | 453 |
| **Total** | | | **8.581** | **1.839** | **1.839** | **12.259** |

![Distribusi jumlah gambar per kelas](reports/figures/distribusi_kelas.png)

Contoh gambar dari setiap kelas:

![Contoh gambar dataset](reports/figures/contoh_gambar.png)

Jumlah gambar tidak seimbang (pakaian 1.892, residu hanya 453), jadi pelatihan memakai **class weight**: kelas yang sedikit diberi bobot lebih besar, misalnya residu 2.71 dan organik 1.75, sedangkan pakaian 0.65.

## Metode

Enam skenario dilatih dan dibandingkan. Model terbaik dipilih berdasarkan **F1-macro pada data validasi**.

| No | Skenario | Cara pelatihan |
|---|---|---|
| 1 | CNN dari nol | 4 blok konvolusi tanpa bobot ImageNet, 25 epoch, learning rate 0.001 |
| 2 | MobileNetV2 tahap 1 | base dibekukan, hanya kepala klasifikasi yang dilatih, 10 epoch, learning rate 0.001 |
| 3 | MobileNetV2 + fine-tuning | lanjutan skenario 2, blok 13 ke atas ikut dilatih, 15 epoch, learning rate 0.00001 |
| 4 | EfficientNetB0 tahap 1 | base dibekukan, hanya kepala klasifikasi yang dilatih, 10 epoch, learning rate 0.001 |
| 5 | EfficientNetB0 + fine-tuning | lanjutan skenario 4, blok 6 ke atas ikut dilatih, 15 epoch, learning rate 0.00001 |
| 6 | Ensemble 3 + 5 | rata-rata probabilitas skenario 3 dan 5 |

Pengaturan lain: batch size 32, augmentasi gambar saat latihan, dan class weight seperti di atas. Contoh hasil augmentasi:

![Contoh augmentasi](reports/figures/contoh_augmentasi.png)

Model akhir diekspor ke **TensorFlow.js GraphModel (float16)**. Masukannya gambar RGB 224 × 224 dengan nilai 0–255, dan keluarannya ada dua: probabilitas 10 kelas (softmax) serta peta CAM 7 × 7 untuk setiap kelas. Peta CAM inilah yang digambar di atas foto sebagai peta fokus.

## Hasil

Semua angka di bawah diukur pada **data uji (1.839 foto)** yang tidak dipakai saat pelatihan.

### Perbandingan enam skenario

| No | Skenario | F1-macro validasi | Akurasi uji | Presisi uji | Recall uji | F1-macro uji |
|---|---|---:|---:|---:|---:|---:|
| 1 | CNN dari nol | 60.44% | 64.11% | 64.93% | 65.78% | 63.80% |
| 2 | MobileNetV2 tahap 1 | 89.52% | 88.53% | 87.41% | 88.55% | 87.75% |
| 3 | MobileNetV2 + fine-tuning | 91.23% | 91.57% | 91.33% | 90.87% | 91.02% |
| 4 | EfficientNetB0 tahap 1 | 91.87% | 91.41% | 90.25% | 91.15% | 90.61% |
| 5 | EfficientNetB0 + fine-tuning | 93.31% | 93.58% | 92.96% | 92.94% | 92.93% |
| 6 | **Ensemble 3 + 5 (terbaik)** | **93.96%** | **93.69%** | **93.09%** | **93.12%** | **93.10%** |

Transfer learning menaikkan akurasi dari 64.11% (CNN dari nol) menjadi 93.69% (ensemble).

![Perbandingan skenario](reports/figures/perbandingan_skenario.png)

### Model yang dipakai di website

| Model | Akurasi | Presisi (macro) | Recall (macro) | F1 (macro) | Ukuran TF.js | Waktu per gambar (GPU) |
|---|---:|---:|---:|---:|---:|---:|
| MobileNetV2 | 91.57% | 91.33% | 90.87% | 91.02% | 4.62 MB | 151 ms |
| EfficientNetB0 | 93.58% | 92.96% | 92.94% | 92.93% | 8.37 MB | 327 ms |
| Ensemble (rata-rata keduanya) | 93.69% | 93.09% | 93.12% | 93.10% | 4.62 + 8.37 MB | 478 ms |

### Kurva pelatihan

Garis putus-putus menandai awal fine-tuning (setelah epoch ke-10).

![Kurva akurasi dan loss](reports/figures/kurva_training.png)

### Confusion matrix

![Confusion matrix MobileNetV2 dan EfficientNetB0](reports/figures/confusion_matrix.png)

Pasangan kelas yang paling sering tertukar oleh model ensemble:

| Label asli | Ditebak sebagai | Jumlah foto |
|---|---|---:|
| cardboard (kardus) | paper (kertas) | 14 |
| glass (kaca) | plastic (plastik) | 14 |
| plastic (plastik) | glass (kaca) | 11 |
| paper (kertas) | cardboard (kardus) | 10 |
| glass (kaca) | metal (logam) | 8 |

### F1-score per kelas

| Kelas | MobileNetV2 | EfficientNetB0 | Ensemble |
|---|---:|---:|---:|
| battery | 94.44% | 97.32% | 98.21% |
| biological | 95.10% | 98.08% | 97.61% |
| cardboard | 90.15% | 95.08% | 93.33% |
| clothes | 98.25% | 98.08% | 98.77% |
| glass | 90.27% | 92.16% | 92.04% |
| metal | 87.97% | 89.82% | 90.21% |
| paper | 86.87% | 89.34% | 89.16% |
| plastic | 86.60% | 90.21% | 90.19% |
| shoes | 97.92% | 97.48% | 99.08% |
| trash | 82.61% | 81.75% | 82.35% |

![F1 per kelas](reports/figures/f1_per_kelas.png)

Laporan klasifikasi lengkap (presisi, recall, F1, dan support per kelas) ada di [`reports/classification_report_mobilenetv2.txt`](reports/classification_report_mobilenetv2.txt) dan [`reports/classification_report_efficientnetb0.txt`](reports/classification_report_efficientnetb0.txt).

### Kesepakatan kedua model

| Kondisi pada 1.839 foto uji | Jumlah | Persentase |
|---|---:|---:|
| Keduanya benar | 1.650 | 89.72% |
| Hanya EfficientNetB0 benar | 71 | 3.86% |
| Hanya MobileNetV2 benar | 34 | 1.85% |
| Keduanya salah | 84 | 4.57% |

### Peta fokus (CAM) dan contoh tebakan salah

![Contoh peta fokus Grad-CAM](reports/figures/gradcam.png)

![Contoh tebakan yang salah](reports/figures/contoh_salah.png)

## Cara menjalankan

### Lewat browser (online)

Buka **https://paulusleo.github.io/UAP_Klasifikasi_Sampah/**, pilih **Coba dengan fotomu**, lalu unggah foto, nyalakan kamera, atau klik salah satu foto contoh.

### Di komputer sendiri

Model TensorFlow.js tidak bisa dimuat dari file yang dibuka langsung (`file://`), jadi website perlu dijalankan lewat server lokal. Cukup Python 3, tanpa instalasi paket tambahan.

```bash
git clone https://github.com/paulusleo/UAP_Klasifikasi_Sampah.git
cd UAP_Klasifikasi_Sampah
python -m http.server 8000 --directory docs
```

Lalu buka **http://localhost:8000** di browser (Chrome, Edge, atau Firefox versi terbaru). Koneksi internet tetap dibutuhkan untuk memuat TensorFlow.js, Chart.js, dan font dari CDN.

### Cara memakai halaman Klasifikasi

1. Pilih sumber foto: **Unggah**, **Kamera**, atau klik salah satu **foto contoh** di bagian bawah.
2. Tunggu sebentar. Saat pertama kali dibuka, model perlu diunduh dulu (sekitar 13 MB).
3. Lihat hasilnya: jenis sampah, tingkat keyakinan, tong tujuan, lima tebakan teratas, dan cara membuangnya.
4. Nyalakan **Peta fokus (CAM)** untuk melihat bagian foto yang diperhatikan model, dan geser opasitasnya bila perlu.
5. Ganti model lewat tombol **Gabungan / EfficientNetB0 / MobileNetV2** di bagian atas.

## Struktur folder

```
UAP_Klasifikasi_Sampah/
├── docs/                      # website (siap di-host statis, mis. GitHub Pages)
│   ├── index.html             # Beranda
│   ├── klasifikasi.html       # klasifikasi foto + peta fokus
│   ├── dataset.html           # grafik dan tabel dataset
│   ├── evaluasi.html          # hasil evaluasi model
│   ├── panduan.html           # panduan membuang 10 jenis sampah
│   ├── css/styles.css
│   ├── js/
│   │   ├── classifier.js      # inferensi TensorFlow.js + peta CAM
│   │   ├── main.js            # logika halaman
│   │   ├── evaluation.js      # grafik evaluasi (Chart.js)
│   │   ├── waste-data.js      # daftar kelas dan informasi tiap jenis sampah
│   │   └── tampilan.js        # animasi dan angka dari metrics.json
│   ├── data/
│   │   ├── metrics.json       # sumber semua angka di website
│   │   └── samples.json       # daftar 20 foto contoh
│   ├── models/                # model TF.js (MobileNetV2 dan EfficientNetB0)
│   ├── samples/               # 20 foto contoh
│   └── img/                   # gambar pendukung tampilan
├── reports/
│   ├── results.md             # tabel hasil pelatihan
│   ├── classification_report_*.txt
│   └── figures/               # grafik hasil pelatihan dan evaluasi
├── data_split/split.csv       # pembagian latih/validasi/uji per file
└── screenshots/               # tangkapan layar untuk README ini
```

Model Keras asli (`.keras`) tidak diunggah karena ukurannya besar. Yang disertakan adalah versi TensorFlow.js di `docs/models/`, yang dipakai langsung oleh website.

## Teknologi

- **Pelatihan:** Python, TensorFlow/Keras (MobileNetV2 dan EfficientNetB0 dengan bobot ImageNet), GPU
- **Website:** HTML, CSS, dan JavaScript tanpa build step
- **Inferensi di browser:** TensorFlow.js 4.22.0
- **Grafik:** Chart.js 4.4.7
- **Huruf:** Plus Jakarta Sans dan Caveat (Google Fonts)

---

Dibuat oleh [paulusleo](https://github.com/paulusleo) untuk UAP Praktikum Machine Learning.
