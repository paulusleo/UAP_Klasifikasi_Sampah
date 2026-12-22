| No | Skenario | F1-macro validasi | Accuracy uji | Precision uji | Recall uji | F1-macro uji |
|---|---|---|---|---|---|---|
| 1 | CNN dari nol | 0.6044 | 0.6411 | 0.6493 | 0.6578 | 0.6380 |
| 2 | MobileNetV2 tahap 1 | 0.8952 | 0.8853 | 0.8741 | 0.8855 | 0.8775 |
| 3 | MobileNetV2 + fine-tuning | 0.9123 | 0.9157 | 0.9133 | 0.9087 | 0.9102 |
| 4 | EfficientNetB0 tahap 1 | 0.9187 | 0.9141 | 0.9025 | 0.9115 | 0.9061 |
| 5 | EfficientNetB0 + fine-tuning | 0.9331 | 0.9358 | 0.9296 | 0.9294 | 0.9293 |
| 6 | Ensemble 3 + 5 (terbaik) | 0.9396 | 0.9369 | 0.9309 | 0.9312 | 0.9310 |

| Model di website | Accuracy | Precision (macro) | Recall (macro) | F1 (macro) | Ukuran TF.js | ms/gambar (GPU) |
|---|---|---|---|---|---|---|
| MobileNetV2 | 0.9157 | 0.9133 | 0.9087 | 0.9102 | 4.62 MB | 151.03 |
| EfficientNetB0 | 0.9358 | 0.9296 | 0.9294 | 0.9293 | 8.37 MB | 326.91 |
| Ensemble (rata-rata) | 0.9369 | 0.9309 | 0.9312 | 0.9310 | - MB | 477.94 |

| Kelas | MobileNetV2 | EfficientNetB0 | Ensemble (rata-rata) |
|---|---|---|---|
| battery | 0.9444 | 0.9732 | 0.9821 |
| biological | 0.9510 | 0.9808 | 0.9761 |
| cardboard | 0.9015 | 0.9508 | 0.9333 |
| clothes | 0.9825 | 0.9808 | 0.9877 |
| glass | 0.9027 | 0.9216 | 0.9204 |
| metal | 0.8797 | 0.8982 | 0.9021 |
| paper | 0.8687 | 0.8934 | 0.8916 |
| plastic | 0.8660 | 0.9021 | 0.9019 |
| shoes | 0.9792 | 0.9748 | 0.9908 |
| trash | 0.8261 | 0.8175 | 0.8235 |