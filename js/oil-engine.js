/**
 * Atelier Óleo — Motor Gráfico de Pintura a Óleo de Alta Nitidez & Fluxo Van Gogh 3D
 *
 * Suporta dois modelos de excelência:
 * 1. Pintura a Óleo Clássica (Belas Artes, velaturas, traços orgânicos e relevo 3D de galeria)
 * 2. Pintura Estilo Van Gogh (Pós-Impressionismo, campo de vórtices Kolmogorov/Curl, broken color e impasto rítmico)
 */

window.AtelierOleo = window.AtelierOleo || {};

(function () {
  const { clampByte, clampInt, clampFloat, shuffleArray, getVanGoghBrokenColor } = window.AtelierOleo.utils;

  class OilEngine {
    constructor(paintCanvas, originalCanvas) {
      this.paintCanvas = paintCanvas;
      this.originalCanvas = originalCanvas;
      this.paintCtx = paintCanvas.getContext('2d', { willReadFrequently: true });
      this.origCtx = originalCanvas.getContext('2d', { willReadFrequently: true });

      this.rawPaintCanvas = document.createElement('canvas');
      this.rawPaintCtx = this.rawPaintCanvas.getContext('2d', { willReadFrequently: true });

      this.width = 0;
      this.height = 0;
      this.gradedPixels = null;
      this.oilRefPixels = null;
      this.heightMap = null;
      this.weaveMap = null;
      this.flowX = null;
      this.flowY = null;
      this.gradMag = null;
      this.strokeQueue = [];

      // Sementes aleatórias para vórtices dinâmicos de Van Gogh
      this.vortices = [];
    }

    /**
     * Define dimensões de trabalho e desenha a foto original no canvas de referência
     */
    setupDimensions(img, maxDim = 980) {
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;

      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }

      w = Math.max(260, w - (w % 2));
      h = Math.max(260, h - (h % 2));

      this.width = w;
      this.height = h;

      this.paintCanvas.width = w;
      this.paintCanvas.height = h;
      this.originalCanvas.width = w;
      this.originalCanvas.height = h;
      this.rawPaintCanvas.width = w;
      this.rawPaintCanvas.height = h;

      this.origCtx.drawImage(img, 0, 0, w, h);
    }

    /**
     * Prepara todos os mapas matemáticos e a fila de pinceladas para construir o quadro
     */
    prepareArtwork(params, preset) {
      const w = this.width;
      const h = this.height;

      const origData = this.origCtx.getImageData(0, 0, w, h).data;
      const isVanGogh = preset.model === 'vangogh' || params.swirlIntensity >= 30;

      // 1. Ajuste cromático de pigmentos históricos (Vibrância, profundidade de sombras e luzes)
      this.gradedPixels = this.applyOilPigmentGrading(
        origData,
        params.colorVibrance,
        params.warmthShift,
        isVanGogh
      );

      // 2. Campo de Fluxo Vetorial (Estrutura de Sobel + Turbilhão Curl / Vórtices de Van Gogh)
      this.computeFlowField(this.gradedPixels, w, h, params.swirlIntensity, isVanGogh);

      // 3. Filtro de Referência de Óleo Nítido (agrupamento de tons preservando feições)
      const baseRadius = Math.max(1, Math.min(4, Math.round(params.brushSize * 0.42)));
      this.oilRefPixels = this.computeSharpOilPaintFilter(
        this.gradedPixels,
        w,
        h,
        baseRadius,
        28,
        params.detailLevel / 100
      );

      // 4. Prepara a tela de linho com Imprimatura e textura de tela
      this.preparePrimedCanvas(w, h, params, preset);

      // 5. Constrói fila de pinceladas em 4 camadas progressivas
      this.strokeQueue = this.buildMultiPassStrokeQueue(w, h, params, preset);
    }

    /**
     * Enriquecimento cromático com base em pigmentos históricos a óleo
     */
    applyOilPigmentGrading(src, vibrancePct, warmthPct, isVanGogh = false) {
      const out = new Uint8ClampedArray(src.length);
      const vibrance = vibrancePct / 100;
      const warmth = warmthPct / 100;

      for (let i = 0; i < src.length; i += 4) {
        let r = src[i];
        let g = src[i + 1];
        let b = src[i + 2];

        // Temperatura de cor artística (Aquecimento suave de imprimatura ou luz dourada)
        r = r + warmth * 24;
        g = g + warmth * 9;
        b = b - warmth * 18;

        const avg = (r + g + b) / 3;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = (maxC - minC) / 255;

        // Vibrância inteligente: satura mais onde a cor é suave, evitando estourar áreas já saturadas
        const boost = 1 + vibrance * (1 - sat * 0.45);
        r = avg + (r - avg) * boost;
        g = avg + (g - avg) * boost;
        b = avg + (b - avg) * boost;

        if (isVanGogh) {
          // Paleta Van Gogh: realce de azuis cobalto em sombras e amarelos quentes em luzes
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (lum < 0.38) {
            // Sombras ricas em cobalto/índigo
            b = b + (0.38 - lum) * 36;
            r = r - (0.38 - lum) * 12;
          } else if (lum > 0.62) {
            // Luzes enriquecidas com amarelo cromo
            r = r + (lum - 0.62) * 34;
            g = g + (lum - 0.62) * 26;
          }
        }

        // Contraste suave de tinta a óleo
        const contrast = isVanGogh ? 1.08 : 1.05;
        r = clampByte(((r / 255 - 0.5) * contrast + 0.5) * 255);
        g = clampByte(((g / 255 - 0.5) * contrast + 0.5) * 255);
        b = clampByte(((b / 255 - 0.5) * contrast + 0.5) * 255);

        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
        out[i + 3] = 255;
      }
      return out;
    }

    /**
     * Filtro de Pintura a Óleo que agrupa áreas homogêneas e preserva 100% das bordas da foto
     */
    computeSharpOilPaintFilter(src, w, h, radius, levels, detailRatio) {
      const out = new Uint8ClampedArray(src.length);
      const intensityLut = new Uint8Array(w * h);

      for (let i = 0, p = 0; i < src.length; i += 4, p++) {
        const lum = (src[i] * 77 + src[i + 1] * 150 + src[i + 2] * 29) >> 8;
        intensityLut[p] = (lum * levels) >> 8;
      }

      const countBin = new Int32Array(levels + 1);
      const rBin = new Int32Array(levels + 1);
      const gBin = new Int32Array(levels + 1);
      const bBin = new Int32Array(levels + 1);

      for (let y = 0; y < h; y++) {
        const yMin = Math.max(0, y - radius);
        const yMax = Math.min(h - 1, y + radius);

        for (let x = 0; x < w; x++) {
          const xMin = Math.max(0, x - radius);
          const xMax = Math.min(w - 1, x + radius);

          countBin.fill(0);
          rBin.fill(0);
          gBin.fill(0);
          bBin.fill(0);

          let maxCount = 0;
          let maxIndex = 0;

          for (let ny = yMin; ny <= yMax; ny++) {
            const rowOffset = ny * w;
            for (let nx = xMin; nx <= xMax; nx++) {
              const idx = rowOffset + nx;
              const bin = intensityLut[idx];
              const c = ++countBin[bin];
              const p4 = idx << 2;
              rBin[bin] += src[p4];
              gBin[bin] += src[p4 + 1];
              bBin[bin] += src[p4 + 2];

              if (c > maxCount) {
                maxCount = c;
                maxIndex = bin;
              }
            }
          }

          const pIdx = y * w + x;
          const outIdx = pIdx << 2;
          const oilR = (rBin[maxIndex] / maxCount) | 0;
          const oilG = (gBin[maxIndex] / maxCount) | 0;
          const oilB = (bBin[maxIndex] / maxCount) | 0;

          // Preserva detalhes finos proporcionalmente à força da borda e ao slider de Fidelidade
          const edgeSharpness = Math.min(1, this.gradMag[pIdx] * 3.2 * detailRatio + (detailRatio - 0.5) * 0.45);
          const sharpMix = Math.max(0, Math.min(0.88, edgeSharpness));

          out[outIdx] = Math.round(oilR * (1 - sharpMix) + src[outIdx] * sharpMix);
          out[outIdx + 1] = Math.round(oilG * (1 - sharpMix) + src[outIdx + 1] * sharpMix);
          out[outIdx + 2] = Math.round(oilB * (1 - sharpMix) + src[outIdx + 2] * sharpMix);
          out[outIdx + 3] = 255;
        }
      }

      return out;
    }

    /**
     * Calcula o Campo de Fluxo Vetorial:
     * - Para Óleo Clássico: segue com fluidez os contornos tangenciais anatômicos e luminosos da foto
     * - Para Van Gogh: combina os contornos reais com um campo de turbilhões Curl/Vortex divergence-free
     */
    computeFlowField(src, w, h, swirlIntensityPct, isVanGogh) {
      const size = w * h;
      const lum = new Float32Array(size);
      for (let i = 0, p = 0; i < src.length; i += 4, p++) {
        lum[p] = (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
      }

      const gxArr = new Float32Array(size);
      const gyArr = new Float32Array(size);
      const magArr = new Float32Array(size);
      let maxMag = 0.0001;

      // Gradiente de Sobel
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          const tl = lum[idx - w - 1], tc = lum[idx - w], tr = lum[idx - w + 1];
          const ml = lum[idx - 1],                         mr = lum[idx + 1];
          const bl = lum[idx + w - 1], bc = lum[idx + w], br = lum[idx + w + 1];

          const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = Math.hypot(gx, gy);

          gxArr[idx] = gx;
          gyArr[idx] = gy;
          magArr[idx] = mag;
          if (mag > maxMag) maxMag = mag;
        }
      }

      this.flowX = new Float32Array(size);
      this.flowY = new Float32Array(size);
      this.gradMag = new Float32Array(size);

      // Inicializa centros de vórtices para o estilo Van Gogh
      const swirlStrength = (swirlIntensityPct || 0) / 100;
      const numVortices = isVanGogh ? 5 : 0;
      this.vortices = [];
      for (let v = 0; v < numVortices; v++) {
        this.vortices.push({
          x: w * (0.2 + 0.6 * Math.random()),
          y: h * (0.2 + 0.6 * Math.random()),
          strength: (Math.random() > 0.4 ? 1 : -1) * (0.8 + Math.random() * 0.8),
          radius: Math.min(w, h) * (0.25 + Math.random() * 0.25)
        });
      }

      const freq1 = (Math.PI * 3.6) / Math.max(w, h);
      const freq2 = (Math.PI * 6.2) / Math.max(w, h);

      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - 2);
        const y1 = Math.min(h - 1, y + 2);

        for (let x = 0; x < w; x++) {
          const x0 = Math.max(0, x - 2);
          const x1 = Math.min(w - 1, x + 2);
          let sumGx = 0;
          let sumGy = 0;

          // Suavização local do tensor de estrutura para traços contínuos e fluídos
          for (let ny = y0; ny <= y1; ny++) {
            const rOff = ny * w;
            for (let nx = x0; nx <= x1; nx++) {
              const nIdx = rOff + nx;
              const wgt = magArr[nIdx] + 0.02;
              sumGx += gxArr[nIdx] * wgt;
              sumGy += gyArr[nIdx] * wgt;
            }
          }

          // Vetor tangente isofótica (perpendicular ao gradiente)
          let tx = -sumGy;
          let ty = sumGx;
          const len = Math.hypot(tx, ty);
          const idx = y * w + x;
          const normMag = magArr[idx] / maxMag;
          this.gradMag[idx] = normMag;

          if (len > 1e-4) {
            tx /= len;
            ty /= len;
          } else {
            // Em áreas planas, direção orgânica a 35° (empunhadura natural de pincel)
            tx = 0.819;
            ty = -0.573;
          }

          if (isVanGogh && swirlStrength > 0.02) {
            // 1. Campo de onda Curl Noise (ondulação divergence-free)
            const phaseX = x * freq1 + Math.cos(y * freq2) * 1.45;
            const phaseY = y * freq1 - Math.sin(x * freq2) * 1.45;

            let vx = Math.cos(phaseY) + 0.65 * Math.sin(phaseX * 1.35);
            let vy = -Math.sin(phaseX) + 0.65 * Math.cos(phaseY * 1.35);

            // 2. Adiciona vórtices locais estilo Noite Estrelada
            for (let k = 0; k < this.vortices.length; k++) {
              const vort = this.vortices[k];
              const dx = x - vort.x;
              const dy = y - vort.y;
              const dist = Math.hypot(dx, dy) + 1;
              if (dist < vort.radius * 2.2) {
                const factor = vort.strength * Math.exp(-dist / vort.radius);
                vx += (-dy / dist) * factor * 1.8;
                vy += (dx / dist) * factor * 1.8;
              }
            }

            const vLen = Math.hypot(vx, vy) || 1;
            vx /= vLen;
            vy /= vLen;

            // Alinha polaridade para evitar cancelamentos bruscos
            if (tx * vx + ty * vy < 0) {
              vx = -vx;
              vy = -vy;
            }

            // Proteção estrita de feições faciais e bordas:
            // Onde há contraste real (olhos, lábios, contornos da pessoa),
            // a direção do vetor tangencial domina 100%, garantindo que a pessoa seja perfeitamente reconhecível!
            const edgeProtection = Math.min(1, normMag * 3.4);
            const mix = swirlStrength * (1 - edgeProtection * 0.88);

            const bx = tx * (1 - mix) + vx * mix;
            const by = ty * (1 - mix) + vy * mix;
            const bLen = Math.hypot(bx, by) || 1;
            this.flowX[idx] = bx / bLen;
            this.flowY[idx] = by / bLen;
          } else {
            this.flowX[idx] = tx;
            this.flowY[idx] = ty;
          }
        }
      }
    }

    /**
     * Prepara a tela de linho com trama têxtil e camada de Imprimatura clássica
     */
    preparePrimedCanvas(w, h, params, preset) {
      this.heightMap = new Float32Array(w * h);
      this.weaveMap = new Float32Array(w * h);

      // Trama bidimensional da tela de linho (urdidura e trama)
      for (let y = 0; y < h; y++) {
        const sinY = Math.sin(y * 1.45);
        const cosY = Math.cos(y * 0.72);
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          this.weaveMap[rowOff + x] = Math.sin(x * 1.45) * cosY + Math.cos(x * 0.72) * sinY;
        }
      }

      // Calcula cor média da imagem para a Imprimatura clássica
      let rSum = 0, gSum = 0, bSum = 0, count = 0;
      for (let i = 0; i < this.gradedPixels.length; i += 64) {
        rSum += this.gradedPixels[i];
        gSum += this.gradedPixels[i + 1];
        bSum += this.gradedPixels[i + 2];
        count++;
      }

      const isVanGogh = preset.model === 'vangogh';
      let baseR, baseG, baseB;

      if (isVanGogh) {
        // Imprimatura Van Gogh: tom quente ocre ou azul escuro velado
        baseR = Math.round((rSum / count) * 0.6 + 65);
        baseG = Math.round((gSum / count) * 0.55 + 52);
        baseB = Math.round((bSum / count) * 0.5 + 40);
      } else {
        // Imprimatura Clássica (Terra de Siena / Sombra Queimada quente)
        baseR = Math.round((rSum / count) * 0.55 + 74);
        baseG = Math.round((gSum / count) * 0.5 + 58);
        baseB = Math.round((bSum / count) * 0.44 + 42);
      }

      this.rawPaintCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      this.rawPaintCtx.fillRect(0, 0, w, h);

      this.applyImpastoAndCanvasLighting(params, preset, false);
    }

    /**
     * Cria a fila de pinceladas em 4 camadas progressivas de mestre pintor:
     * Camada 1: Imprimatura & Bloqueio Tonal (base ampla e transparente)
     * Camada 2: Modelagem de Volumes & Massas (cor local e cobertura)
     * Camada 3: Pinceladas Rítmicas & Textura (traços fluidos a óleo ou taches de Van Gogh)
     * Camada 4: Detalhamento Fino & Realces de Impasto (nitidez dos traços e luz sobre a tinta)
     */
    buildMultiPassStrokeQueue(w, h, params, preset) {
      const userBrush = params.brushSize; // 2..12
      const detailPct = params.detailLevel / 100; // 0.25..1.0
      const isVanGogh = preset.model === 'vangogh';

      const passes = [
        {
          name: 'Camada 1/4: Imprimatura & Bloqueio Tonal',
          radius: Math.max(3.2, Math.round(userBrush * 1.7)),
          length: Math.round(userBrush * 3.8),
          spacing: Math.max(5, Math.round(userBrush * 1.5)),
          edgeThreshold: 0.0,
          opacity: 0.94,
          relief: 0.48
        },
        {
          name: 'Camada 2/4: Modelagem de Volumes & Planos de Cor',
          radius: Math.max(2.4, userBrush * 1.1),
          length: Math.round(userBrush * (isVanGogh ? 3.2 : 2.8)),
          spacing: Math.max(4, Math.round(userBrush * 0.95)),
          edgeThreshold: 0.0,
          opacity: 0.95,
          relief: 0.8
        },
        {
          name: isVanGogh
            ? 'Camada 3/4: Tesselação & Pinceladas Rítmicas (Van Gogh)'
            : 'Camada 3/4: Velaturas, Textura & Pinceladas Fluidas',
          radius: Math.max(1.6, userBrush * (isVanGogh ? 0.72 : 0.65)),
          length: Math.round(userBrush * (isVanGogh ? (preset.strokeLength || 2.4) : 2.1)),
          spacing: Math.max(3, Math.round(userBrush * (isVanGogh ? 0.58 : 0.62))),
          edgeThreshold: 0.0,
          opacity: 0.95,
          relief: 0.96
        },
        {
          name: 'Camada 4/4: Detalhamento Fino & Realces de Impasto 3D',
          radius: Math.max(1.0, userBrush * (0.35 - detailPct * 0.1)),
          length: Math.max(3, Math.round(userBrush * 1.35)),
          spacing: Math.max(2, Math.round(userBrush * (0.44 - detailPct * 0.14))),
          edgeThreshold: Math.max(0.01, 0.11 - detailPct * 0.1),
          opacity: 0.97,
          relief: 1.15
        }
      ];

      const queue = [];

      for (let pIndex = 0; pIndex < passes.length; pIndex++) {
        const pass = passes[pIndex];
        const passStrokes = [];
        const step = pass.spacing;

        for (let y = Math.floor(step / 2); y < h; y += step) {
          for (let x = Math.floor(step / 2); x < w; x += step) {
            const jx = clampInt(x + (Math.random() - 0.5) * step * 0.75, 0, w - 1);
            const jy = clampInt(y + (Math.random() - 0.5) * step * 0.75, 0, h - 1);
            const idx = jy * w + jx;

            if (this.gradMag[idx] >= pass.edgeThreshold) {
              passStrokes.push({
                x: jx,
                y: jy,
                radius: pass.radius,
                length: pass.length,
                opacity: pass.opacity,
                relief: pass.relief,
                passIndex: pIndex,
                passName: pass.name
              });
            }
          }
        }

        shuffleArray(passStrokes);
        for (let i = 0; i < passStrokes.length; i++) {
          queue.push(passStrokes[i]);
        }
      }

      return queue;
    }

    /**
     * Renderiza a pincelada física:
     * - Multi-filamentos de cerda com variação tonal (linseed oil drag)
     * - Em Van Gogh: pinceladas em forma de taches rítmicas com vibração cromática óptica (Broken Color)
     * - Proteção rigorosa de arestas para garantir que olhos, boca e contornos permaneçam 100% nítidos
     */
    renderBrushStroke(stroke, params, preset) {
      const w = this.width;
      const h = this.height;
      const ctx = this.rawPaintCtx;
      const curvature = params.strokeCurvature / 100;
      const isVanGogh = preset.model === 'vangogh';

      const x0 = stroke.x;
      const y0 = stroke.y;
      const pixelIndex = y0 * w + x0;
      const pIdx = pixelIndex << 2;

      // Utiliza pixels graduados nas camadas de detalhe e óleo nítido nas camadas base
      const useOilRef = stroke.passIndex < 2;
      const srcPixels = useOilRef ? this.oilRefPixels : this.gradedPixels;

      const jitterScale = stroke.passIndex >= 2 ? 0.35 : 0.8;
      const jitter = (preset.jitter || 6) * jitterScale;
      let rBase = srcPixels[pIdx];
      let gBase = srcPixels[pIdx + 1];
      let bBase = srcPixels[pIdx + 2];

      // Aplica Broken Color / Vibração Cromática em Van Gogh
      const brokenRatio = preset.brokenColorRatio || (isVanGogh ? 0.28 : 0.05);
      if (Math.random() < brokenRatio && stroke.passIndex >= 1) {
        if (isVanGogh) {
          const [vr, vg, vb] = getVanGoghBrokenColor(rBase, gBase, bBase, 1.0);
          rBase = vr;
          gBase = vg;
          bBase = vb;
        } else {
          // No óleo clássico, leve variação de temperatura
          const shift = (Math.random() - 0.5) * jitter;
          rBase = clampByte(rBase + shift * 1.1);
          gBase = clampByte(gBase + shift * 0.9);
          bBase = clampByte(bBase + shift * 0.7);
        }
      } else {
        const shift = (Math.random() - 0.5) * jitter;
        rBase = clampByte(rBase + shift);
        gBase = clampByte(gBase + shift);
        bBase = clampByte(bBase + shift);
      }

      const radius = stroke.radius;
      // Passo de integração ao longo da linha de fluxo
      const numSteps = Math.max(2, Math.min(10, Math.round(stroke.length / Math.max(1.1, radius * 0.55))));
      const stepLen = stroke.length / numSteps;

      const pointsX = new Float32Array(numSteps + 1);
      const pointsY = new Float32Array(numSteps + 1);
      pointsX[0] = x0;
      pointsY[0] = y0;

      let cx = x0;
      let cy = y0;
      let prevDx = this.flowX[pixelIndex];
      let prevDy = this.flowY[pixelIndex];
      let actualSteps = 0;

      // Limite rigoroso de diferença de cor: impede que o pincel transponha bordas e borre a foto
      const maxColorDiff = stroke.passIndex >= 2 ? 26 : 46;

      for (let s = 1; s <= numSteps; s++) {
        const ix = clampInt(Math.round(cx), 0, w - 1);
        const iy = clampInt(Math.round(cy), 0, h - 1);
        const fIdx = iy * w + ix;

        let fx = this.flowX[fIdx];
        let fy = this.flowY[fIdx];

        if (fx * prevDx + fy * prevDy < 0) {
          fx = -fx;
          fy = -fy;
        }

        const dx = prevDx * (1 - curvature) + fx * curvature;
        const dy = prevDy * (1 - curvature) + fy * curvature;
        const norm = Math.hypot(dx, dy) || 1;
        prevDx = dx / norm;
        prevDy = dy / norm;

        const checkX = clampInt(Math.round(cx + prevDx * stepLen), 0, w - 1);
        const checkY = clampInt(Math.round(cy + prevDy * stepLen), 0, h - 1);
        const cIdx = (checkY * w + checkX) << 2;
        const colorDiff =
          Math.abs(srcPixels[cIdx] - rBase) +
          Math.abs(srcPixels[cIdx + 1] - gBase) +
          Math.abs(srcPixels[cIdx + 2] - bBase);

        if (colorDiff > maxColorDiff) {
          pointsX[s] = cx;
          pointsY[s] = cy;
          actualSteps = s;
          break;
        }

        cx = clampFloat(cx + prevDx * stepLen, 0, w - 1);
        cy = clampFloat(cy + prevDy * stepLen, 0, h - 1);
        pointsX[s] = cx;
        pointsY[s] = cy;
        actualSteps = s;
      }

      ctx.save();
      ctx.lineCap = isVanGogh ? 'square' : 'round';
      ctx.lineJoin = 'round';

      // 1. Corpo principal viscoso da pincelada
      ctx.globalAlpha = stroke.opacity;
      ctx.strokeStyle = `rgb(${rBase}, ${gBase}, ${bBase})`;
      ctx.lineWidth = radius * 1.5;
      ctx.beginPath();
      ctx.moveTo(pointsX[0], pointsY[0]);
      for (let s = 1; s <= actualSteps; s++) {
        ctx.lineTo(pointsX[s], pointsY[s]);
      }
      ctx.stroke();

      // 2. Filamentos internos de cerda de porco/marta (textura de tinta a óleo real)
      if (radius >= 1.7) {
        const perpX = -prevDy;
        const perpY = prevDx;
        const bristleCount = preset.bristleCount || (isVanGogh ? 5 : 6);

        for (let b = 0; b < bristleCount; b++) {
          const t = (b / (bristleCount - 1) - 0.5) * 1.5; // -0.75 a +0.75
          const offDist = t * (radius * 0.5);
          const nx = perpX * offDist;
          const ny = perpY * offDist;

          // Variação de iluminação na cerda
          const toneShift = t * (isVanGogh ? 22 : 14);
          const bristleR = clampByte(rBase + toneShift);
          const bristleG = clampByte(gBase + toneShift * 0.9);
          const bristleB = clampByte(bBase + toneShift * 0.7);

          ctx.globalAlpha = stroke.opacity * 0.52;
          ctx.strokeStyle = `rgb(${bristleR}, ${bristleG}, ${bristleB})`;
          ctx.lineWidth = Math.max(0.75, radius * 0.38);

          ctx.beginPath();
          ctx.moveTo(pointsX[0] + nx, pointsY[0] + ny);
          for (let s = 1; s <= actualSteps; s++) {
            ctx.lineTo(pointsX[s] + nx, pointsY[s] + ny);
          }
          ctx.stroke();
        }
      }

      ctx.restore();

      // Registra a pincelada no mapa de relevo 3D (Impasto)
      this.stampStrokeHeightMap(pointsX, pointsY, actualSteps, radius, prevDx, prevDy, stroke.relief, isVanGogh);
    }

    /**
     * Registra o relevo tridimensional da pincelada no mapa de altura (Impasto 3D)
     * Modelando o sulco das cerdas e a crista lateral de tinta acumulada
     */
    stampStrokeHeightMap(pointsX, pointsY, actualSteps, radius, dirX, dirY, reliefScale, isVanGogh) {
      const w = this.width;
      const h = this.height;
      const hMap = this.heightMap;
      const rInt = Math.max(1, Math.ceil(radius * 1.15));
      const rSq = radius * radius * 1.3;
      const invRSq = 1 / rSq;
      const perpX = -dirY;
      const perpY = dirX;
      const freq = Math.max(1.8, 4.8 / Math.max(1.2, radius));
      const stepStride = radius < 2.0 ? 2 : 1;

      for (let s = 0; s <= actualSteps; s += stepStride) {
        const px = pointsX[s];
        const py = pointsY[s];

        const minY = Math.max(0, Math.floor(py - rInt));
        const maxY = Math.min(h - 1, Math.ceil(py + rInt));
        const minX = Math.max(0, Math.floor(px - rInt));
        const maxX = Math.min(w - 1, Math.ceil(px + rInt));

        for (let y = minY; y <= maxY; y++) {
          const dy = y - py;
          const dySq = dy * dy;
          const rowOff = y * w;
          for (let x = minX; x <= maxX; x++) {
            const dx = x - px;
            const distSq = dx * dx + dySq;
            if (distSq <= rSq) {
              const crossDist = dx * perpX + dy * perpY;
              // Sulcos longitudinais das cerdas
              const bristleGroove = Math.sin(crossDist * freq) * 0.36;
              // Crista de tinta levantada pela pressão do pincel
              const edgeRidge = (distSq * invRSq) * (isVanGogh ? 0.6 : 0.42);
              const totalRelief = (bristleGroove + edgeRidge) * reliefScale;

              hMap[rowOff + x] = hMap[rowOff + x] * 0.58 + totalRelief;
            }
          }
        }
      }
    }

    /**
     * Shader de Iluminação de Galeria 3D sobre o Relevo de Tinta a Óleo (Impasto) e Linho:
     * - Luz direcional difusa de foco de galeria
     * - Oclusão de sulco / cavidade ambiente (Ambient Crevice Occlusion)
     * - Brilho especular do verniz e óleo de linhaça fresco
     * - Preservação da alta nitidez da foto
     */
    applyImpastoAndCanvasLighting(params, preset, blendFinalOilGlaze = false) {
      const w = this.width;
      const h = this.height;
      const rawImgData = this.rawPaintCtx.getImageData(0, 0, w, h);
      const rawPixels = rawImgData.data;

      // Acabamento de alta fidelidade: une a nitidez nítida da foto com a textura de tinta a óleo
      if (blendFinalOilGlaze && this.oilRefPixels && preset) {
        const detailPct = params.detailLevel / 100;
        const ratio = Math.min(0.94, (preset.oilBlendRatio || 0.8) * (0.75 + detailPct * 0.35));

        for (let i = 0; i < rawPixels.length; i += 4) {
          const pIdx = i >> 2;
          const edgeFactor = Math.min(1, this.gradMag[pIdx] * 3.0 + detailPct * 0.36);
          const targetR = this.oilRefPixels[i] * (1 - edgeFactor) + this.gradedPixels[i] * edgeFactor;
          const targetG = this.oilRefPixels[i + 1] * (1 - edgeFactor) + this.gradedPixels[i + 1] * edgeFactor;
          const targetB = this.oilRefPixels[i + 2] * (1 - edgeFactor) + this.gradedPixels[i + 2] * edgeFactor;

          rawPixels[i] = Math.round(rawPixels[i] * (1 - ratio) + targetR * ratio);
          rawPixels[i + 1] = Math.round(rawPixels[i + 1] * (1 - ratio) + targetG * ratio);
          rawPixels[i + 2] = Math.round(rawPixels[i + 2] * (1 - ratio) + targetB * ratio);
        }
        this.rawPaintCtx.putImageData(rawImgData, 0, 0);
      }

      const outImgData = this.paintCtx.createImageData(w, h);
      const out = outImgData.data;

      const impastoStrength = (params.impastoStrength / 100) * 1.5;
      const colorReliefScale = (impastoStrength * 0.55) / 510;
      const canvasWeaveScale = (params.canvasTexture / 100) * 0.22;
      const specStrength = 32 * (impastoStrength * 0.6);
      const hMap = this.heightMap;
      const wMap = this.weaveMap;

      // Vetor de luz direcional de museu (luz de cima à esquerda)
      const lx = -0.62;
      const ly = -0.62;
      const lz = 0.48;

      for (let y = 0; y < h; y++) {
        const yPrev = (y > 0 ? y - 1 : 0) * w;
        const yCurr = y * w;
        const yNext = (y < h - 1 ? y + 1 : h - 1) * w;

        for (let x = 0; x < w; x++) {
          const xPrev = x > 0 ? x - 1 : 0;
          const xNext = x < w - 1 ? x + 1 : w - 1;
          const idx = yCurr + x;
          const p4 = idx << 2;

          // Derivadas do relevo da tinta
          const dhxPaint = (hMap[yCurr + xNext] - hMap[yCurr + xPrev]) * impastoStrength;
          const dhyPaint = (hMap[yNext + x] - hMap[yPrev + x]) * impastoStrength;

          // Derivadas do relevo de contraste de cor
          const rRight = (yCurr + xNext) << 2;
          const rLeft = (yCurr + xPrev) << 2;
          const rDown = (yNext + x) << 2;
          const rUp = (yPrev + x) << 2;

          const dhxColor = (rawPixels[rRight] + rawPixels[rRight + 1] - rawPixels[rLeft] - rawPixels[rLeft + 1]) * colorReliefScale;
          const dhyColor = (rawPixels[rDown] + rawPixels[rDown + 1] - rawPixels[rUp] - rawPixels[rUp + 1]) * colorReliefScale;

          // Trama da tela de linho
          const weave = wMap[idx] * canvasWeaveScale;

          // Vetor normal da superfície tridimensional da pintura
          const nx = -(dhxPaint + dhxColor + weave);
          const ny = -(dhyPaint + dhyColor + weave);

          const lenSq = nx * nx + ny * ny + 1.0;
          const invLen = 1.0 / Math.sqrt(lenSq);

          // Iluminação Difusa
          const dot = (nx * lx + ny * ly + lz) * invLen;
          const diffuse = (dot - 0.48) * 62;

          // Brilho Especular do Verniz de Galeria
          const specBase = dot > 0 ? dot : 0;
          const s2 = specBase * specBase;
          const s4 = s2 * s2;
          const specular = s4 * s4 * specStrength;

          const lightDelta = diffuse + specular;

          out[p4] = clampByte(rawPixels[p4] + lightDelta);
          out[p4 + 1] = clampByte(rawPixels[p4 + 1] + lightDelta);
          out[p4 + 2] = clampByte(rawPixels[p4 + 2] + lightDelta);
          out[p4 + 3] = 255;
        }
      }

      this.paintCtx.putImageData(outImgData, 0, 0);
    }
  }

  window.AtelierOleo.OilEngine = OilEngine;
})();
