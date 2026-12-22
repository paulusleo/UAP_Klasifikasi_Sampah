/**
 * Dataset Exploration & Model Evaluation Charts
 * Warna grafik mengikuti lima warna tong (lihat CLASS_PALETTE dan TIER_GOLD di bawah).
 * crisp rounded-square legends with clean spacing, viewport-triggered staggered
 * entrance animations, progressive line drawing, and strictly-clipped gold bar sheen.
 * Dynamically driven by docs/data/metrics.json (ML data untouched).
 */
(function () {
  'use strict';

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CLASS_SHORT_ID = {
    battery: 'Baterai',
    biological: 'Organik',
    cardboard: 'Kardus',
    clothes: 'Pakaian',
    glass: 'Kaca',
    metal: 'Logam',
    paper: 'Kertas',
    plastic: 'Plastik',
    shoes: 'Sepatu',
    trash: 'Residu'
  };

  // Warna tiga model: MobileNetV2 abu-hijau, EfficientNetB0 biru, Gabungan kuning
  const TIER_GOLD = {
    deep: '#8c9993',
    deepHover: '#76837d',
    mid: '#5b8fd0',
    midHover: '#2f78c4',
    light: '#f0b43c',
    lightHover: '#d99c1f'
  };

  // Distinct 10-step warm gold-to-bronze architectural palette (solid, non-glaring)
  // Warna tiap jenis mengikuti warna tongnya
  const CLASS_PALETTE = {
    clothes:    { hex: '#a87b52', fill: '#a87b52', hover: '#8f673f', group: 'Tekstil' },
    glass:      { hex: '#f6cf73', fill: '#f6cf73', hover: '#ecbd52', group: 'Daur Ulang' },
    plastic:    { hex: '#f0b43c', fill: '#f0b43c', hover: '#d99c1f', group: 'Daur Ulang' },
    shoes:      { hex: '#c9a27e', fill: '#c9a27e', hover: '#b48a64', group: 'Alas Kaki' },
    cardboard:  { hex: '#2f78c4', fill: '#2f78c4', hover: '#2466ab', group: 'Daur Ulang' },
    paper:      { hex: '#7fa6d6', fill: '#7fa6d6', hover: '#6592c9', group: 'Daur Ulang' },
    metal:      { hex: '#c98f1a', fill: '#c98f1a', hover: '#ad7a12', group: 'Daur Ulang' },
    battery:    { hex: '#d9503f', fill: '#d9503f', hover: '#bf4233', group: 'B3 Berbahaya' },
    biological: { hex: '#1f7a4f', fill: '#1f7a4f', hover: '#196441', group: 'Organik' },
    trash:      { hex: '#7a858c', fill: '#7a858c', hover: '#667077', group: 'Residu' }
  };

  const FONT_UI = "'Plus Jakarta Sans', sans-serif";
  const INK_LEGEND = '#3e4541';
  const INK_AXIS = '#6b726d';
  const INK_VALUE = '#121614';
  const GRID_LINE = 'rgba(18, 22, 20, 0.07)';
  const AXIS_BORDER = 'rgba(18, 22, 20, 0.2)';
  const TOOLTIP_BG = '#121614';
  const TOOLTIP_BORDER = '#121614';

  let trainingChartInstance = null;
  let perClassChartInstance = null;
  let distChartInstance = null;
  let weightChartInstance = null;

  const activeObservers = new Map();

  function fmtPct(v) {
    return `${(v * 100).toFixed(2)}%`;
  }

  function fmtNum(n) {
    return new Intl.NumberFormat('id-ID').format(n);
  }

  function makeVerticalGradient(ctx, topColor, bottomColor, height = 320) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    return grad;
  }

  function isCompactViewport() {
    return window.innerWidth <= 640;
  }

  function createSpacedLegendLabels() {
    const compact = isCompactViewport();
    return {
      usePointStyle: true,
      pointStyle: 'rectRounded',
      boxWidth: compact ? 9 : 11,
      boxHeight: compact ? 9 : 11,
      padding: compact ? 14 : 26,
      color: INK_LEGEND,
      font: { family: FONT_UI, size: compact ? 11 : 12.5, weight: '600' },
      generateLabels(chart) {
        const items = Chart.defaults.plugins.legend.labels.generateLabels(chart);
        return items.map((item) => ({
          ...item,
          text: `  ${item.text}`
        }));
      }
    };
  }

  function createStaggeredBarAnimation(stepDelay = 52, datasetDelay = 110) {
    if (prefersReducedMotion) {
      return { duration: 0 };
    }
    let initialDone = false;
    return {
      duration: 880,
      easing: 'easeOutQuart',
      delay(ctx) {
        if (initialDone || ctx.type !== 'data' || ctx.mode !== 'default') {
          return 0;
        }
        return ctx.dataIndex * stepDelay + ctx.datasetIndex * datasetDelay;
      },
      onComplete(anim) {
        initialDone = true;
        const chartRef = (anim && anim.chart) || this;
        if (chartRef) {
          chartRef.$sheenReady = true;
        }
      }
    };
  }

  function createDiagonalStripeTile() {
    const size = 28;
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    // Subtle low-glare diagonal brushed-gold highlight & shadow stripes
    tctx.strokeStyle = 'rgba(255, 246, 222, 0.17)';
    tctx.lineWidth = 5;
    for (let o = -size; o <= size * 2; o += size) {
      tctx.beginPath();
      tctx.moveTo(o, size);
      tctx.lineTo(o + size, 0);
      tctx.stroke();
    }

    tctx.strokeStyle = 'rgba(18, 13, 6, 0.14)';
    tctx.lineWidth = 4;
    for (let o = -size + 12; o <= size * 2 + 12; o += size) {
      tctx.beginPath();
      tctx.moveTo(o, size);
      tctx.lineTo(o + size, 0);
      tctx.stroke();
    }
    return tile;
  }

  function createBarSheenPlugin() {
    return { id: 'tanpaKilauBatang' };
    const stripeTile = typeof document !== 'undefined' ? createDiagonalStripeTile() : null;

    return {
      id: 'barSheenSweep',
      afterInit(chart) {
        chart.$sheenReady = prefersReducedMotion;
        chart.$sheenPhase = 0;
        chart.$flowPx = 0;
        chart.$sheenRaf = null;
        if (prefersReducedMotion) return;

        let lastTs = performance.now();
        const loop = (now) => {
          if (chart.$destroyed) return;
          const dt = Math.min((now - lastTs) / 1000, 0.05);
          lastTs = now;

          if (chart.$sheenReady && !document.hidden) {
            chart.$sheenPhase = (chart.$sheenPhase + dt * 0.30) % 1;
            chart.$flowPx = (chart.$flowPx + dt * 20) % 28;
            chart.draw();
          }
          chart.$sheenRaf = requestAnimationFrame(loop);
        };
        chart.$sheenRaf = requestAnimationFrame(loop);
      },
      afterDatasetsDraw(chart) {
        if (prefersReducedMotion || !chart.$sheenReady) return;
        const { ctx, chartArea } = chart;
        if (!chartArea) return;

        const isHorizontal = chart.options?.indexAxis === 'y';
        const phase = chart.$sheenPhase || 0;
        const flowPx = chart.$flowPx || 0;
        const sweepT = phase < 0.66 ? phase / 0.66 : -1;

        const areaW = chartArea.right - chartArea.left;
        const areaH = chartArea.bottom - chartArea.top;
        const bandPosX = chartArea.left - 110 + (areaW + 220) * sweepT;
        const bandPosY = chartArea.top - 90 + (areaH + 180) * sweepT;
        const pattern = stripeTile ? ctx.createPattern(stripeTile, 'repeat') : null;

        ctx.save();
        // Strictly clip inside chartArea so nothing EVER crosses below the X-axis
        ctx.beginPath();
        ctx.rect(
          chartArea.left,
          chartArea.top,
          chartArea.right - chartArea.left,
          chartArea.bottom - chartArea.top
        );
        ctx.clip();

        for (let dsIdx = 0; dsIdx < chart.data.datasets.length; dsIdx++) {
          if (!chart.isDatasetVisible(dsIdx)) continue;
          const meta = chart.getDatasetMeta(dsIdx);
          if (!meta || meta.type !== 'bar') continue;

          for (let i = 0; i < meta.data.length; i++) {
            const bar = meta.data[i];
            if (!bar) continue;
            const props = bar.getProps(['x', 'y', 'base', 'width', 'height'], true);

            let rawLeft, rawTop, rawRight, rawBottom;
            if (isHorizontal) {
              rawLeft = Math.min(props.x, props.base);
              rawRight = Math.max(props.x, props.base);
              rawTop = props.y - props.height / 2;
              rawBottom = props.y + props.height / 2;
            } else {
              rawLeft = props.x - props.width / 2;
              rawRight = props.x + props.width / 2;
              rawTop = Math.min(props.y, props.base);
              rawBottom = Math.max(props.y, props.base);
            }

            const left = Math.max(rawLeft, chartArea.left);
            const right = Math.min(rawRight, chartArea.right);
            const top = Math.max(rawTop, chartArea.top);
            const bottom = Math.min(rawBottom, chartArea.bottom);
            const w = right - left;
            const h = bottom - top;

            if (w <= 1 || h <= 1) continue;

            ctx.save();
            ctx.beginPath();
            const r = Math.min(6, w / 2, h / 2);
            if (typeof ctx.roundRect === 'function') {
              const radii = isHorizontal ? [2, r, r, 2] : [r, r, 0, 0];
              ctx.roundRect(left, top, w, h, radii);
            } else {
              ctx.rect(left, top, w, h);
            }
            ctx.clip();

            // 1. Continuous flowing brushed-gold diagonal stripes inside the bar
            if (pattern) {
              ctx.save();
              if (isHorizontal) {
                ctx.translate(flowPx, 0);
                ctx.fillStyle = pattern;
                ctx.fillRect(left - 28, top, w + 56, h);
              } else {
                ctx.translate(0, -flowPx);
                ctx.fillStyle = pattern;
                ctx.fillRect(left, top - 28, w, h + 56);
              }
              ctx.restore();
            }

            // 2. Traveling champagne-gold light wave sweeping across the bars
            if (sweepT >= 0) {
              const dist = isHorizontal
                ? Math.abs(top + h / 2 - bandPosY)
                : Math.abs(left + w / 2 - bandPosX);

              if (dist <= 160) {
                const grad = isHorizontal
                  ? ctx.createLinearGradient(left, bandPosY - 75, left, bandPosY + 75)
                  : ctx.createLinearGradient(bandPosX - 95, top, bandPosX + 95, top + h * 0.35);

                grad.addColorStop(0, 'rgba(255, 246, 222, 0)');
                grad.addColorStop(0.5, 'rgba(255, 246, 222, 0.34)');
                grad.addColorStop(1, 'rgba(255, 246, 222, 0)');

                ctx.fillStyle = grad;
                ctx.fillRect(left, top, w, h);
              }
            }

            ctx.restore();
          }
        }
        ctx.restore();
      },
      beforeDestroy(chart) {
        chart.$destroyed = true;
        if (chart.$sheenRaf) {
          cancelAnimationFrame(chart.$sheenRaf);
          chart.$sheenRaf = null;
        }
      }
    };
  }

  function createLineFlowPlugin() {
    return { id: 'tanpaJejakGaris' };
    return {
      id: 'lineFlowPulse',
      afterInit(chart) {
        chart.$lineReady = false;
        chart.$linePhase = 0;
        chart.$lineRaf = null;
        if (prefersReducedMotion) return;

        // Start flowing beads gently after the initial line draw settles
        chart.$lineDelayTimer = window.setTimeout(() => {
          chart.$lineReady = true;
        }, 1450);

        let lastTs = performance.now();
        const loop = (now) => {
          if (chart.$destroyed) return;
          const dt = Math.min((now - lastTs) / 1000, 0.05);
          lastTs = now;

          if (chart.$lineReady && !document.hidden) {
            chart.$linePhase = (chart.$linePhase + dt * 0.24) % 1;
            chart.draw();
          }
          chart.$lineRaf = requestAnimationFrame(loop);
        };
        chart.$lineRaf = requestAnimationFrame(loop);
      },
      afterDatasetsDraw(chart) {
        if (prefersReducedMotion || !chart.$lineReady) return;
        const { ctx, chartArea } = chart;
        if (!chartArea) return;

        const basePhase = chart.$linePhase || 0;
        const targetDatasets = [
          { idx: 0, offset: 0, color: [248, 229, 178] },
          { idx: 2, offset: 0.33, color: [218, 178, 98] },
          { idx: 3, offset: 0.66, color: [168, 132, 62] }
        ];

        ctx.save();
        ctx.beginPath();
        ctx.rect(
          chartArea.left,
          chartArea.top,
          chartArea.right - chartArea.left,
          chartArea.bottom - chartArea.top
        );
        ctx.clip();

        targetDatasets.forEach(({ idx, offset, color }) => {
          if (!chart.isDatasetVisible(idx)) return;
          const meta = chart.getDatasetMeta(idx);
          if (!meta || !meta.data || meta.data.length < 2) return;

          const pts = meta.data.map((el) => el.getProps(['x', 'y'], true));
          const maxSeg = pts.length - 1;
          const t = (basePhase + offset) % 1;
          const exactPos = t * maxSeg;

          // Draw a short glowing trail along the curve behind the leading pulse
          const trailSteps = 10;
          const [r, g, b] = color;
          for (let s = trailSteps; s >= 0; s--) {
            const pPos = exactPos - s * 0.16;
            if (pPos < 0 || pPos > maxSeg) continue;
            const i0 = Math.floor(pPos);
            const i1 = Math.min(maxSeg, i0 + 1);
            const frac = pPos - i0;
            const x = pts[i0].x + (pts[i1].x - pts[i0].x) * frac;
            const y = pts[i0].y + (pts[i1].y - pts[i0].y) * frac;

            const ratio = 1 - s / trailSteps;
            const radius = s === 0 ? 4.2 : 1.5 + ratio * 2.2;
            const alpha = s === 0 ? 0.92 : ratio * 0.45;

            if (s === 0) {
              const halo = ctx.createRadialGradient(x, y, 0, x, y, 12);
              halo.addColorStop(0, `rgba(255, 246, 222, ${alpha})`);
              halo.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.45)`);
              halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
              ctx.fillStyle = halo;
              ctx.beginPath();
              ctx.arc(x, y, 12, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = s === 0
              ? `rgba(255, 248, 230, ${alpha})`
              : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        ctx.restore();
      },
      beforeDestroy(chart) {
        chart.$destroyed = true;
        if (chart.$lineDelayTimer) {
          window.clearTimeout(chart.$lineDelayTimer);
          chart.$lineDelayTimer = null;
        }
        if (chart.$lineRaf) {
          cancelAnimationFrame(chart.$lineRaf);
          chart.$lineRaf = null;
        }
      }
    };
  }

  function observeChartReveal(canvasId, renderFn) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    if (activeObservers.has(canvasId)) {
      activeObservers.get(canvasId).disconnect();
      activeObservers.delete(canvasId);
    }

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      renderFn();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      renderFn();
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          activeObservers.delete(canvasId);
          renderFn();
        }
      },
      { threshold: 0.14 }
    );
    activeObservers.set(canvasId, obs);
    obs.observe(canvas);
  }

  function cancelPendingReveal(canvasId) {
    if (activeObservers.has(canvasId)) {
      activeObservers.get(canvasId).disconnect();
      activeObservers.delete(canvasId);
    }
  }

  /* ------------------------------------------------------------------
     Dataset Bar Charts (Dashboard & Dataset Page)
     Modes: 'total' | 'train' | 'val' | 'test' | 'stacked'
     ------------------------------------------------------------------ */

  function renderDatasetDistributionChart(metrics, mode = 'total') {
    cancelPendingReveal('dataset-dist-chart');
    const canvas = document.getElementById('dataset-dist-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (distChartInstance) {
      distChartInstance.destroy();
    }

    const sortedClasses = Object.entries(metrics.dataset.per_class)
      .sort((a, b) => b[1] - a[1])
      .map(([cls]) => cls);

    const labels = sortedClasses.map((c) => CLASS_SHORT_ID[c] || c);
    const ctx = canvas.getContext('2d');
    const compact = isCompactViewport();
    const barMax = compact ? 22 : 38;

    if (mode === 'stacked') {
      const trainVals = sortedClasses.map((c) => metrics.dataset.split_per_class.train[c]);
      const valVals = sortedClasses.map((c) => metrics.dataset.split_per_class.val[c]);
      const testVals = sortedClasses.map((c) => metrics.dataset.split_per_class.test[c]);

      distChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Data Latih (70%)',
              data: trainVals,
              backgroundColor: TIER_GOLD.deep,
              hoverBackgroundColor: TIER_GOLD.deepHover,
              borderColor: TIER_GOLD.deep,
              borderWidth: 1,
              borderRadius: 4,
              maxBarThickness: barMax
            },
            {
              label: 'Validasi (15%)',
              data: valVals,
              backgroundColor: TIER_GOLD.mid,
              hoverBackgroundColor: TIER_GOLD.midHover,
              borderColor: TIER_GOLD.mid,
              borderWidth: 1,
              borderRadius: 4,
              maxBarThickness: barMax
            },
            {
              label: 'Data Uji (15%)',
              data: testVals,
              backgroundColor: TIER_GOLD.light,
              hoverBackgroundColor: TIER_GOLD.lightHover,
              borderColor: TIER_GOLD.light,
              borderWidth: 1,
              borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 2, bottomRight: 2 },
              maxBarThickness: barMax
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: createStaggeredBarAnimation(48, 120),
          layout: { padding: { top: 8, bottom: 4 } },
          plugins: {
            legend: {
              position: 'bottom',
              labels: createSpacedLegendLabels()
            },
            tooltip: {
              backgroundColor: TOOLTIP_BG,
              titleColor: '#efeae0',
              bodyColor: '#d8d0c2',
              borderColor: TOOLTIP_BORDER,
              borderWidth: 1,
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: (item) => `${item.dataset.label}: ${fmtNum(item.parsed.y)} gambar`
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              grid: { display: false },
              border: { color: AXIS_BORDER },
              ticks: {
                color: INK_LEGEND,
                autoSkip: false,
                maxRotation: compact ? 42 : 0,
                minRotation: compact ? 35 : 0,
                padding: compact ? 6 : 10,
                font: { family: FONT_UI, size: compact ? 10 : 12, weight: '600' }
              }
            },
            y: {
              stacked: true,
              beginAtZero: true,
              border: { display: false },
              grid: {
                color: GRID_LINE,
                tickLength: 0
              },
              ticks: {
                color: INK_AXIS,
                padding: 8,
                font: { family: FONT_UI, size: 11 }
              }
            }
          }
        },
        plugins: [createBarSheenPlugin()]
      });
      return;
    }

    const modeMap = {
      total: { data: metrics.dataset.per_class, label: 'Total Citra' },
      train: { data: metrics.dataset.split_per_class.train, label: 'Data Latih (70%)' },
      val:   { data: metrics.dataset.split_per_class.val, label: 'Data Validasi (15%)' },
      test:  { data: metrics.dataset.split_per_class.test, label: 'Data Uji (15%)' }
    };

    const cfg = modeMap[mode] || modeMap.total;
    const values = sortedClasses.map((c) => cfg.data[c]);
    const totalSum = values.reduce((acc, v) => acc + v, 0) || 1;
    const maxVal = Math.max(...values);

    const bgColors = sortedClasses.map((cls) => (CLASS_PALETTE[cls] || CLASS_PALETTE.cardboard).fill);
    const borderColors = sortedClasses.map((cls) => (CLASS_PALETTE[cls] || CLASS_PALETTE.cardboard).hex);
    const hoverColors = sortedClasses.map((cls) => (CLASS_PALETTE[cls] || CLASS_PALETTE.cardboard).hover);

    const barTopLabels = {
      id: 'barTopLabels',
      afterDatasetsDraw(chart) {
        const { ctx: c } = chart;
        const meta = chart.getDatasetMeta(0);
        c.save();
        c.font = compact ? `600 9.5px ${FONT_UI}` : `600 11px ${FONT_UI}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        meta.data.forEach((bar, idx) => {
          const props = bar.getProps(['x', 'y', 'base'], true);
          if (Math.abs(props.base - props.y) < 4) return;
          c.fillStyle = INK_VALUE;
          c.fillText(fmtNum(values[idx]), props.x, props.y - 5);
        });
        c.restore();
      }
    };

    distChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: cfg.label,
            data: values,
            backgroundColor: bgColors,
            borderColor: borderColors,
            borderWidth: 1,
            borderSkipped: 'bottom',
            borderRadius: { topLeft: 6, topRight: 6, bottomLeft: 2, bottomRight: 2 },
            hoverBackgroundColor: hoverColors,
            maxBarThickness: barMax
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: createStaggeredBarAnimation(55, 0),
        layout: { padding: { top: 24, right: 6, left: 2, bottom: 0 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: TOOLTIP_BG,
            titleColor: '#efeae0',
            bodyColor: '#d8d0c2',
            borderColor: TOOLTIP_BORDER,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              title: (items) => {
                const cls = sortedClasses[items[0].dataIndex];
                const group = CLASS_PALETTE[cls]?.group || '';
                return `${items[0].label} · ${group}`;
              },
              label: (item) => {
                const val = item.parsed.y;
                const pct = ((val / totalSum) * 100).toFixed(1);
                return `${cfg.label}: ${fmtNum(val)} gambar (${pct}%)`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: AXIS_BORDER },
            ticks: {
              color: INK_LEGEND,
              autoSkip: false,
              maxRotation: compact ? 42 : 0,
              minRotation: compact ? 35 : 0,
              padding: compact ? 5 : 8,
              font: { family: FONT_UI, size: compact ? 10 : 12, weight: '600' }
            }
          },
          y: {
            beginAtZero: true,
            suggestedMax: Math.ceil(maxVal * 1.15),
            border: { display: false },
            grid: {
              color: GRID_LINE,
              tickLength: 0
            },
            ticks: {
              color: INK_AXIS,
              maxTicksLimit: 5,
              padding: 8,
              font: { family: FONT_UI, size: 11 }
            }
          }
        }
      },
      plugins: [createBarSheenPlugin(), barTopLabels]
    });
  }

  /* ------------------------------------------------------------------
     Class Weight Horizontal Bar Chart (Dataset Page)
     Includes 1.0x reference line for balanced class weight comparison
     ------------------------------------------------------------------ */

  function renderClassWeightChart(metrics) {
    cancelPendingReveal('class-weight-chart');
    const canvas = document.getElementById('class-weight-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (weightChartInstance) {
      weightChartInstance.destroy();
    }

    const entries = Object.entries(metrics.training.class_weight)
      .sort((a, b) => b[1] - a[1]);
    const labels = entries.map(([cls]) => CLASS_SHORT_ID[cls] || cls);
    const values = entries.map(([, w]) => +w.toFixed(2));
    const ctx = canvas.getContext('2d');

    const bgColors = entries.map(([cls]) => (CLASS_PALETTE[cls] || CLASS_PALETTE.cardboard).fill);
    const hoverColors = entries.map(([cls]) => (CLASS_PALETTE[cls] || CLASS_PALETTE.cardboard).hover);

    const refLinePlugin = {
      id: 'weightRefLine',
      afterDatasetsDraw(chart) {
        const { ctx: c, chartArea, scales } = chart;
        const xScale = scales.x;
        const refX = xScale.getPixelForValue(1.0);
        c.save();
        c.strokeStyle = 'rgba(18, 22, 20, 0.35)';
        c.lineWidth = 1.2;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(refX, chartArea.top);
        c.lineTo(refX, chartArea.bottom);
        c.stroke();
        c.setLineDash([]);

        c.fillStyle = '#565d58';
        c.font = `600 10.5px ${FONT_UI}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText('1.0×', refX, chartArea.top - 5);

        const meta = chart.getDatasetMeta(0);
        c.fillStyle = INK_VALUE;
        c.font = `600 11px ${FONT_UI}`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        meta.data.forEach((bar, idx) => {
          const props = bar.getProps(['x', 'y', 'base'], true);
          if (Math.abs(props.x - props.base) < 4) return;
          c.fillText(`${values[idx].toFixed(2)}×`, props.x + 8, props.y);
        });
        c.restore();
      }
    };

    weightChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Class Weight',
            data: values,
            backgroundColor: bgColors,
            borderColor: bgColors,
            hoverBackgroundColor: hoverColors,
            borderWidth: 1,
            borderSkipped: 'left',
            borderRadius: { topRight: 6, bottomRight: 6, topLeft: 2, bottomLeft: 2 },
            barThickness: 22
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: createStaggeredBarAnimation(60, 0),
        layout: { padding: { top: 20, right: 48, left: 4, bottom: 0 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: TOOLTIP_BG,
            titleColor: '#efeae0',
            bodyColor: '#d8d0c2',
            borderColor: TOOLTIP_BORDER,
            borderWidth: 1,
            padding: 11,
            cornerRadius: 10,
            callbacks: {
              label: (item) => `Bobot kelas: ${item.parsed.x.toFixed(2)}×`
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            suggestedMax: 3.0,
            border: { display: false },
            grid: { color: GRID_LINE },
            ticks: {
              color: INK_AXIS,
              font: { family: FONT_UI, size: 11 },
              callback: (v) => `${v}×`
            }
          },
          y: {
            grid: { display: false },
            border: { color: AXIS_BORDER },
            ticks: {
              color: INK_LEGEND,
              font: { family: FONT_UI, size: 12, weight: '600' }
            }
          }
        }
      },
      plugins: [createBarSheenPlugin(), refLinePlugin]
    });
  }

  function renderDatasetTable(metrics) {
    const tbody = document.getElementById('dataset-table-tbody');
    if (!tbody) return;

    const totalAll = metrics.dataset.cleaning.final_images;
    const sorted = Object.entries(metrics.dataset.per_class)
      .sort((a, b) => b[1] - a[1]);

    tbody.innerHTML = sorted.map(([cls, total], idx) => {
      const tr = metrics.dataset.split_per_class.train[cls];
      const va = metrics.dataset.split_per_class.val[cls];
      const te = metrics.dataset.split_per_class.test[cls];
      const pct = ((total / totalAll) * 100).toFixed(1);
      const cw = metrics.training.class_weight[cls].toFixed(2);
      const nameId = CLASS_SHORT_ID[cls] || cls;
      const swatch = CLASS_PALETTE[cls]?.hex || TIER_GOLD.mid;

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>
            <span class="swatch" style="display:inline-block;vertical-align:middle;margin-right:0.5rem;background:${swatch};"></span>
            <strong>${nameId}</strong> <span class="mono" style="color:var(--ink-muted);font-size:0.78rem;">(${cls})</span>
          </td>
          <td class="num">${fmtNum(tr)}</td>
          <td class="num">${fmtNum(va)}</td>
          <td class="num">${fmtNum(te)}</td>
          <td class="num"><strong>${fmtNum(total)}</strong></td>
          <td class="num">${pct}%</td>
          <td class="num">${cw}&times;</td>
        </tr>
      `;
    }).join('');
  }

  function initDatasetExplorer(metrics) {
    const elTotal = document.getElementById('ds-total');
    const elClasses = document.getElementById('ds-classes');
    const elTrain = document.getElementById('ds-train');
    const elValTest = document.getElementById('ds-valtest');

    if (elTotal) elTotal.textContent = fmtNum(metrics.dataset.cleaning.final_images);
    if (elClasses) elClasses.textContent = `${metrics.class_names.length} Kelas`;
    if (elTrain) elTrain.textContent = fmtNum(metrics.dataset.split.train);
    if (elValTest) elValTest.textContent = `${fmtNum(metrics.dataset.split.val)} + ${fmtNum(metrics.dataset.split.test)}`;

    observeChartReveal('dataset-dist-chart', () => renderDatasetDistributionChart(metrics, 'total'));
    observeChartReveal('class-weight-chart', () => renderClassWeightChart(metrics));
    renderDatasetTable(metrics);

    document.querySelectorAll('[data-dist-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-dist-mode]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderDatasetDistributionChart(metrics, btn.dataset.distMode);
      });
    });
  }

  /* ------------------------------------------------------------------
     Model Evaluation Dashboard (evaluasi.html)
     ------------------------------------------------------------------ */

  function renderHeroStats(metrics) {
    const best = metrics.models.ensemble;
    const elAcc = document.getElementById('stat-best-acc');
    const elF1 = document.getElementById('stat-best-f1');
    const elDataset = document.getElementById('stat-dataset-size');

    if (elAcc) elAcc.textContent = fmtPct(best.accuracy);
    if (elF1) elF1.textContent = fmtPct(best.f1_macro);
    if (elDataset) elDataset.textContent = fmtNum(metrics.dataset.cleaning.final_images);
  }

  function renderScenariosTable(metrics) {
    const tbody = document.getElementById('scenarios-tbody');
    if (!tbody) return;

    tbody.innerHTML = metrics.scenarios.map((sc) => {
      const isBest = sc.id === metrics.best_scenario;
      const webTag = sc.in_web
        ? '<span class="bin-badge bin-organik">Aktif di Web</span>'
        : '<span style="color:var(--ink-muted);font-size:0.8rem;">Eksperimen</span>';

      return `
        <tr class="${isBest ? 'is-best' : ''}">
          <td class="num">${sc.no}</td>
          <td>
            <strong style="display:block;">${sc.name}${isBest ? '<span class="tag-best">Terbaik</span>' : ''}</strong>
            <span style="font-size:0.78rem;color:var(--ink-muted);">${sc.desc}</span>
          </td>
          <td class="num">${fmtPct(sc.val_f1_macro)}</td>
          <td class="num"><strong>${fmtPct(sc.accuracy)}</strong></td>
          <td class="num">${fmtPct(sc.precision_macro)}</td>
          <td class="num">${fmtPct(sc.recall_macro)}</td>
          <td class="num"><strong>${fmtPct(sc.f1_macro)}</strong></td>
          <td>${webTag}</td>
        </tr>
      `;
    }).join('');
  }

  function renderTrainingChart(metrics, metricType = 'accuracy') {
    cancelPendingReveal('training-chart');
    const canvas = document.getElementById('training-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (trainingChartInstance) {
      trainingChartInstance.destroy();
    }

    const effHist = metrics.models.efficientnetb0.history;
    const mobHist = metrics.models.mobilenetv2.history;
    const cnnHist = metrics.extra_histories.cnn_scratch;

    const epochs = effHist.accuracy.map((_, idx) => `E${idx + 1}`);
    const isAcc = metricType === 'accuracy';

    const effVal = isAcc ? effHist.val_accuracy.map((v) => +(v * 100).toFixed(2)) : effHist.val_loss.map((v) => +v.toFixed(3));
    const mobVal = isAcc ? mobHist.val_accuracy.map((v) => +(v * 100).toFixed(2)) : mobHist.val_loss.map((v) => +v.toFixed(3));
    const cnnVal = isAcc ? cnnHist.val_accuracy.map((v) => +(v * 100).toFixed(2)) : cnnHist.val_loss.map((v) => +v.toFixed(3));
    const effTrain = isAcc ? effHist.accuracy.map((v) => +(v * 100).toFixed(2)) : effHist.loss.map((v) => +v.toFixed(3));

    const ctx = canvas.getContext('2d');
    const effAreaGrad = makeVerticalGradient(ctx, 'rgba(240, 180, 60, 0.16)', 'rgba(240, 180, 60, 0.0)', 300);

    const fineTuneMarker = {
      id: 'fineTuneMarker',
      afterDatasetsDraw(chart) {
        const { ctx: c, chartArea, scales } = chart;
        const x10 = scales.x.getPixelForValue(9);
        const x11 = scales.x.getPixelForValue(10);
        const midX = (x10 + x11) / 2;
        c.save();
        c.strokeStyle = 'rgba(223, 196, 132, 0.42)';
        c.lineWidth = 1.2;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(midX, chartArea.top);
        c.lineTo(midX, chartArea.bottom);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#565d58';
        c.font = `600 10.5px ${FONT_UI}`;
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText('Fine-Tuning →', midX + 6, chartArea.top + 6);
        c.restore();
      }
    };

    const previousY = (ctxArg) => {
      if (ctxArg.index === 0) {
        return ctxArg.chart.scales.y.getPixelForValue(isAcc ? 20 : 0);
      }
      const prevPoint = ctxArg.chart.getDatasetMeta(ctxArg.datasetIndex).data[ctxArg.index - 1];
      return prevPoint ? prevPoint.getProps(['y'], true).y : ctxArg.chart.scales.y.getPixelForValue(0);
    };

    const lineAnimations = prefersReducedMotion
      ? false
      : {
          x: {
            type: 'number',
            easing: 'easeOutCubic',
            duration: 240,
            from: NaN,
            delay(ctxArg) {
              if (ctxArg.type !== 'data' || ctxArg.xStarted) return 0;
              ctxArg.xStarted = true;
              return ctxArg.index * 36 + ctxArg.datasetIndex * 110;
            }
          },
          y: {
            type: 'number',
            easing: 'easeOutCubic',
            duration: 240,
            from: previousY,
            delay(ctxArg) {
              if (ctxArg.type !== 'data' || ctxArg.yStarted) return 0;
              ctxArg.yStarted = true;
              return ctxArg.index * 36 + ctxArg.datasetIndex * 110;
            }
          }
        };

    trainingChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: epochs,
        datasets: [
          {
            label: 'EfficientNetB0 (Val)',
            data: effVal,
            borderColor: TIER_GOLD.light,
            backgroundColor: effAreaGrad,
            fill: true,
            borderWidth: 2.5,
            tension: 0.34,
            pointRadius: 2.8,
            pointHoverRadius: 5.5,
            pointBackgroundColor: TIER_GOLD.light
          },
          {
            label: 'EfficientNetB0 (Train)',
            data: effTrain,
            borderColor: '#9e8d71',
            borderDash: [5, 5],
            borderWidth: 1.9,
            tension: 0.34,
            pointRadius: 0,
            pointHoverRadius: 4
          },
          {
            label: 'MobileNetV2 (Val)',
            data: mobVal,
            borderColor: TIER_GOLD.mid,
            borderWidth: 2.3,
            tension: 0.34,
            pointRadius: 2.4,
            pointHoverRadius: 5,
            pointBackgroundColor: TIER_GOLD.mid
          },
          {
            label: 'CNN dari nol (Val)',
            data: cnnVal,
            borderColor: TIER_GOLD.deep,
            borderWidth: 2.1,
            tension: 0.34,
            pointRadius: 2.2,
            pointHoverRadius: 5,
            pointBackgroundColor: TIER_GOLD.deep
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animations: lineAnimations,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: createSpacedLegendLabels()
          },
          tooltip: {
            backgroundColor: TOOLTIP_BG,
            titleColor: '#efeae0',
            bodyColor: '#d8d0c2',
            borderColor: TOOLTIP_BORDER,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              title: (items) => {
                const idx = items[0].dataIndex;
                return `Epoch ${idx + 1} — ${idx < 10 ? 'Tahap 1 (Frozen Base)' : 'Tahap 2 (Fine-Tuning)'}`;
              },
              label: (item) => `${item.dataset.label}: ${item.parsed.y}${isAcc ? '%' : ''}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: AXIS_BORDER },
            ticks: {
              color: INK_AXIS,
              padding: 8,
              font: { family: FONT_UI, size: 11 }
            }
          },
          y: {
            border: { display: false },
            grid: { color: GRID_LINE },
            ticks: {
              color: INK_AXIS,
              padding: 8,
              font: { family: FONT_UI, size: 11 },
              callback: (v) => (isAcc ? `${v}%` : v)
            },
            suggestedMin: isAcc ? 15 : 0,
            suggestedMax: isAcc ? 100 : undefined
          }
        }
      },
      plugins: [fineTuneMarker, createLineFlowPlugin()]
    });
  }

  function renderPerClassChart(metrics) {
    cancelPendingReveal('per-class-chart');
    const canvas = document.getElementById('per-class-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (perClassChartInstance) {
      perClassChartInstance.destroy();
    }

    const classes = metrics.class_names;
    const labels = classes.map((c) => CLASS_SHORT_ID[c] || c);

    const mobF1 = classes.map((c) => +(metrics.models.mobilenetv2.per_class[c].f1 * 100).toFixed(2));
    const effF1 = classes.map((c) => +(metrics.models.efficientnetb0.per_class[c].f1 * 100).toFixed(2));
    const ensF1 = classes.map((c) => +(metrics.models.ensemble.per_class[c].f1 * 100).toFixed(2));

    const ctx = canvas.getContext('2d');
    const compact = isCompactViewport();

    perClassChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'MobileNetV2',
            data: mobF1,
            backgroundColor: TIER_GOLD.deep,
            borderColor: TIER_GOLD.deep,
            hoverBackgroundColor: TIER_GOLD.deepHover,
            borderWidth: 1,
            borderRadius: { topLeft: 5, topRight: 5, bottomLeft: 2, bottomRight: 2 },
            barPercentage: 0.84,
            categoryPercentage: 0.72
          },
          {
            label: 'EfficientNetB0',
            data: effF1,
            backgroundColor: TIER_GOLD.mid,
            borderColor: TIER_GOLD.mid,
            hoverBackgroundColor: TIER_GOLD.midHover,
            borderWidth: 1,
            borderRadius: { topLeft: 5, topRight: 5, bottomLeft: 2, bottomRight: 2 },
            barPercentage: 0.84,
            categoryPercentage: 0.72
          },
          {
            label: 'Ensemble',
            data: ensF1,
            backgroundColor: TIER_GOLD.light,
            borderColor: TIER_GOLD.light,
            hoverBackgroundColor: TIER_GOLD.lightHover,
            borderWidth: 1,
            borderRadius: { topLeft: 5, topRight: 5, bottomLeft: 2, bottomRight: 2 },
            barPercentage: 0.84,
            categoryPercentage: 0.72
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: createStaggeredBarAnimation(48, 95),
        layout: { padding: { top: 8, bottom: 4 } },
        plugins: {
          legend: {
            position: 'bottom',
            labels: createSpacedLegendLabels()
          },
          tooltip: {
            backgroundColor: TOOLTIP_BG,
            titleColor: '#efeae0',
            bodyColor: '#d8d0c2',
            borderColor: TOOLTIP_BORDER,
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              label: (item) => `${item.dataset.label}: F1 ${item.parsed.y}%`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: AXIS_BORDER },
            ticks: {
              color: INK_LEGEND,
              autoSkip: false,
              maxRotation: compact ? 42 : 0,
              minRotation: compact ? 35 : 0,
              padding: compact ? 6 : 10,
              font: { family: FONT_UI, size: compact ? 10 : 12, weight: '600' }
            }
          },
          y: {
            min: 75,
            max: 100,
            border: { display: false },
            grid: { color: GRID_LINE },
            ticks: {
              color: INK_AXIS,
              padding: 8,
              font: { family: FONT_UI, size: 11 },
              callback: (v) => `${v}%`
            }
          }
        }
      },
      plugins: [createBarSheenPlugin()]
    });
  }

  function renderConfusionMatrix(metrics, modelKey = 'ensemble') {
    const container = document.getElementById('cm-table-container');
    const readout = document.getElementById('cm-readout');
    const topConfList = document.getElementById('top-confusions-list');
    if (!container) return;

    const classes = metrics.class_names;
    const matrix = metrics.models[modelKey].confusion;

    let maxDiag = 1;
    let maxOff = 1;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (r === c) maxDiag = Math.max(maxDiag, matrix[r][c]);
        else maxOff = Math.max(maxOff, matrix[r][c]);
      }
    }

    let html = '<table class="cm-table"><thead><tr><th>Asli \\ Pred</th>';
    classes.forEach((cls) => {
      html += `<th title="${cls}">${(CLASS_SHORT_ID[cls] || cls).slice(0, 5)}</th>`;
    });
    html += '</tr></thead><tbody>';

    for (let r = 0; r < matrix.length; r++) {
      const trueLabel = CLASS_SHORT_ID[classes[r]] || classes[r];
      html += `<tr><th class="cm-row-label">${trueLabel}</th>`;
      for (let c = 0; c < matrix[r].length; c++) {
        const val = matrix[r][c];
        const predLabel = CLASS_SHORT_ID[classes[c]] || classes[c];
        let bg = '#f3f4f1';
        let color = '#b4b9b3';

        if (val > 0) {
          if (r === c) {
            const intensity = 0.24 + (val / maxDiag) * 0.64;
            bg = `rgba(31, 122, 79, ${intensity.toFixed(2)})`;
            color = intensity > 0.5 ? '#ffffff' : '#121614';
          } else {
            const intensity = 0.22 + (val / maxOff) * 0.52;
            bg = `rgba(217, 80, 63, ${intensity.toFixed(2)})`;
            color = intensity > 0.5 ? '#ffffff' : '#121614';
          }
        }

        html += `
          <td
            class="cm-cell"
            style="background:${bg};color:${color};"
            data-true="${trueLabel}"
            data-pred="${predLabel}"
            data-val="${val}"
            data-correct="${r === c ? '1' : '0'}"
          >${val}</td>
        `;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    container.innerHTML = html;

    if (readout) {
      readout.textContent = 'Arahkan kursor ke sel matriks untuk melihat detail prediksi.';
    }

    container.querySelectorAll('.cm-cell').forEach((cell) => {
      cell.addEventListener('mouseenter', () => {
        if (!readout) return;
        const t = cell.dataset.true;
        const p = cell.dataset.pred;
        const v = cell.dataset.val;
        const ok = cell.dataset.correct === '1';
        readout.innerHTML = ok
          ? `<span>${v} citra <strong>${t}</strong> diprediksi benar.</span>`
          : `<span>${v} citra <strong>${t}</strong> keliru diprediksi sebagai <strong>${p}</strong>.</span>`;
      });
    });

    if (topConfList) {
      const items = metrics.top_confusions[modelKey] || [];
      topConfList.innerHTML = items.map((item) => `
        <li class="confusion-item">
          <span><strong>${CLASS_SHORT_ID[item.true] || item.true}</strong> &rarr; ${CLASS_SHORT_ID[item.pred] || item.pred}</span>
          <span class="confusion-count">${item.count} foto</span>
        </li>
      `).join('');
    }
  }

  function renderAgreement(metrics) {
    const bar = document.getElementById('agreement-bar');
    const legend = document.getElementById('agreement-legend');
    if (!bar || !legend) return;

    const ag = metrics.agreement;
    const total = ag.both_correct + ag.only_efficientnetb0 + ag.only_mobilenetv2 + ag.both_wrong;

    const segments = [
      { label: 'Keduanya benar', count: ag.both_correct, color: TIER_GOLD.light },
      { label: 'Hanya EfficientNetB0 benar', count: ag.only_efficientnetb0, color: TIER_GOLD.mid },
      { label: 'Hanya MobileNetV2 benar', count: ag.only_mobilenetv2, color: TIER_GOLD.deep },
      { label: 'Keduanya salah', count: ag.both_wrong, color: '#9e4c44' }
    ];

    bar.innerHTML = segments.map((s) => {
      const pct = (s.count / total) * 100;
      return `<div style="width:${pct.toFixed(2)}%;background:${s.color};transition:width 0.75s cubic-bezier(0.22,1,0.36,1);" title="${s.label}: ${s.count} (${pct.toFixed(1)}%)"></div>`;
    }).join('');

    legend.innerHTML = segments.map((s) => {
      const pct = ((s.count / total) * 100).toFixed(1);
      return `
        <div class="agreement-stat">
          <span class="agreement-label"><span class="swatch" style="background:${s.color};"></span>${s.label}</span>
          <strong class="mono">${fmtNum(s.count)} (${pct}%)</strong>
        </div>
      `;
    }).join('');
  }

  function initEvaluationDashboard(metrics) {
    renderHeroStats(metrics);
    renderScenariosTable(metrics);
    observeChartReveal('training-chart', () => renderTrainingChart(metrics, 'accuracy'));
    observeChartReveal('per-class-chart', () => renderPerClassChart(metrics));
    renderConfusionMatrix(metrics, 'ensemble');
    renderAgreement(metrics);

    document.querySelectorAll('[data-train-metric]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-train-metric]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderTrainingChart(metrics, btn.dataset.trainMetric);
      });
    });

    document.querySelectorAll('[data-cm-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-cm-model]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderConfusionMatrix(metrics, btn.dataset.cmModel);
      });
    });
  }

  function renderDatasetDistributionOnReveal(metrics, mode = 'total') {
    observeChartReveal('dataset-dist-chart', () => renderDatasetDistributionChart(metrics, mode));
  }

  window.initEvaluationDashboard = initEvaluationDashboard;
  window.initDatasetExplorer = initDatasetExplorer;
  window.renderDatasetDistributionChart = renderDatasetDistributionChart;
  window.renderDatasetDistributionOnReveal = renderDatasetDistributionOnReveal;
  window.renderModelAgreement = renderAgreement;
})();
