"""Versi Streamlit dari PilahSampah.

Website di folder docs/ (HTML, CSS, JavaScript, model TensorFlow.js, dan aset 3D) disajikan apa adanya lewat
berkas statis Streamlit, lalu ditampilkan memenuhi layar. Klasifikasi tetap berjalan di browser pengunjung dengan
TensorFlow.js, jadi aplikasi ini tidak membutuhkan TensorFlow di server.

Jalankan dari akar repo (sama seperti di Streamlit Community Cloud):
    streamlit run streamlit_app/streamlit_app.py
"""
import shutil
from pathlib import Path

import streamlit as st

FOLDER_APP = Path(__file__).resolve().parent
FOLDER_SITUS = FOLDER_APP.parent / "docs"
# Streamlit menyajikan isi folder static/ di samping berkas ini pada alamat app/static/
# (server.enableStaticServing di .streamlit/config.toml)
FOLDER_STATIS = FOLDER_APP / "static"


@st.cache_resource
def siapkan_situs() -> int:
    """Salin docs/ ke static/ sekali tiap server dinyalakan, supaya isinya selalu sama dengan website."""
    if not (FOLDER_SITUS / "index.html").is_file():
        raise FileNotFoundError(f"Website tidak ditemukan di {FOLDER_SITUS}")
    # isi lama dibuang, tapi .gitkeep tetap ada supaya folder static/ sudah ada saat server dinyalakan
    FOLDER_STATIS.mkdir(exist_ok=True)
    for isi in FOLDER_STATIS.iterdir():
        if isi.name != ".gitkeep":
            shutil.rmtree(isi) if isi.is_dir() else isi.unlink()
    shutil.copytree(FOLDER_SITUS, FOLDER_STATIS, ignore=shutil.ignore_patterns(".*"), dirs_exist_ok=True)
    return sum(1 for berkas in FOLDER_STATIS.rglob("*") if berkas.is_file())


st.set_page_config(
    page_title="PilahSampah: tong mana untuk sampahmu?",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# Website mengisi seluruh layar: kepala, menu, dan jarak bawaan Streamlit disembunyikan.
st.html(
    """
    <style>
      header[data-testid="stHeader"], [data-testid="stToolbar"], [data-testid="stDecoration"],
      [data-testid="stStatusWidget"], #MainMenu, footer { display: none !important; }
      html, body, .stApp, [data-testid="stAppViewContainer"], [data-testid="stMain"] { overflow: hidden !important; }
      [data-testid="stMainBlockContainer"], .block-container { padding: 0 !important; max-width: none !important; }
      [data-testid="stVerticalBlock"] { gap: 0 !important; }
      iframe.situs {
        display: block; width: 100vw !important; height: 100vh !important; height: 100dvh !important; border: 0;
      }
    </style>
    """
)

try:
    siapkan_situs()
except FileNotFoundError as galat:
    st.error(f"{galat}. Pastikan folder docs/ ikut di repo.")
    st.stop()

# Alamat relatif (tanpa garis miring di depan) supaya ikut jalur aplikasi, termasuk di Streamlit Community Cloud
# yang menjalankan aplikasi di bawah jalur lain; pola ini sama dengan contoh berkas statis di dokumentasi Streamlit.
# Bingkai diberi izin kamera untuk fitur Kamera di halaman Klasifikasi.
st.markdown(
    '<iframe class="situs" src="app/static/index.html" title="PilahSampah"'
    ' allow="camera; microphone; fullscreen; autoplay; clipboard-write"></iframe>',
    unsafe_allow_html=True,
)
