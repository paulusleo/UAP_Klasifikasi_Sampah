/**
* Unified Dark Dashboard Controller for PilahSampah
* 5 Clean Separate Pages:
* - dashboard (index.html)       : 4 KPIs, Ensemble Pipeline, 3-Model Summary, 10-Class Chart, Scan Logs
* - dataset   (dataset.html)     : Total/Train/Val/Test/Stacked Bar Chart, Class Weight Chart, 10-Class Table
* - classify  (klasifikasi.html) : Unified Camera + Upload + 20 Samples + TF.js + XAI CAM
* - guide     (panduan.html)     : Filterable 10 Waste Categories Guide
* - evaluate  (evaluasi.html)    : 6 Scenarios, Training Curves, Per-Class F1, Confusion Matrix
*/
(function () {
  'use strict';

  const LOG_STORAGE_KEY = 'pilahsampah_scan_logs_v1';
  const RESULT_CACHE_KEY = 'pilahsampah_classify_cache_v1';
  const MODEL_CACHE_NAME = 'pilahsampah-models-v1';

  const MODEL_PREFETCH_URLS = [
    'data/samples.json',
    'models/mobilenetv2/model.json',
    'models/mobilenetv2/group1-shard1of2.bin',
    'models/mobilenetv2/group1-shard2of2.bin',
    'models/efficientnetb0/model.json',
    'models/efficientnetb0/group1-shard1of2.bin',
    'models/efficientnetb0/group1-shard2of2.bin'
  ];

  const MODEL_META = {
    ensemble: { label: 'Gabungan', acc: '93.69%' },
    efficientnetb0: { label: 'EfficientNetB0', acc: '93.58%' },
    mobilenetv2: { label: 'MobileNetV2', acc: '91.57%' }
  };

  const state = {
    engine: null,
    selectedModel: 'ensemble',
    metrics: null,
    samples: [],
    currentSourceImage: null,
    currentSourceLabel: 'Sampel Uji',
    currentGroundTruth: null,
    lastResult: null,
    inspectedClassIdx: null,
    lastDrawRect: null,
    xaiEnabled: true,
    xaiOpacity: 0.6,
    cameraStream: null,
    isPredicting: false,
    pendingInference: null,
    currentSourceKey: null
  };

  function readCachedPrediction(cacheKey) {
    if (!cacheKey) return null;
    try {
      const raw = sessionStorage.getItem(RESULT_CACHE_KEY);
      if (!raw) return null;
      const map = JSON.parse(raw);
      const entry = map[cacheKey];
      if (!entry || !Array.isArray(entry.camsByClass)) return null;
      return {
        ...entry,
        camsByClass: entry.camsByClass.map((arr) => Float32Array.from(arr))
      };
    } catch {
      return null;
    }
  }

  function writeCachedPrediction(cacheKey, result) {
    if (!cacheKey || !result) return;
    try {
      const raw = sessionStorage.getItem(RESULT_CACHE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      const keys = Object.keys(map);
      if (keys.length >= 24) {
        delete map[keys[0]];
      }
      map[cacheKey] = {
        mode: result.mode,
        latencyMs: result.latencyMs,
        ranked: result.ranked,
        top: result.top,
        details: result.details,
        camsByClass: result.camsByClass.map((grid) => Array.from(grid, (v) => +v.toFixed(3)))
      };
      sessionStorage.setItem(RESULT_CACHE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }

  function scheduleIdleModelPrefetch() {
    if (typeof window.caches === 'undefined') return;
    const run = async () => {
      try {
        if (typeof window.prefetchClassifierAssets === 'function') {
          await window.prefetchClassifierAssets();
          return;
        }
        const cache = await window.caches.open(MODEL_CACHE_NAME);
        for (const url of MODEL_PREFETCH_URLS) {
          const hit = await cache.match(url);
          if (!hit) {
            const res = await fetch(url).catch(() => null);
            if (res && res.ok) {
              await cache.put(url, res);
            }
          }
        }
      } catch {
        // Ignore idle prefetch errors
      }
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => run(), { timeout: 2000 });
    } else {
      window.setTimeout(run, 900);
    }
  }

  /* ------------------------------------------------------------------
     Shared Shell Controls: Sidebar Drawer, 3D Toggle, Quick Search
     ------------------------------------------------------------------ */

  function setupSharedShell(bgController) {
    const motionBtn = document.getElementById('btn-motion-toggle');
    const motionLabel = document.getElementById('motion-state-label');
    if (motionBtn && bgController) {
      const syncMotion = (running) => {
        motionBtn.setAttribute('aria-pressed', running ? 'true' : 'false');
        if (motionLabel) {
          motionLabel.textContent = running ? 'Aktif' : 'Jeda';
          motionLabel.style.color = running ? 'var(--accent-emerald)' : 'var(--ink-muted)';
        }
      };
      syncMotion(bgController.isRunning());
      motionBtn.addEventListener('click', () => syncMotion(bgController.toggle()));
    }

    const navToggleBtn = document.getElementById('btn-nav-toggle');
    const mobileMenu = document.getElementById('navbar-mobile-menu');
    const desktopMQ = window.matchMedia('(min-width: 1025px)');

    const setMobileNavOpen = (open) => {
      if (!mobileMenu || !navToggleBtn) return;
      mobileMenu.classList.toggle('is-open', open);
      navToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggleBtn.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
    };

    navToggleBtn?.addEventListener('click', () => {
      setMobileNavOpen(!mobileMenu?.classList.contains('is-open'));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileMenu?.classList.contains('is-open')) {
        setMobileNavOpen(false);
      }
    });

    document.addEventListener('click', (e) => {
      if (
        mobileMenu?.classList.contains('is-open') &&
        !mobileMenu.contains(e.target) &&
        !navToggleBtn?.contains(e.target)
      ) {
        setMobileNavOpen(false);
      }
    });

    desktopMQ.addEventListener?.('change', () => {
      if (desktopMQ.matches) {
        setMobileNavOpen(false);
      }
    });

    const searchBoxes = Array.from(document.querySelectorAll('.search-box'));
    if (searchBoxes.length) {
      const navItems = [
        { title: 'Halaman Pembuka (Landing)', meta: 'Halaman', href: 'index.html' },
        { title: 'Dashboard Utama', meta: 'Halaman', href: 'dashboard.html' },
        { title: 'Dataset & Grafik 10 Kelas', meta: 'Halaman', href: 'dataset.html' },
        { title: 'Klasifikasi & XAI (Kamera, Unggah, Sampel)', meta: 'Halaman', href: 'klasifikasi.html' },
        { title: 'Panduan 10 Kategori', meta: 'Halaman', href: 'panduan.html' },
        { title: 'Performa & Evaluasi Model', meta: 'Halaman', href: 'evaluasi.html' }
      ];

      const wasteItems = (window.WASTE_CLASSES || []).map((id) => {
        const info = window.WASTE_INFO[id];
        return {
          title: `${info.nameId} (${info.nameEn})`,
          meta: info.binLabel,
          href: `panduan.html?filter=${info.binGroup}`
        };
      });

      const allItems = [...wasteItems, ...navItems];

      searchBoxes.forEach((box) => {
        const searchInput = box.querySelector('.search-input');
        const dropdown = box.querySelector('.search-dropdown');
        if (!searchInput || !dropdown) return;

        const renderResults = (query) => {
          const q = query.trim().toLowerCase();
          if (!q) {
            dropdown.classList.add('is-hidden');
            return;
          }
          const matches = allItems
            .filter((item) => item.title.toLowerCase().includes(q) || item.meta.toLowerCase().includes(q))
            .slice(0, 7);

          if (!matches.length) {
            dropdown.innerHTML = '<div class="search-item" style="color:var(--ink-muted);cursor:default;">Tidak ditemukan hasil yang cocok.</div>';
          } else {
            dropdown.innerHTML = matches.map((m, idx) => `
              <button type="button" class="search-item" data-search-idx="${idx}">
                <span>${m.title}</span>
                <span class="search-item-meta">${m.meta}</span>
              </button>
            `).join('');

            dropdown.querySelectorAll('.search-item[data-search-idx]').forEach((btn) => {
              btn.addEventListener('click', () => {
                const target = matches[Number(btn.dataset.searchIdx)];
                dropdown.classList.add('is-hidden');
                searchInput.value = '';
                if (typeof window.navigateWithCurtain === 'function') {
                  window.navigateWithCurtain(target.href);
                } else {
                  window.location.href = target.href;
                }
              });
            });
          }
          dropdown.classList.remove('is-hidden');
        };

        searchInput.addEventListener('input', () => renderResults(searchInput.value));
        document.addEventListener('click', (e) => {
          if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {
            dropdown.classList.add('is-hidden');
          }
        });
      });
    }
  }

  /* ------------------------------------------------------------------
     Session Scan Logs (100% Real TF.js Inference History)
     ------------------------------------------------------------------ */

  function readScanLogs() {
    try {
      const raw = sessionStorage.getItem(LOG_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function appendScanLog(entry) {
    const logs = readScanLogs();
    logs.unshift(entry);
    const trimmed = logs.slice(0, 8);
    try {
      sessionStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
    renderScanLogs(trimmed);
  }

  function renderScanLogs(logs = readScanLogs()) {
    const tbody = document.getElementById('scan-logs-tbody');
    const countLabel = document.getElementById('log-count-label');
    if (!tbody) return;

    if (countLabel) countLabel.textContent = `${logs.length} foto`;
    if (!logs.length) return;

    tbody.innerHTML = logs.map((row) => `
      <tr>
        <td class="mono" style="color:var(--ink-muted);">${row.time}</td>
        <td>${row.source}</td>
        <td><strong>${row.className}</strong></td>
        <td class="num">${row.confidence}</td>
        <td style="color:var(--ink-secondary);">${row.binShort}</td>
        <td><span class="log-status-pill ${row.statusDiff ? 'is-diff' : ''}">${row.statusLabel}</span></td>
      </tr>
    `).join('');
  }

  /* ------------------------------------------------------------------
     Dashboard Page (index.html)
     ------------------------------------------------------------------ */

  function renderDashboardModelsSummary(metrics) {
    const container = document.getElementById('dash-models-list');
    if (!container) return;

    const items = [
      {
        name: 'Ensemble',
        meta: 'Terbaik · 12.99 MB',
        acc: metrics.models.ensemble.accuracy,
        f1: metrics.models.ensemble.f1_macro,
        fill: 'linear-gradient(90deg, #b89242 0%, #dfc484 100%)',
        top: true
      },
      {
        name: 'EfficientNetB0',
        meta: 'Fine-Tune · 8.37 MB',
        acc: metrics.models.efficientnetb0.accuracy,
        f1: metrics.models.efficientnetb0.f1_macro,
        fill: '#b89242',
        top: false
      },
      {
        name: 'MobileNetV2',
        meta: 'Fine-Tune · 4.62 MB',
        acc: metrics.models.mobilenetv2.accuracy,
        f1: metrics.models.mobilenetv2.f1_macro,
        fill: '#6e5525',
        top: false
      }
    ];

    container.innerHTML = items.map((m) => `
      <div class="conf-row ${m.top ? 'is-top' : ''}" style="cursor:default;">
        <span class="conf-row-top">
          <span class="conf-row-label">${m.name} <span style="color:var(--ink-muted);font-weight:500;font-size:0.76rem;">· ${m.meta}</span></span>
          <span class="conf-row-pct">${(m.acc * 100).toFixed(2)}% <span style="color:var(--ink-muted);">· F1 ${(m.f1 * 100).toFixed(2)}%</span></span>
        </span>
        <span class="conf-track">
          <span class="conf-fill" data-target-width="${(m.acc * 100).toFixed(1)}%" style="width:0%;background:${m.fill};transition:width 0.85s cubic-bezier(0.22, 1, 0.36, 1);"></span>
        </span>
      </div>
    `).join('');

    requestAnimationFrame(() => {
      container.querySelectorAll('.conf-fill[data-target-width]').forEach((bar, i) => {
        window.setTimeout(() => {
          bar.style.width = bar.dataset.targetWidth;
        }, i * 110);
      });
    });
  }

  async function initDashboardPage() {
    renderScanLogs();

    try {
      const res = await fetch('data/metrics.json');
      if (res.ok) {
        state.metrics = await res.json();
        const best = state.metrics.models.ensemble;
        const fmtPct = (v) => `${(v * 100).toFixed(2)}%`;
        const fmtNum = (n) => new Intl.NumberFormat('id-ID').format(n);

        const elDs = document.getElementById('kpi-dataset');
        const elAcc = document.getElementById('kpi-acc');
        const elF1 = document.getElementById('kpi-f1');
        const elCls = document.getElementById('kpi-classes');

        if (elDs) elDs.textContent = fmtNum(state.metrics.dataset.cleaning.final_images);
        if (elAcc) elAcc.textContent = fmtPct(best.accuracy);
        if (elF1) elF1.textContent = fmtPct(best.f1_macro);
        if (elCls) elCls.textContent = `${state.metrics.class_names.length} Kelas`;

        renderDashboardModelsSummary(state.metrics);

        if (typeof window.renderDatasetDistributionOnReveal === 'function') {
          window.renderDatasetDistributionOnReveal(state.metrics, 'total');
        } else if (typeof window.renderDatasetDistributionChart === 'function') {
          window.renderDatasetDistributionChart(state.metrics, 'total');
        }
        if (typeof window.renderModelAgreement === 'function') {
          window.renderModelAgreement(state.metrics);
        }
      }
    } catch (err) {
      console.error('Gagal memuat metrics.json:', err);
    }
  }

  /* ------------------------------------------------------------------
     Dataset & 10 Kelas Page (dataset.html)
     ------------------------------------------------------------------ */

  async function initDatasetPage() {
    try {
      const res = await fetch('data/metrics.json');
      if (res.ok) {
        state.metrics = await res.json();
        if (typeof window.initDatasetExplorer === 'function') {
          window.initDatasetExplorer(state.metrics);
        }
      }
    } catch (err) {
      console.error('Gagal memuat metrics.json:', err);
    }
  }

  /* ------------------------------------------------------------------
     Unified Classification & XAI Page (klasifikasi.html)
     ------------------------------------------------------------------ */

  function setModelStatus(text, mode = 'loading') {
    const pill = document.getElementById('model-status-pill');
    const label = document.getElementById('model-status-text');
    if (!pill || !label) return;

    pill.classList.remove('is-loading', 'is-error');
    if (mode === 'loading') pill.classList.add('is-loading');
    if (mode === 'error') pill.classList.add('is-error');
    label.textContent = text;
  }

  function syncTopTelemetryModel() {
    const meta = MODEL_META[state.selectedModel] || MODEL_META.ensemble;
    const nameEl = document.getElementById('top-model-name');
    const accEl = document.getElementById('top-model-acc');
    if (nameEl) nameEl.textContent = meta.label;
    if (accEl) accEl.textContent = meta.acc;
  }

  function drawSourceToPreview(source) {
    const canvas = document.getElementById('preview-canvas');
    const camCanvas = document.getElementById('cam-canvas');
    const emptyState = document.getElementById('preview-empty');
    if (!canvas || !camCanvas) return null;

    const stageW = 640;
    const stageH = 500;
    canvas.width = stageW;
    canvas.height = stageH;
    camCanvas.width = stageW;
    camCanvas.height = stageH;

    // Efek fokus setiap kali foto di panggung berganti (hanya tampilan)
    canvas.classList.remove('is-reveal');
    void canvas.offsetWidth;
    canvas.classList.add('is-reveal');

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#eceee9';
    ctx.fillRect(0, 0, stageW, stageH);

    const srcW = source.naturalWidth || source.videoWidth || source.width;
    const srcH = source.naturalHeight || source.videoHeight || source.height;
    const scale = Math.min(stageW / srcW, stageH / srcH);
    const drawW = Math.round(srcW * scale);
    const drawH = Math.round(srcH * scale);
    const drawX = Math.round((stageW - drawW) / 2);
    const drawY = Math.round((stageH - drawH) / 2);

    ctx.drawImage(source, drawX, drawY, drawW, drawH);

    canvas.classList.remove('is-hidden');
    camCanvas.classList.remove('is-hidden');
    if (emptyState) emptyState.classList.add('is-hidden');

    state.lastDrawRect = { x: drawX, y: drawY, width: drawW, height: drawH };
    return state.lastDrawRect;
  }

  function updateXaiCanvas() {
    const camCanvas = document.getElementById('cam-canvas');
    const caption = document.getElementById('xai-caption');
    if (!camCanvas) return;

    if (!state.xaiEnabled || !state.lastResult || state.inspectedClassIdx === null) {
      const ctx = camCanvas.getContext('2d');
      ctx.clearRect(0, 0, camCanvas.width, camCanvas.height);
      camCanvas.style.opacity = '0';
      if (caption) caption.textContent = 'Peta CAM disembunyikan';
      return;
    }

    const camGrid = state.lastResult.camsByClass[state.inspectedClassIdx];
    window.renderCamOverlay(camCanvas, camGrid, state.lastDrawRect);
    camCanvas.style.opacity = String(state.xaiOpacity);

    const clsId = window.WASTE_CLASSES[state.inspectedClassIdx];
    const info = window.WASTE_INFO[clsId];
    if (caption && info) {
      const modelName = MODEL_META[state.selectedModel]?.label || state.selectedModel;
      caption.innerHTML = `Peta CAM dari <strong>${modelName}</strong> untuk <strong>${info.nameId}</strong>`;
    }
  }

  const BIN_CATALOG = [
    {
      id: 'organik',
      name: 'Tong Hijau',
      shortLabel: 'Organik',
      sub: 'Organik & Kompos',
      main: '#3b6b52',
      dark: '#274a37',
      lid: '#4d8567',
      labelColor: '#9bc4ad',
      emblem: '<path d="M60 95c-6.5-2.5-8.5-9.5-4.5-15 3-4.2 9.5-5 11.5-4.5.3 6.5-1.5 15.5-7 19.5Z" fill="none" stroke="rgba(242,238,228,0.86)" stroke-width="2" stroke-linejoin="round"/><path d="M59.5 95c0-6 2.5-11 6.5-15" fill="none" stroke="rgba(242,238,228,0.86)" stroke-width="1.8" stroke-linecap="round"/>'
    },
    {
      id: 'kertas',
      name: 'Tong Biru',
      shortLabel: 'Kertas',
      sub: 'Kertas & Kardus',
      main: '#39617d',
      dark: '#254257',
      lid: '#4c7999',
      labelColor: '#98bed9',
      emblem: '<path d="M51 77h12l5 5v13H51V77Z" fill="none" stroke="rgba(242,238,228,0.86)" stroke-width="2" stroke-linejoin="round"/><path d="M63 77v5h5M55 86h9M55 90h6" fill="none" stroke="rgba(242,238,228,0.86)" stroke-width="1.8" stroke-linecap="round"/>'
    },
    {
      id: 'daur-ulang',
      name: 'Tong Kuning',
      shortLabel: 'Daur Ulang',
      sub: 'Daur Ulang',
      main: '#b58d3d',
      dark: '#826326',
      lid: '#cca350',
      labelColor: '#dfc384',
      emblem: '<path d="M60 75l4.5 7.2h-9L60 75Zm-5.5 11.2-4.5 7.8h8m6-7.8 4.5 7.8h-8" fill="none" stroke="rgba(16,13,7,0.82)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'b3',
      name: 'Tong Merah',
      shortLabel: 'Sampah B3',
      sub: 'Sampah B3',
      main: '#91423e',
      dark: '#662b28',
      lid: '#ab534e',
      labelColor: '#d98d86',
      emblem: '<path d="M61 74l-7 11.5h5.5L57.5 96l8.5-13h-5.5L61 74Z" fill="rgba(245,238,232,0.88)"/>'
    },
    {
      id: 'residu',
      name: 'Tong Abu-abu',
      shortLabel: 'Residu',
      sub: 'Residu',
      main: '#59534b',
      dark: '#3d3933',
      lid: '#6e675d',
      labelColor: '#bdb5a8',
      emblem: '<path d="M54 79l12 12M66 79L54 91" stroke="rgba(242,238,228,0.84)" stroke-width="2.2" stroke-linecap="round"/>'
    },
    {
      id: 'tekstil',
      name: 'Drop-box',
      shortLabel: 'Tekstil',
      sub: 'Donasi Tekstil',
      main: '#8f693b',
      dark: '#634725',
      lid: '#a87d4a',
      labelColor: '#d4ab74',
      emblem: '<path d="M54 77l-5 3.5 2.5 4 2.5-1.5v12h12V83l2.5 1.5 2.5-4-5-3.5c-1.5 2-10.5 2-12 0Z" fill="none" stroke="rgba(242,238,228,0.86)" stroke-width="1.9" stroke-linejoin="round"/>'
    }
  ];

  // Tong datar SVG mengikuti warna tong situs; kelas hd-bin-body/hd-bin-lid tetap dipakai animasi CSS
  const WARNA_TONG = {
    organik: ['#1f7a4f', '#165c3b'],
    kertas: ['#2f78c4', '#235d9a'],
    'daur-ulang': ['#f0b43c', '#c98f1a'],
    b3: ['#d9503f', '#ad3b2e'],
    residu: ['#7a858c', '#5c666c'],
    tekstil: ['#a87b52', '#85603e']
  };
  function svgTong(bin, bagian) {
    const [badan, tutup] = WARNA_TONG[bin.id] || WARNA_TONG.residu;
    const isiBadan = `<path d="M16 36H104L96 143Q95 150 88 150H32Q25 150 24 143Z" fill="${badan}"/><path d="M16 36H104L103 46H17Z" fill="rgba(0,0,0,0.14)"/>${bin.emblem || ''}`;
    const isiTutup = `<rect x="44" y="14" width="32" height="9" rx="4" fill="${tutup}"/><rect x="8" y="22" width="104" height="15" rx="6" fill="${tutup}"/>`;
    const isi = bagian === 'badan' ? isiBadan : bagian === 'tutup' ? isiTutup : isiBadan + isiTutup;
    const kelas = bagian === 'badan' ? 'hd-bin-body' : bagian === 'tutup' ? 'hd-bin-lid' : 'bin-mini-img';
    return `<svg class="${kelas}" viewBox="0 0 120 156" aria-hidden="true" focusable="false">${isi}</svg>`;
  }

  function getBinVisualSpec(classId) {
    const classToBin = {
      biological: { id: 'organik', sub: 'Organik & Kompos' },
      cardboard:  { id: 'kertas', sub: 'Kertas & Kardus' },
      paper:      { id: 'kertas', sub: 'Kertas & Kardus' },
      plastic:    { id: 'daur-ulang', sub: 'Daur Ulang' },
      glass:      { id: 'daur-ulang', sub: 'Kaca Daur Ulang' },
      metal:      { id: 'daur-ulang', sub: 'Logam Daur Ulang' },
      battery:    { id: 'b3', sub: 'Sampah B3' },
      clothes:    { id: 'tekstil', sub: 'Donasi Tekstil' },
      shoes:      { id: 'tekstil', sub: 'Donasi Alas Kaki' },
      trash:      { id: 'residu', sub: 'Residu' }
    };
    const match = classToBin[classId] || classToBin.trash;
    const base = BIN_CATALOG.find((b) => b.id === match.id) || BIN_CATALOG[4];
    return { ...base, sub: match.sub };
  }

  function buildDimmedBinHtml(bin, isOuter) {
    return `
      <div class="bin-slot is-dimmed${isOuter ? ' is-outer' : ''}" aria-hidden="true">
        ${svgTong(bin, 'penuh')}
        <span class="bin-mini-label">${bin.shortLabel}</span>
      </div>
    `;
  }

  function getFallingWasteSvg(classId) {
    // Clean, flat-minimalist waste silhouettes centered around (60, 26)
    const items = {
      plastic: `
        <rect x="57" y="11" width="6" height="3.5" rx="1" fill="#7dd3fc" />
        <path d="M55.5 14.5 H64.5 L66.5 19.5 V35.5 C66.5 37.2 65.2 38.5 63.5 38.5 H56.5 C54.8 38.5 53.5 37.2 53.5 35.5 V19.5 Z" fill="#e0f2fe" />
        <rect x="53.5" y="23" width="13" height="6.5" fill="#38bdf8" />
      `,
      glass: `
        <rect x="57.5" y="10" width="5" height="3" rx="1" fill="#d4a359" />
        <path d="M57 13 H63 V18.5 L66.5 23.5 V36.5 C66.5 38 65.3 39 63.8 39 H56.2 C54.7 39 53.5 38 53.5 36.5 V23.5 L57 18.5 Z" fill="#6ee7b7" />
        <rect x="55.5" y="24" width="2" height="10" rx="1" fill="rgba(255,255,255,0.45)" />
      `,
      metal: `
        <rect x="53" y="15" width="14" height="21" rx="2.5" fill="#cbd5e1" />
        <rect x="53" y="21.5" width="14" height="7.5" fill="#94a3b8" />
        <rect x="55" y="13.5" width="10" height="2" rx="1" fill="#e2e8f0" />
      `,
      cardboard: `
        <rect x="49.5" y="16" width="21" height="19" rx="2" fill="#c9935b" />
        <rect x="49.5" y="16" width="21" height="5" rx="1" fill="#b37d47" />
        <rect x="58" y="16" width="4" height="8" fill="#e5c49a" />
      `,
      paper: `
        <path d="M51.5 14 H63.5 L68.5 19 V36 H51.5 Z" fill="#e2e8f0" />
        <path d="M63.5 14 V19 H68.5 Z" fill="#cbd5e1" />
        <rect x="54.5" y="22.5" width="10.5" height="1.8" rx="0.9" fill="#94a3b8" />
        <rect x="54.5" y="26.5" width="10.5" height="1.8" rx="0.9" fill="#94a3b8" />
        <rect x="54.5" y="30.5" width="7" height="1.8" rx="0.9" fill="#94a3b8" />
      `,
      biological: `
        <path d="M59.5 36.5 C51.5 33.5 49.5 24 55 17.5 C59.5 12.5 68 13.5 69.5 14.5 C69.5 23 67.5 32.5 59.5 36.5 Z" fill="#3ba36f" />
        <path d="M59 36.5 C59 29 62 22 66.5 17.5" stroke="#bbf7d0" stroke-width="1.6" stroke-linecap="round" fill="none" />
      `,
      battery: `
        <rect x="57" y="11" width="6" height="3" rx="0.8" fill="#cbd5e1" />
        <rect x="52.5" y="14" width="15" height="23" rx="2" fill="#272d38" />
        <rect x="52.5" y="14" width="15" height="9" rx="2" fill="#d95555" />
        <path d="M60 16.5 V20.5 M58 18.5 H62" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" />
      `,
      clothes: `
        <path d="M54 15 L48.5 19 L51 24 L54 22.2 V35.5 H66 V22.2 L69 24 L71.5 19 L66 15 C64.2 17.4 55.8 17.4 54 15 Z" fill="#d9a05b" />
      `,
      shoes: `
        <path d="M48.5 30.5 C48.5 27 52.5 24 55.5 20.5 L60.5 23.2 C63.5 25 69 25 71.5 27.8 C72.5 29 72.5 31.8 70.5 32.5 H49.5 C48.8 32.5 48.5 31.7 48.5 30.5 Z" fill="#c98e4b" />
        <rect x="48.5" y="31.2" width="23.5" height="2.4" rx="1.2" fill="#e5e7eb" />
      `,
      trash: `
        <path d="M56 15.5 L54.5 12 H65.5 L64 15.5 C68 18.5 70.5 25 69.5 31.5 C69 35.5 65.5 37.5 60 37.5 C54.5 37.5 51 35.5 50.5 31.5 C49.5 25 52 18.5 56 15.5 Z" fill="#64748b" />
        <rect x="55" y="15" width="10" height="2" rx="1" fill="#cbd5e1" />
      `
    };
    return items[classId] || items.trash;
  }

  let binAnimCounter = 0;
  let pendingBinReplayTimer = null;

  function triggerBinDropAnimation(binBox) {
    const stage = binBox?.querySelector('.hd-bin-stage');
    if (!stage) return;
    stage.classList.remove('is-animating');
    void stage.getBoundingClientRect();
    stage.classList.add('is-animating');
  }

  // Tong 3D yang sama dengan layar pembuka (js/tong-klasifikasi.js), dimuat saat hasil pertama keluar.
  // Selama dimuat, atau bila WebGL/Three.js tidak tersedia, deretan tong SVG di bawah tetap dipakai.
  let tong3D = null;
  let tong3DJanji = null;
  let tongTerakhir = null;
  const tanpaGerakTong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function salinFotoPratinjau() {
    const sumber = document.getElementById('preview-canvas');
    if (!sumber || !sumber.width || !sumber.height) return null;
    const salinan = document.createElement('canvas');
    salinan.width = sumber.width;
    salinan.height = sumber.height;
    salinan.getContext('2d').drawImage(sumber, 0, 0);
    return salinan;
  }

  function metaTongHtml(s) {
    return `
      <div class="pred-bin-meta">
        <div class="pred-bin-name" style="--warna:${(WARNA_TONG[s.id] || WARNA_TONG.residu)[0]};">${s.name}</div>
        <div class="pred-bin-sub">${s.sub}</div>
      </div>`;
  }

  function pakaiTong3D(binBox) {
    if (tong3DJanji) return tong3DJanji;
    tong3DJanji = import(new URL('js/tong-klasifikasi.js?v=2', document.baseURI).href)
      .then(async (modul) => {
        if (!modul.dukung()) return null;
        const svgLama = binBox.innerHTML;
        binBox.innerHTML = `<div class="bin-3d" title="Klik untuk memutar ulang animasi"></div>${metaTongHtml(tongTerakhir.s)}`;
        try {
          const panggung = await modul.pasang(binBox.querySelector('.bin-3d'), { kurangiGerak: tanpaGerakTong });
          tong3D = panggung;
          const terbaru = tongTerakhir;
          binBox.querySelector('.pred-bin-meta').outerHTML = metaTongHtml(terbaru.s);
          panggung.tampilkan(terbaru.s.id, terbaru.foto, terbaru.animasi);
          return panggung;
        } catch (galat) {
          binBox.innerHTML = svgLama;
          throw galat;
        }
      })
      .catch((galat) => {
        console.warn('Tong 3D tidak bisa dimuat, memakai tong SVG.', galat);
        return null;
      });
    return tong3DJanji;
  }

  function renderBinVisual(classId, animateDrop = true) {
    const binBox = document.getElementById('res-bin-visual');
    const banner = document.getElementById('prediction-banner');
    if (!binBox) return;

    const s = getBinVisualSpec(classId);
    tongTerakhir = { s, foto: salinFotoPratinjau(), animasi: animateDrop };
    if (tong3D) {
      const meta = binBox.querySelector('.pred-bin-meta');
      if (meta) meta.outerHTML = metaTongHtml(s);
      tong3D.tampilkan(s.id, tongTerakhir.foto, animateDrop);
      return;
    }
    binAnimCounter += 1;
    const wasteMarkup = getFallingWasteSvg(classId);

    binBox.style.borderColor = 'transparent';
    binBox.style.background = 'transparent';
    binBox.title = 'Klik untuk memutar ulang animasi';

    if (banner) {
      banner.style.borderColor = '';
      banner.style.background = '';
    }
    const scoreEl = document.getElementById('res-confidence');
    if (scoreEl) {
      scoreEl.style.color = 'var(--ink-primary)';
    }

    const flanking = BIN_CATALOG.filter((b) => b.id !== s.id).slice(0, 4);
    const leftBins = flanking.slice(0, 2);
    const rightBins = flanking.slice(2, 4);

    const activeBinHtml = `
      <div class="bin-slot is-active" id="active-bin-slot" title="Klik untuk memutar ulang animasi">
        <div class="hd-bin-stage" aria-hidden="true">
          <div class="hd-bin-shadow"></div>
          <div class="hd-bin-assembly">
            <div class="hd-bin-cavity"></div>
            <div class="hd-bin-drop-clip">
              <svg class="hd-bin-waste-svg" viewBox="34 4 52 54" xmlns="http://www.w3.org/2000/svg">
                <g class="bin-waste-drop">
                  ${wasteMarkup}
                </g>
              </svg>
            </div>
            ${svgTong(s, 'badan')}
            ${svgTong(s, 'tutup')}
          </div>
        </div>
        <div class="pred-bin-meta">
          <div class="pred-bin-name" style="--warna:${(WARNA_TONG[s.id] || WARNA_TONG.residu)[0]};">${s.name}</div>
          <div class="pred-bin-sub">${s.sub}</div>
        </div>
      </div>
    `;

    binBox.removeAttribute('title');
    binBox.innerHTML = `
      <div class="bin-lineup">
        ${buildDimmedBinHtml(leftBins[0], true)}
        ${buildDimmedBinHtml(leftBins[1], false)}
        ${activeBinHtml}
        ${buildDimmedBinHtml(rightBins[0], false)}
        ${buildDimmedBinHtml(rightBins[1], true)}
      </div>
    `;

    // Click the active bin anytime to replay the open -> drop -> close animation
    const activeSlot = binBox.querySelector('#active-bin-slot');
    if (activeSlot) {
      activeSlot.onclick = () => triggerBinDropAnimation(binBox);
    }
    binBox.onclick = null;

    if (pendingBinReplayTimer) {
      window.clearTimeout(pendingBinReplayTimer);
      pendingBinReplayTimer = null;
    }

    if (animateDrop) {
      // If the bin is currently off-screen while scrolling back up from sample gallery,
      // wait briefly until scroll settles so the user always sees the full lid-open & drop animation.
      const rect = binBox.getBoundingClientRect();
      const isVisible = rect.top >= 68 && rect.bottom <= window.innerHeight;
      if (isVisible) {
        requestAnimationFrame(() => triggerBinDropAnimation(binBox));
      } else {
        pendingBinReplayTimer = window.setTimeout(() => {
          pendingBinReplayTimer = null;
          triggerBinDropAnimation(binBox);
        }, 420);
      }
    }
    if (!tong3DJanji) pakaiTong3D(binBox);
  }

  function renderPredictionResult(result, logToHistory = true, animateBin = true) {
    document.getElementById('result-empty')?.classList.add('is-hidden');
    document.getElementById('result-content')?.classList.remove('is-hidden');

    const top = result.top;
    const info = window.WASTE_INFO[top.classId];
    const confStr = `${(top.score * 100).toFixed(1)}%`;
    const ms = Math.round(result.latencyMs);

    const topLat = document.getElementById('top-latency');
    const metaSrc = document.getElementById('meta-source');
    const metaInf = document.getElementById('meta-infer');
    const stageTag = document.getElementById('stage-tag-overlay');

    if (topLat) topLat.textContent = `${ms} ms`;
    if (metaSrc) metaSrc.textContent = `Sumber: ${state.currentSourceLabel}`;
    if (metaInf) metaInf.textContent = `Inferensi: ${ms} ms`;
    if (stageTag) {
      stageTag.textContent = `${info.nameId} · ${confStr}`;
      stageTag.classList.remove('is-hidden');
    }

    document.getElementById('res-class-id').textContent = info.nameId;
    document.getElementById('res-confidence').textContent = confStr;
    document.getElementById('res-action-line').textContent = info.tips[0];
    renderBinVisual(top.classId, animateBin);

    const badgesEl = document.getElementById('res-badges');
    const warnaChip = WARNA_TONG[getBinVisualSpec(top.classId).id] || WARNA_TONG.residu;
    let badgesHtml = `<span class="bin-badge ${info.badgeClass}" style="--warna:${warnaChip[0]};--teks:${warnaChip[0] === '#f0b43c' ? '#121614' : '#ffffff'};">${info.binLabel}</span>`;
    let isMatch = true;
    if (state.currentGroundTruth) {
      const gtInfo = window.WASTE_INFO[state.currentGroundTruth];
      isMatch = state.currentGroundTruth === top.classId;
      badgesHtml += isMatch
        ? `<span class="gt-badge gt-match">Cocok dengan label aslinya</span>`
        : `<span class="gt-badge gt-miss">Label aslinya: ${gtInfo ? gtInfo.nameId : state.currentGroundTruth}</span>`;
    }
    badgesEl.innerHTML = badgesHtml;

    const adviceList = document.getElementById('res-advice-list');
    adviceList.innerHTML = info.tips.map((tip) => `<li>${tip}</li>`).join('');

    const compareWrap = document.getElementById('ensemble-compare');
    if (result.details) {
      compareWrap.classList.remove('is-hidden');
      const mInfo = window.WASTE_INFO[result.details.mobilenetv2.classId];
      const eInfo = window.WASTE_INFO[result.details.efficientnetb0.classId];
      document.getElementById('cmp-mob-pred').textContent = mInfo.nameId;
      document.getElementById('cmp-mob-conf').textContent = `${(result.details.mobilenetv2.score * 100).toFixed(1)}%`;
      document.getElementById('cmp-eff-pred').textContent = eInfo.nameId;
      document.getElementById('cmp-eff-conf').textContent = `${(result.details.efficientnetb0.score * 100).toFixed(1)}%`;
    } else {
      compareWrap.classList.add('is-hidden');
    }

    const probList = document.getElementById('prob-list');
    const topItems = result.ranked.slice(0, 5);

    probList.innerHTML = topItems.map((item, rankIdx) => {
      const cInfo = window.WASTE_INFO[item.classId];
      const pct = (item.score * 100).toFixed(1);
      const isTop = rankIdx === 0;
      const barWidth = Math.max(isTop ? 3 : 1.5, item.score * 100).toFixed(1);
      const isInspected = item.index === state.inspectedClassIdx;

      const fillBg = isTop ? 'var(--jerami)' : '#5e6b64';
      const rankStyle = isTop
        ? 'background:var(--jerami);color:var(--tinta);'
        : 'background:var(--panel-2);color:var(--ink-secondary);';
      const pctColor = isTop ? 'var(--gold-bright)' : 'var(--ink-secondary)';

      return `
        <button
          type="button"
          class="conf-row ${isTop ? 'is-top' : ''} ${isInspected ? 'is-inspected' : ''}"
          style="--row-tint:var(--accent-emerald-soft);--row-border:var(--accent-emerald);"
          data-class-idx="${item.index}"
          title="Klik untuk melihat CAM kelas ${cInfo.nameId}"
        >
          <span class="conf-row-top">
            <span class="conf-row-label">
              <span class="conf-rank-dot" style="${rankStyle}">${rankIdx + 1}</span>
              <span>${cInfo.nameId} <span style="color:var(--ink-muted);font-weight:500;">(${item.classId})</span></span>
            </span>
            <span class="conf-row-pct" style="color:${pctColor};">${pct}%</span>
          </span>
          <span class="conf-track">
            <span class="conf-fill" style="width:${barWidth}%;background:${fillBg};"></span>
          </span>
        </button>
      `;
    }).join('');

    probList.querySelectorAll('.conf-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.inspectedClassIdx = Number(btn.dataset.classIdx);
        probList.querySelectorAll('.conf-row').forEach((b) => b.classList.remove('is-inspected'));
        btn.classList.add('is-inspected');
        updateXaiCanvas();
      });
    });

    updateXaiCanvas();

    if (logToHistory) {
      const timeStr = new Date().toTimeString().slice(0, 8);
      appendScanLog({
        time: timeStr,
        source: state.currentSourceLabel,
        className: info.nameId,
        confidence: confStr,
        binShort: info.binLabel.split('—')[0].trim(),
        statusLabel: state.currentGroundTruth ? (isMatch ? 'Cocok' : 'Beda') : 'Tanpa label',
        statusDiff: Boolean(state.currentGroundTruth && !isMatch)
      });
    }
  }

  async function runInferenceOnCurrentSource(logToHistory = true) {
    if (!state.currentSourceImage || !state.engine) return;

    // Instant cache hit for previously analyzed samples in this session
    const cacheKey = state.currentSourceKey ? `${state.selectedModel}::${state.currentSourceKey}` : null;
    if (cacheKey) {
      const cached = readCachedPrediction(cacheKey);
      if (cached) {
        state.lastResult = cached;
        state.inspectedClassIdx = cached.top.index;
        renderPredictionResult(cached, logToHistory, true);
        setModelStatus('LOKAL SIAP', 'ready');
        return;
      }
    }

    if (state.isPredicting) {
      state.pendingInference = { logToHistory };
      return;
    }

    state.isPredicting = true;
    const targetImage = state.currentSourceImage;
    const targetModel = state.selectedModel;
    const targetKey = cacheKey;

    try {
      // Progressive fast path: if Ensemble is requested on a cold start,
      // run lightweight MobileNetV2 first so results appear immediately while EfficientNetB0 loads.
      if (targetModel === 'ensemble' && !state.engine.isLoaded('efficientnetb0')) {
        if (!state.engine.isLoaded('mobilenetv2')) {
          await state.engine.loadModel('mobilenetv2');
        }
        if (state.currentSourceImage === targetImage && state.selectedModel === 'ensemble') {
          const quickRes = await state.engine.predict(targetImage, 'mobilenetv2');
          state.lastResult = quickRes;
          state.inspectedClassIdx = quickRes.top.index;
          renderPredictionResult(quickRes, false, true);
        }
      }

      const result = await state.engine.predict(targetImage, targetModel);

      // Only apply if user has not already switched to another image or model
      if (state.currentSourceImage === targetImage && state.selectedModel === targetModel) {
        const hadQuickPreview = Boolean(state.lastResult && state.lastResult.mode === 'mobilenetv2' && targetModel === 'ensemble');
        state.lastResult = result;
        state.inspectedClassIdx = result.top.index;
        renderPredictionResult(result, logToHistory, !hadQuickPreview);
        if (targetKey) writeCachedPrediction(targetKey, result);
        setModelStatus('LOKAL SIAP', 'ready');
      }
    } catch (err) {
      console.error('Gagal melakukan inferensi:', err);
      setModelStatus('GAGAL MUAT', 'error');
    } finally {
      state.isPredicting = false;
      if (state.pendingInference) {
        const next = state.pendingInference;
        state.pendingInference = null;
        runInferenceOnCurrentSource(next.logToHistory);
      }
    }
  }

  function loadImageFromSrc(src, sourceLabel, groundTruth = null, logToHistory = true) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      state.currentSourceImage = img;
      state.currentSourceLabel = sourceLabel;
      state.currentGroundTruth = groundTruth;
      state.currentSourceKey = src.startsWith('data:') ? null : src;
      drawSourceToPreview(img);
      runInferenceOnCurrentSource(logToHistory);
    };
    img.src = src;
  }

  function loadFileObject(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      document.querySelectorAll('.sample-tile').forEach((t) => t.classList.remove('is-selected'));
      loadImageFromSrc(e.target.result, file.name ? file.name.slice(0, 22) : 'Unggahan', null, true);
    };
    reader.readAsDataURL(file);
  }

  function renderSampleGallery(samples) {
    const grid = document.getElementById('samples-grid');
    if (!grid) return;

    grid.innerHTML = samples.map((item, idx) => {
      const info = window.WASTE_INFO[item.label];
      const name = info ? info.nameId : item.label;
      return `
        <button type="button" class="sample-tile" data-sample-idx="${idx}" title="Uji sampel: ${name}">
          <img src="${item.file}" alt="Sampel ${name}" loading="lazy" decoding="async" />
          <span class="sample-tile-label">${name}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.sample-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sample = samples[Number(btn.dataset.sampleIdx)];
        grid.querySelectorAll('.sample-tile').forEach((t) => t.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        loadImageFromSrc(sample.file, sample.file.split('/').pop(), sample.label, true);

        const binSection =
          window.innerWidth <= 1180
            ? document.getElementById('res-bin-visual')?.closest('.dash-card')
            : document.querySelector('.dash-two-col');
        if (binSection && binSection.getBoundingClientRect().top < 78) {
          if (typeof window.scrollToTarget === 'function') {
            window.scrollToTarget(binSection, -82);
          } else {
            binSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    });

    if (typeof window.refreshMotionEffects === 'function') {
      window.refreshMotionEffects(grid);
    }
  }

  async function startCamera() {
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const btnStart = document.getElementById('btn-cam-start');
    const btnCapture = document.getElementById('btn-cam-capture');
    const btnStop = document.getElementById('btn-cam-stop');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (placeholder) placeholder.textContent = 'Browser tidak mendukung akses kamera.';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      state.cameraStream = stream;
      video.srcObject = stream;
      await video.play();
      video.classList.remove('is-hidden');
      placeholder?.classList.add('is-hidden');
      btnStart?.classList.add('is-hidden');
      btnCapture?.classList.remove('is-hidden');
      btnStop?.classList.remove('is-hidden');
    } catch {
      if (placeholder) placeholder.textContent = 'Izin kamera ditolak atau kamera tidak tersedia.';
    }
  }

  function stopCamera() {
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const btnStart = document.getElementById('btn-cam-start');
    const btnCapture = document.getElementById('btn-cam-capture');
    const btnStop = document.getElementById('btn-cam-stop');

    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach((t) => t.stop());
      state.cameraStream = null;
    }
    if (video) {
      video.srcObject = null;
      video.classList.add('is-hidden');
    }
    if (placeholder) {
      placeholder.textContent = 'Klik "Aktifkan Kamera" untuk memotret sampah secara langsung.';
      placeholder.classList.remove('is-hidden');
    }
    btnStart?.classList.remove('is-hidden');
    btnCapture?.classList.add('is-hidden');
    btnStop?.classList.add('is-hidden');
  }

  function captureCameraFrame() {
    const video = document.getElementById('camera-video');
    if (!video || video.readyState < 2) return;

    const snap = document.createElement('canvas');
    snap.width = video.videoWidth || 640;
    snap.height = video.videoHeight || 480;
    snap.getContext('2d').drawImage(video, 0, 0, snap.width, snap.height);

    document.querySelectorAll('.sample-tile').forEach((t) => t.classList.remove('is-selected'));
    state.currentSourceImage = snap;
    state.currentSourceLabel = 'Kamera Langsung';
    state.currentGroundTruth = null;
    state.currentSourceKey = null;
    drawSourceToPreview(snap);
    runInferenceOnCurrentSource(true);
  }

  async function initClassifyPage() {
    state.engine = new window.WasteClassifierEngine();
    syncTopTelemetryModel();

    const tabBtns = document.querySelectorAll('[data-source-tab]');
    const panes = {
      upload: document.getElementById('pane-upload'),
      camera: document.getElementById('pane-camera')
    };

    const classifyGrid = document.querySelector('.dash-two-col');
    const activateTab = (target) => {
      tabBtns.forEach((b) => {
        const active = b.dataset.sourceTab === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      Object.entries(panes).forEach(([k, el]) => el?.classList.toggle('is-hidden', k !== target));
      classifyGrid?.classList.toggle('is-camera-open', target === 'camera');
      if (target !== 'camera') stopCamera();
    };

    tabBtns.forEach((btn) => btn.addEventListener('click', () => activateTab(btn.dataset.sourceTab)));

    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    activateTab(tabParam === 'camera' ? 'camera' : 'upload');
    if (tabParam === 'samples') {
      window.setTimeout(() => {
        const el = document.getElementById('samples-section');
        if (typeof window.scrollToTarget === 'function') {
          window.scrollToTarget(el, -84);
        } else {
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 250);
    }

    const fileInput = document.getElementById('file-input');
    const dropzone = document.getElementById('dropzone');
    document.getElementById('btn-browse')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', (e) => {
      if (e.target.files?.[0]) loadFileObject(e.target.files[0]);
    });
    if (dropzone) {
      ['dragenter', 'dragover'].forEach((ev) => {
        dropzone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropzone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dropzone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropzone.classList.remove('is-dragover');
        });
      });
      dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer?.files?.[0]) loadFileObject(e.dataTransfer.files[0]);
      });
    }

    window.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          loadFileObject(items[i].getAsFile());
          break;
        }
      }
    });

    document.getElementById('btn-cam-start')?.addEventListener('click', startCamera);
    document.getElementById('btn-cam-capture')?.addEventListener('click', captureCameraFrame);
    document.getElementById('btn-cam-stop')?.addEventListener('click', stopCamera);

    document.querySelectorAll('[data-model-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextModel = btn.dataset.modelOpt;
        if (nextModel === state.selectedModel) return;
        state.selectedModel = nextModel;
        document.querySelectorAll('[data-model-opt]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        syncTopTelemetryModel();
        if (state.currentSourceImage) runInferenceOnCurrentSource(false);
      });
    });

    const xaiCheck = document.getElementById('xai-toggle');
    const xaiSlider = document.getElementById('xai-opacity');
    xaiCheck?.addEventListener('change', () => {
      state.xaiEnabled = xaiCheck.checked;
      updateXaiCanvas();
    });
    xaiSlider?.addEventListener('input', () => {
      state.xaiOpacity = Number(xaiSlider.value) / 100;
      const valEl = document.getElementById('xai-opacity-val');
      if (valEl) valEl.textContent = `${xaiSlider.value}%`;
      updateXaiCanvas();
    });

    // Kick off model preloading in the background IMMEDIATELY without blocking page paint or gallery
    const preloadPromise = state.engine.ensureReady('ensemble').then(() => {
      setModelStatus('LOKAL SIAP', 'ready');
    }).catch((err) => {
      console.error('Gagal preload TF.js:', err);
      setModelStatus('GAGAL MUAT', 'error');
    });

    try {
      const res = await fetch('data/samples.json');
      if (res.ok) {
        state.samples = await res.json();
        renderSampleGallery(state.samples);
      }
    } catch (err) {
      console.error('Gagal memuat samples.json:', err);
    }

    // Show the default sample image immediately (no waiting for full model download first)
    if (state.samples.length > 0 && !state.currentSourceImage) {
      const plasticIdx = state.samples.findIndex((s) => s.label === 'plastic');
      const idx = plasticIdx >= 0 ? plasticIdx : 0;
      const sample = state.samples[idx];
      document.querySelector(`.sample-tile[data-sample-idx="${idx}"]`)?.classList.add('is-selected');
      loadImageFromSrc(sample.file, sample.file.split('/').pop(), sample.label, false);
    }

    await preloadPromise;
  }

  /* ------------------------------------------------------------------
     Panduan Page (panduan.html)
     ------------------------------------------------------------------ */

  function renderWasteGuide(filterGroup = 'all') {
    const grid = document.getElementById('guide-grid');
    if (!grid) return;

    const perClassCounts = state.metrics?.dataset?.per_class || {};
    const ensemblePerClass = state.metrics?.models?.ensemble?.per_class || {};

    const items = window.WASTE_CLASSES
      .map((id) => window.WASTE_INFO[id])
      .filter((info) => filterGroup === 'all' || info.binGroup === filterGroup);

    grid.innerHTML = items.map((info) => {
      const count = perClassCounts[info.id];
      const f1 = ensemblePerClass[info.id]?.f1;
      const tipsHtml = info.tips.slice(0, 2).map((t) => `<li>${t}</li>`).join('');
      return `
        <article class="guide-card" style="--tone:${info.iconColor};">
          <div class="guide-card-head">
            <div class="guide-icon-box" style="background:${info.iconBg};color:${info.iconColor};" aria-hidden="true">
              ${info.svg}
            </div>
            <span class="bin-badge ${info.badgeClass}" style="border-left-color:${info.iconColor};">${info.binLabel}</span>
          </div>
          <div>
            <h2 class="guide-title">${info.nameId}</h2>
            <span class="guide-sub">${info.nameEn}</span>
          </div>
          <p class="guide-desc">${info.shortDesc}</p>
          <ul class="breakdown-list">${tipsHtml}</ul>
          <div class="guide-meta-footer">
            <span><strong class="mono">${count ? new Intl.NumberFormat('id-ID').format(count) : '—'}</strong> citra</span>
            <span>F1 <strong class="mono">${f1 ? `${(f1 * 100).toFixed(1)}%` : '—'}</strong></span>
          </div>
        </article>
      `;
    }).join('');

    if (typeof window.refreshMotionEffects === 'function') {
      window.refreshMotionEffects(grid);
    }
  }

  async function initGuidePage() {
    const params = new URLSearchParams(window.location.search);
    const initialFilter = params.get('filter') || 'all';

    document.querySelectorAll('[data-guide-filter]').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.guideFilter === initialFilter);
      chip.addEventListener('click', () => {
        document.querySelectorAll('[data-guide-filter]').forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        renderWasteGuide(chip.dataset.guideFilter);
      });
    });

    try {
      const res = await fetch('data/metrics.json');
      if (res.ok) state.metrics = await res.json();
    } catch (err) {
      console.warn('Gagal memuat metrics.json:', err);
    }

    renderWasteGuide(initialFilter);
  }

  /* ------------------------------------------------------------------
     Evaluasi Page (evaluasi.html)
     ------------------------------------------------------------------ */

  async function initEvaluatePage() {
    try {
      const res = await fetch('data/metrics.json');
      if (res.ok) {
        state.metrics = await res.json();
        window.initEvaluationDashboard(state.metrics);
      }
    } catch (err) {
      console.error('Gagal memuat metrics.json:', err);
    }
  }

  /* ------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------ */

  async function bootstrap() {
    const bgController = window.initEco3DBackground ? window.initEco3DBackground() : null;
    setupSharedShell(bgController);

    const page = document.body.dataset.page || 'dashboard';
    if (page === 'dashboard') await initDashboardPage();
    else if (page === 'dataset') await initDatasetPage();
    else if (page === 'classify') await initClassifyPage();
    else if (page === 'guide') await initGuidePage();
    else if (page === 'evaluate') await initEvaluatePage();

    if (page !== 'classify') {
      scheduleIdleModelPrefetch();
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
