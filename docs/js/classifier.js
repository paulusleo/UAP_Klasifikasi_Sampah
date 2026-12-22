/**
 * High-Performance TensorFlow.js Inference Engine & Real-time XAI CAM Renderer
 *
 * Verified model contract from docs/models/<name>/model.json:
 * - Format: TF.js GraphModel (float16 quantized) -> tf.loadGraphModel()
 * - Input: 'image', float32 [1, 224, 224, 3], RAW RGB [0, 255]
 *   (Rescaling & normalization layers are baked inside both graphs)
 * - Outputs:
 *   - rank-2 [1, 10]       -> Softmax probabilities (Identity:0)
 *   - rank-4 [1, 7, 7, 10] -> Class Activation Map per class (Identity_1:0)
 *
 * Performance optimizations:
 * - Persistent Cache Storage API layer for instant repeat & cross-page model loads
 * - Fast WebGL packing flags without redundant double-execution startup warmup
 * - Reusable offscreen 7x7 canvas for 60fps XAI CAM slider/class switching
 */
(function () {
  'use strict';

  const MODEL_CACHE_NAME = 'pilahsampah-models-v1';

  const MODEL_URLS = {
    mobilenetv2: 'models/mobilenetv2/model.json',
    efficientnetb0: 'models/efficientnetb0/model.json'
  };

  const PREFETCH_URLS = [
    'data/samples.json',
    'models/mobilenetv2/model.json',
    'models/mobilenetv2/group1-shard1of2.bin',
    'models/mobilenetv2/group1-shard2of2.bin',
    'models/efficientnetb0/model.json',
    'models/efficientnetb0/group1-shard1of2.bin',
    'models/efficientnetb0/group1-shard2of2.bin'
  ];

  const IMG_SIZE = 224;
  const CAM_GRID = 7;
  const NUM_CLASSES = 10;

  let backendConfigured = false;
  let camOffscreenCanvas = null;

  async function cachedFetch(input, init) {
    if (typeof window.caches === 'undefined') {
      return window.fetch(input, init);
    }

    const reqUrl = typeof input === 'string' ? input : input?.url;
    if (!reqUrl) {
      return window.fetch(input, init);
    }

    try {
      const cache = await window.caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(reqUrl);
      if (cached) {
        return cached.clone();
      }
      const response = await window.fetch(input, init);
      if (response && response.ok) {
        cache.put(reqUrl, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      return window.fetch(input, init);
    }
  }

  async function prefetchClassifierAssets() {
    if (typeof window.caches === 'undefined') return;
    try {
      const cache = await window.caches.open(MODEL_CACHE_NAME);
      for (const url of PREFETCH_URLS) {
        const hit = await cache.match(url);
        if (!hit) {
          const res = await window.fetch(url, { priority: 'low' }).catch(() => null);
          if (res && res.ok) {
            await cache.put(url, res);
          }
        }
      }
    } catch {
      // Ignore background prefetch errors
    }
  }

  function waitForTf() {
    if (typeof window.tf !== 'undefined') {
      return Promise.resolve(window.tf);
    }
    return new Promise((resolve, reject) => {
      const script = document.getElementById('tfjs-script');
      if (script) {
        script.addEventListener('load', () => resolve(window.tf), { once: true });
        script.addEventListener('error', () => reject(new Error('Gagal memuat TensorFlow.js')), { once: true });
        return;
      }
      const start = performance.now();
      const poll = () => {
        if (typeof window.tf !== 'undefined') {
          resolve(window.tf);
        } else if (performance.now() - start > 20000) {
          reject(new Error('Timeout memuat TensorFlow.js'));
        } else {
          window.setTimeout(poll, 40);
        }
      };
      poll();
    });
  }

  async function ensureFastBackend() {
    await waitForTf();
    if (backendConfigured || typeof tf === 'undefined') return;
    backendConfigured = true;
    try {
      tf.env().set('WEBGL_PACK', true);
      tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 256 * 1024 * 1024);
    } catch {
      // Ignore unsupported env flags
    }
    await tf.ready();
  }

  function resolveOutputNames(model) {
    const outputs = Array.isArray(model.outputs) ? model.outputs : [];
    const probNode = outputs.find((o) => Array.isArray(o.shape) && o.shape.length === 2);
    const camNode = outputs.find((o) => Array.isArray(o.shape) && o.shape.length === 4);
    return [
      probNode ? probNode.name : 'Identity:0',
      camNode ? camNode.name : 'Identity_1:0'
    ];
  }

  class WasteClassifierEngine {
    constructor() {
      this.models = {
        mobilenetv2: null,
        efficientnetb0: null
      };
      this.loadingPromises = {};
    }

    isLoaded(key) {
      if (key === 'ensemble') {
        return Boolean(this.models.mobilenetv2 && this.models.efficientnetb0);
      }
      return Boolean(this.models[key]);
    }

    async loadModel(key, onProgress) {
      if (this.models[key]) return this.models[key];
      if (this.loadingPromises[key]) return this.loadingPromises[key];

      const url = MODEL_URLS[key];
      if (!url) throw new Error(`Model tidak dikenal: ${key}`);

      this.loadingPromises[key] = (async () => {
        await ensureFastBackend();
        const model = await tf.loadGraphModel(url, {
          fetchFunc: cachedFetch,
          onProgress: (fraction) => {
            if (typeof onProgress === 'function') onProgress(key, fraction);
          }
        });

        const outputNames = resolveOutputNames(model);
        this.models[key] = { model, outputNames };
        return this.models[key];
      })();

      try {
        return await this.loadingPromises[key];
      } catch (err) {
        delete this.loadingPromises[key];
        throw err;
      }
    }

    async ensureReady(mode, onProgress) {
      if (mode === 'ensemble') {
        await Promise.all([
          this.loadModel('mobilenetv2', onProgress),
          this.loadModel('efficientnetb0', onProgress)
        ]);
      } else {
        await this.loadModel(mode, onProgress);
      }
    }

    /**
     * Runs a single graph model on a pre-built [1, 224, 224, 3] float32 [0..255] tensor.
     * Returns { probs: Float32Array(10), cam: Float32Array(7*7*10) }
     */
    async runSingle(key, inputTensor) {
      const entry = this.models[key];
      if (!entry) throw new Error(`Model ${key} belum dimuat`);

      const out = entry.model.execute(inputTensor, entry.outputNames);
      const [probTensor, camTensor] = Array.isArray(out) ? out : [out, null];

      const [probs, cam] = await Promise.all([
        probTensor.data(),
        camTensor ? camTensor.data() : Promise.resolve(new Float32Array(CAM_GRID * CAM_GRID * NUM_CLASSES))
      ]);

      probTensor.dispose();
      if (camTensor) camTensor.dispose();

      return {
        probs: Float32Array.from(probs),
        cam: Float32Array.from(cam)
      };
    }

    /**
     * Extracts normalized 7x7 CAM (values in [0, 1]) for a given class index from [7, 7, 10] flat array.
     */
    static extractNormalizedCam(camData, classIdx) {
      const grid = new Float32Array(CAM_GRID * CAM_GRID);
      let maxVal = 0;

      for (let i = 0; i < CAM_GRID * CAM_GRID; i++) {
        const v = Math.max(0, camData[i * NUM_CLASSES + classIdx]);
        grid[i] = v;
        if (v > maxVal) maxVal = v;
      }

      if (maxVal > 1e-6) {
        for (let i = 0; i < grid.length; i++) {
          grid[i] /= maxVal;
        }
      }
      return grid;
    }

    /**
     * Predict from an HTMLImageElement, HTMLCanvasElement, or HTMLVideoElement.
     */
    async predict(sourceElement, mode = 'ensemble', onProgress) {
      await this.ensureReady(mode, onProgress);

      const t0 = performance.now();

      const inputTensor = tf.tidy(() => {
        const pixels = tf.browser.fromPixels(sourceElement);
        const resized = tf.image.resizeBilinear(pixels, [IMG_SIZE, IMG_SIZE], false);
        return resized.toFloat().expandDims(0);
      });

      let probs;
      let camsByClass;
      let details = null;

      try {
        if (mode === 'ensemble') {
          const [resMobile, resEff] = await Promise.all([
            this.runSingle('mobilenetv2', inputTensor),
            this.runSingle('efficientnetb0', inputTensor)
          ]);

          probs = new Float32Array(NUM_CLASSES);
          for (let c = 0; c < NUM_CLASSES; c++) {
            probs[c] = 0.5 * (resMobile.probs[c] + resEff.probs[c]);
          }

          camsByClass = [];
          for (let c = 0; c < NUM_CLASSES; c++) {
            const mCam = WasteClassifierEngine.extractNormalizedCam(resMobile.cam, c);
            const eCam = WasteClassifierEngine.extractNormalizedCam(resEff.cam, c);
            const avg = new Float32Array(CAM_GRID * CAM_GRID);
            let peak = 0;
            for (let i = 0; i < avg.length; i++) {
              avg[i] = 0.5 * (mCam[i] + eCam[i]);
              if (avg[i] > peak) peak = avg[i];
            }
            if (peak > 1e-6) {
              for (let i = 0; i < avg.length; i++) avg[i] /= peak;
            }
            camsByClass.push(avg);
          }

          details = {
            mobilenetv2: WasteClassifierEngine.topFromProbs(resMobile.probs),
            efficientnetb0: WasteClassifierEngine.topFromProbs(resEff.probs)
          };
        } else {
          const res = await this.runSingle(mode, inputTensor);
          probs = res.probs;
          camsByClass = [];
          for (let c = 0; c < NUM_CLASSES; c++) {
            camsByClass.push(WasteClassifierEngine.extractNormalizedCam(res.cam, c));
          }
        }
      } finally {
        inputTensor.dispose();
      }

      const latencyMs = performance.now() - t0;
      const ranked = Array.from(probs)
        .map((score, index) => ({
          index,
          classId: window.WASTE_CLASSES[index],
          score
        }))
        .sort((a, b) => b.score - a.score);

      return {
        mode,
        latencyMs,
        ranked,
        top: ranked[0],
        camsByClass,
        details
      };
    }

    static topFromProbs(probs) {
      let bestIdx = 0;
      for (let i = 1; i < probs.length; i++) {
        if (probs[i] > probs[bestIdx]) bestIdx = i;
      }
      return {
        index: bestIdx,
        classId: window.WASTE_CLASSES[bestIdx],
        score: probs[bestIdx]
      };
    }
  }

  /**
   * Maps a normalized activation [0..1] to an organic-warm RGBA colormap:
   * transparent low activation -> emerald -> warm gold -> terracotta crimson.
   */
  function camValueToRGBA(v) {
    if (v < 0.14) {
      return [33, 87, 62, 0];
    }
    const t = Math.min(1, Math.max(0, (v - 0.14) / 0.86));
    let r, g, b;
    if (t < 0.45) {
      const k = t / 0.45;
      r = Math.round(45 + (232 - 45) * k);
      g = Math.round(138 + (179 - 138) * k);
      b = Math.round(98 + (57 - 98) * k);
    } else {
      const k = (t - 0.45) / 0.55;
      r = Math.round(232 + (196 - 232) * k);
      g = Math.round(179 + (48 - 179) * k);
      b = Math.round(57 + (36 - 57) * k);
    }
    const alpha = Math.round(255 * Math.min(0.92, 0.22 + t * 0.72));
    return [r, g, b, alpha];
  }

  /**
   * Renders a smooth upsampled 7x7 CAM heatmap precisely aligned to imageDrawRect
   * on the overlay canvas. Reuses a single offscreen 7x7 canvas for smooth 60fps updates.
   */
  function renderCamOverlay(camCanvas, camGrid7x7, drawRect) {
    const ctx = camCanvas.getContext('2d');
    ctx.clearRect(0, 0, camCanvas.width, camCanvas.height);

    if (!camGrid7x7 || !drawRect || drawRect.width <= 0 || drawRect.height <= 0) {
      return;
    }

    if (!camOffscreenCanvas) {
      camOffscreenCanvas = document.createElement('canvas');
      camOffscreenCanvas.width = CAM_GRID;
      camOffscreenCanvas.height = CAM_GRID;
    }

    const tCtx = camOffscreenCanvas.getContext('2d');
    const imgData = tCtx.createImageData(CAM_GRID, CAM_GRID);

    for (let i = 0; i < CAM_GRID * CAM_GRID; i++) {
      const [r, g, b, a] = camValueToRGBA(camGrid7x7[i]);
      imgData.data[i * 4] = r;
      imgData.data[i * 4 + 1] = g;
      imgData.data[i * 4 + 2] = b;
      imgData.data[i * 4 + 3] = a;
    }
    tCtx.putImageData(imgData, 0, 0);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      camOffscreenCanvas,
      drawRect.x,
      drawRect.y,
      drawRect.width,
      drawRect.height
    );
    ctx.restore();
  }

  window.WasteClassifierEngine = WasteClassifierEngine;
  window.renderCamOverlay = renderCamOverlay;
  window.prefetchClassifierAssets = prefetchClassifierAssets;
})();
