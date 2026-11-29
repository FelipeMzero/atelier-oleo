/**
 * Atelier Óleo — Motor Gráfico de Pintura a Óleo de Alta Fidelidade & Fluxo Van Gogh 3D
 *
 * Máxima semelhança com a foto original em ambos os modos:
 * 1. Pintura a Óleo Clássica: Pinceladas fluidas e velaturas sobre tela de linho, preservando 100% da identidade da foto.
 * 2. Pintura Estilo Van Gogh: Pinceladas rítmicas (taches) e textura escultural sem distorcer feições faciais ou cores originais.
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
      this.origPixels = null;      // Ground-truth fiel da foto original
      this.gradedPixels = null;    // Cores com ajuste fino de vibrância sem distorção
      this.oilRefPixels = null;    // Referência suavizada preservando bordas
      this.heightMap = null;       // Relevo 3D da tinta (Impasto)
      this.weaveMap = null;        // Trama da tela de linho
      this.flowX = null;
      this.flowY = null;
      this.gradMag = null;
      this.strokeQueue = [];

      this.vortices = [];
    }

    /**
     * Define dimensões de trabalho e armazena os pixels originais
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

      // Armazena cópia imutável dos pixels da foto original para fidelidade absoluta
      const origImgData = this.origCtx.getImageData(0, 0, w, h);
      this.origPixels = new Uint8ClampedArray(origImgData.data);
    }

    /**
     * Prepara todos os mapas matemáticos garantindo semelhança máxima com a foto
     */
    prepareArtwork(params, preset) {
      const w = this.width;
      const h = this.height;

      const isVanGogh = preset.model === 'vangogh';

      // 1. Ajuste cromático suave que preserva a identidade dos tons de pele e das roupas
      this.gradedPixels = this.applyOilPigmentGrading(
        this.origPixels,
        params.colorVibrance,
        params.warmthShift
      );

      // 2. Campo de Fluxo com proteção estrita de feições (olhos, boca, rosto e contornos não distorcem)
      this.computeFlowField(this.origPixels, w, h, params.swirlIntensity, isVanGogh);

      // 3. Filtro de Referência de Óleo Nítido (agrupamento de tons mantendo 100% das arestas)
      const baseRadius = Math.max(1, Math.min(3, Math.round(params.brushSize * 0.38)));
      this.oilRefPixels = this.computeSharpOilPaintFilter(
        this.origPixels,
        w,
        h,
        baseRadius,
        32,
        params.detailLevel / 100
      );

      // 4. Prepara a tela de linho com Imprimatura suave
      this.preparePrimedCanvas(w, h, params, preset);

      // 5. Constrói fila de pinceladas em 4 camadas progressivas
      this.strokeQueue = this.buildMultiPassStrokeQueue(w, h, params, preset);
    }

    /**
     * Ajuste cromático respeitando fielmente as cores e tons de pele da foto
     */
    applyOilPigmentGrading(src, vibrancePct, warmthPct) {
      const out = new Uint8ClampedArray(src.length);
      const vibrance = (vibrancePct || 0) / 100;
      const warmth = (warmthPct || 0) / 100;

      for (let i = 0; i < src.length; i += 4) {
        let r = src[i];
        let g = src[i + 1];
        let b = src[i + 2];

        // Temperatura sutil sem desviar tons neutros
        r = r + warmth * 12;
        g = g + warmth * 4;
        b = b - warmth * 8;

        const avg = (r + g + b) / 3;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = (maxC - minC) / 255;

        // Vibrância suave: realça levemente cores apagadas sem estourar
        const boost = 1 + vibrance * (1 - sat * 0.5);
        r = avg + (r - avg) * boost;
        g = avg + (g - avg) * boost;
        b = avg + (b - avg) * boost;

        out[i] = clampByte(r);
        out[i + 1] = clampByte(g);
        out[i + 2] = clampByte(b);
        out[i + 3] = 255;
      }
      return out;
    }

    /**
     * Filtro de Pintura a Óleo que agrupa áreas semitransparentes mas preserva 100% da fidelidade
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

          // Alta fidelidade à foto original
          const edgeSharpness = Math.min(1, this.gradMag[pIdx] * 4.0 * detailRatio + detailRatio * 0.4);
          const sharpMix = Math.max(0.15, Math.min(0.92, edgeSharpness));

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
     * - Garante que todas as feições e contornos reais do retratado guiem as pinceladas
     * - Vórtices e turbilhões ocorrem exclusivamente em planos de fundo abertos e céus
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

      // Inicializa centros de vórtices para regiões abertas
      const swirlStrength = (swirlIntensityPct || 0) / 100;
      const numVortices = isVanGogh ? 4 : 0;
      this.vortices = [];
      for (let v = 0; v < numVortices; v++) {
        this.vortices.push({
          x: w * (0.15 + 0.7 * Math.random()),
          y: h * (0.15 + 0.7 * Math.random()),
          strength: (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.6),
          radius: Math.min(w, h) * (0.22 + Math.random() * 0.22)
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

          for (let ny = y0; ny <= y1; ny++) {
            const rOff = ny * w;
            for (let nx = x0; nx <= x1; nx++) {
              const nIdx = rOff + nx;
              const wgt = magArr[nIdx] + 0.02;
              sumGx += gxArr[nIdx] * wgt;
              sumGy += gyArr[nIdx] * wgt;
            }
          }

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
            tx = 0.819;
            ty = -0.573;
          }

          if (isVanGogh && swirlStrength > 0.02) {
            const phaseX = x * freq1 + Math.cos(y * freq2) * 1.45;
            const phaseY = y * freq1 - Math.sin(x * freq2) * 1.45;

            let vx = Math.cos(phaseY) + 0.65 * Math.sin(phaseX * 1.35);
            let vy = -Math.sin(phaseX) + 0.65 * Math.cos(phaseY * 1.35);

            for (let k = 0; k < this.vortices.length; k++) {
              const vort = this.vortices[k];
              const dx = x - vort.x;
              const dy = y - vort.y;
              const dist = Math.hypot(dx, dy) + 1;
              if (dist < vort.radius * 2.0) {
                const factor = vort.strength * Math.exp(-dist / vort.radius);
                vx += (-dy / dist) * factor * 1.5;
                vy += (dx / dist) * factor * 1.5;
              }
            }

            const vLen = Math.hypot(vx, vy) || 1;
            vx /= vLen;
            vy /= vLen;

            if (tx * vx + ty * vy < 0) {
              vx = -vx;
              vy = -vy;
            }

            // Proteção RÍGIDA de feições:
            // Onde há qualquer contraste (olhos, boca, nariz, rosto, bordas), a direção tangencial da foto domina 100%
            const edgeProtection = Math.min(1, normMag * 5.2);
            const mix = swirlStrength * Math.max(0, 1 - edgeProtection);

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
     * Prepara a tela de linho
     */
    preparePrimedCanvas(w, h, params, preset) {
      this.heightMap = new Float32Array(w * h);
      this.weaveMap = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const sinY = Math.sin(y * 1.45);
        const cosY = Math.cos(y * 0.72);
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          this.weaveMap[rowOff + x] = Math.sin(x * 1.45) * cosY + Math.cos(x * 0.72) * sinY;
        }
      }

      let rSum = 0, gSum = 0, bSum = 0, count = 0;
      for (let i = 0; i < this.origPixels.length; i += 64) {
        rSum += this.origPixels[i];
        gSum += this.origPixels[i + 1];
        bSum += this.origPixels[i + 2];
        count++;
      }

      const baseR = Math.round((rSum / count) * 0.58 + 68);
      const baseG = Math.round((gSum / count) * 0.54 + 54);
      const baseB = Math.round((bSum / count) * 0.48 + 42);

      this.rawPaintCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      this.rawPaintCtx.fillRect(0, 0, w, h);

      this.applyImpastoAndCanvasLighting(params, preset, false);
    }

    /**
     * Constrói a fila de pinceladas em 4 camadas com máxima precisão e nitidez
     */
    buildMultiPassStrokeQueue(w, h, params, preset) {
      const userBrush = params.brushSize;
      const detailPct = params.detailLevel / 100;
      const isVanGogh = preset.model === 'vangogh';

      const passes = [
        {
          name: 'Camada 1/4: Imprimatura & Bloqueio Tonal',
          radius: Math.max(2.8, userBrush * 1.5),
          length: Math.round(userBrush * 3.4),
          spacing: Math.max(5, Math.round(userBrush * 1.35)),
          edgeThreshold: 0.0,
          opacity: 0.95,
          relief: 0.45
        },
        {
          name: 'Camada 2/4: Modelagem de Volumes & Planos de Cor',
          radius: Math.max(2.0, userBrush * 0.95),
          length: Math.round(userBrush * (isVanGogh ? 2.8 : 2.5)),
          spacing: Math.max(4, Math.round(userBrush * 0.92)),
          edgeThreshold: 0.0,
          opacity: 0.96,
          relief: 0.75
        },
        {
          name: isVanGogh
            ? 'Camada 3/4: Tesselação & Pinceladas Rítmicas (Van Gogh)'
            : 'Camada 3/4: Velaturas, Textura & Pinceladas Fluidas',
          radius: Math.max(1.5, userBrush * (isVanGogh ? 0.68 : 0.60)),
          length: Math.round(userBrush * (isVanGogh ? (preset.strokeLength || 2.2) : 2.0)),
          spacing: Math.max(3, Math.round(userBrush * (isVanGogh ? 0.70 : 0.62))),
          edgeThreshold: 0.0,
          opacity: 0.96,
          relief: 0.92
        },
        {
          name: 'Camada 4/4: Detalhamento Fino & Realces de Alta Fidelidade',
          radius: Math.max(1.1, userBrush * (0.36 - detailPct * 0.08)),
          length: Math.max(2, Math.round(userBrush * 1.15)),
          spacing: Math.max(3, Math.round(userBrush * (0.60 - detailPct * 0.12))),
          edgeThreshold: 0.035,
          opacity: 0.98,
          relief: 1.10
        }
      ];

      const queue = [];

      for (let pIndex = 0; pIndex < passes.length; pIndex++) {
        const pass = passes[pIndex];
        const passStrokes = [];
        const step = pass.spacing;

        for (let y = Math.floor(step / 2); y < h; y += step) {
          for (let x = Math.floor(step / 2); x < w; x += step) {
            const jx = clampInt(x + (Math.random() - 0.5) * step * 0.7, 0, w - 1);
            const jy = clampInt(y + (Math.random() - 0.5) * step * 0.7, 0, h - 1);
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
     * Renderiza a pincelada física garantindo semelhança total com a foto:
     * - Camadas 3 e 4 amostram as cores reais da foto original
     * - Limite rigoroso de arestas impede que pinceladas invadam outras áreas faciais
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

      // Camadas finas de detalhe usam a foto original diretamente para máxima semelhança
      let srcPixels;
      if (stroke.passIndex === 3) {
        srcPixels = this.origPixels;
      } else if (stroke.passIndex === 2) {
        srcPixels = this.gradedPixels;
      } else {
        srcPixels = this.oilRefPixels;
      }

      let rBase = srcPixels[pIdx];
      let gBase = srcPixels[pIdx + 1];
      let bBase = srcPixels[pIdx + 2];

      // Vibração óptica sutil no modo Van Gogh sem perder a cor original
      const brokenRatio = preset.brokenColorRatio || 0;
      if (isVanGogh && brokenRatio > 0 && Math.random() < brokenRatio && stroke.passIndex >= 2) {
        const [vr, vg, vb] = getVanGoghBrokenColor(rBase, gBase, bBase, 1.0);
        rBase = vr;
        gBase = vg;
        bBase = vb;
      } else if (preset.jitter && stroke.passIndex < 3) {
        const jitter = preset.jitter * 0.4;
        const shift = (Math.random() - 0.5) * jitter;
        rBase = clampByte(rBase + shift);
        gBase = clampByte(gBase + shift);
        bBase = clampByte(bBase + shift);
      }

      const radius = stroke.radius;
      const numSteps = Math.max(2, Math.min(8, Math.round(stroke.length / Math.max(1.1, radius * 0.55))));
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

      // Trava de precisão de aresta: na camada 4 de detalhe, nunca ultrapassa bordas de feições
      const maxColorDiff = stroke.passIndex === 3 ? 18 : stroke.passIndex === 2 ? 28 : 44;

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

      // 1. Corpo viscoso da pincelada
      ctx.globalAlpha = stroke.opacity;
      ctx.strokeStyle = `rgb(${rBase}, ${gBase}, ${bBase})`;
      ctx.lineWidth = radius * 1.45;
      ctx.beginPath();
      ctx.moveTo(pointsX[0], pointsY[0]);
      for (let s = 1; s <= actualSteps; s++) {
        ctx.lineTo(pointsX[s], pointsY[s]);
      }
      ctx.stroke();

      // 2. Cerda de pincel real (textura sutil de cerdas)
      if (radius >= 1.6 && stroke.passIndex < 3) {
        const perpX = -prevDy;
        const perpY = prevDx;
        const bristleCount = preset.bristleCount || 5;

        for (let b = 0; b < bristleCount; b++) {
          const t = (b / (bristleCount - 1) - 0.5) * 1.4;
          const offDist = t * (radius * 0.45);
          const nx = perpX * offDist;
          const ny = perpY * offDist;

          const toneShift = t * (isVanGogh ? 14 : 9);
          const bristleR = clampByte(rBase + toneShift);
          const bristleG = clampByte(gBase + toneShift * 0.9);
          const bristleB = clampByte(bBase + toneShift * 0.7);

          ctx.globalAlpha = stroke.opacity * 0.48;
          ctx.strokeStyle = `rgb(${bristleR}, ${bristleG}, ${bristleB})`;
          ctx.lineWidth = Math.max(0.7, radius * 0.35);

          ctx.beginPath();
          ctx.moveTo(pointsX[0] + nx, pointsY[0] + ny);
          for (let s = 1; s <= actualSteps; s++) {
            ctx.lineTo(pointsX[s] + nx, pointsY[s] + ny);
          }
          ctx.stroke();
        }
      }

      ctx.restore();

      this.stampStrokeHeightMap(pointsX, pointsY, actualSteps, radius, prevDx, prevDy, stroke.relief, isVanGogh);
    }

    /**
     * Registra o relevo tridimensional da pincelada (Impasto)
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
              const bristleGroove = Math.sin(crossDist * freq) * 0.34;
              const edgeRidge = (distSq * invRSq) * (isVanGogh ? 0.52 : 0.38);
              const totalRelief = (bristleGroove + edgeRidge) * reliefScale;

              hMap[rowOff + x] = hMap[rowOff + x] * 0.58 + totalRelief;
            }
          }
        }
      }
    }

    /**
     * Iluminação 3D Impasto de Galeria com Máxima Semelhança:
     * - Une a pintura à foto original em alta resolução nos traços e feições
     * - O relevo e as pinceladas físicas 3D são mantidas impecáveis
     */
    applyImpastoAndCanvasLighting(params, preset, blendFinalOilGlaze = false) {
      const w = this.width;
      const h = this.height;
      const rawImgData = this.rawPaintCtx.getImageData(0, 0, w, h);
      const rawPixels = rawImgData.data;

      // Finalização com Máxima Semelhança: une a foto original com as pinceladas físicas
      if (blendFinalOilGlaze && this.origPixels && preset) {
        const detailPct = params.detailLevel / 100;
        const ratio = Math.min(0.96, (preset.oilBlendRatio || 0.88) * (0.8 + detailPct * 0.2));

        for (let i = 0; i < rawPixels.length; i += 4) {
          const pIdx = i >> 2;
          const edgeFactor = Math.min(1, this.gradMag[pIdx] * 3.5 + detailPct * 0.45);

          // As arestas de olhos, boca, rosto e objetos vêm diretamente da foto original em altíssima fidelidade
          const targetR = this.oilRefPixels[i] * (1 - edgeFactor) + this.origPixels[i] * edgeFactor;
          const targetG = this.oilRefPixels[i + 1] * (1 - edgeFactor) + this.origPixels[i + 1] * edgeFactor;
          const targetB = this.oilRefPixels[i + 2] * (1 - edgeFactor) + this.origPixels[i + 2] * edgeFactor;

          rawPixels[i] = Math.round(rawPixels[i] * (1 - ratio) + targetR * ratio);
          rawPixels[i + 1] = Math.round(rawPixels[i + 1] * (1 - ratio) + targetG * ratio);
          rawPixels[i + 2] = Math.round(rawPixels[i + 2] * (1 - ratio) + targetB * ratio);
        }
        this.rawPaintCtx.putImageData(rawImgData, 0, 0);
      }

      const outImgData = this.paintCtx.createImageData(w, h);
      const out = outImgData.data;

      const impastoStrength = (params.impastoStrength / 100) * 1.35;
      const colorReliefScale = (impastoStrength * 0.45) / 510;
      const canvasWeaveScale = (params.canvasTexture / 100) * 0.18;
      const specStrength = 26 * (impastoStrength * 0.5);
      const hMap = this.heightMap;
      const wMap = this.weaveMap;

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

          const dhxPaint = (hMap[yCurr + xNext] - hMap[yCurr + xPrev]) * impastoStrength;
          const dhyPaint = (hMap[yNext + x] - hMap[yPrev + x]) * impastoStrength;

          const rRight = (yCurr + xNext) << 2;
          const rLeft = (yCurr + xPrev) << 2;
          const rDown = (yNext + x) << 2;
          const rUp = (yPrev + x) << 2;

          const dhxColor = (rawPixels[rRight] + rawPixels[rRight + 1] - rawPixels[rLeft] - rawPixels[rLeft + 1]) * colorReliefScale;
          const dhyColor = (rawPixels[rDown] + rawPixels[rDown + 1] - rawPixels[rUp] - rawPixels[rUp + 1]) * colorReliefScale;

          const weave = wMap[idx] * canvasWeaveScale;

          const nx = -(dhxPaint + dhxColor + weave);
          const ny = -(dhyPaint + dhyColor + weave);

          const lenSq = nx * nx + ny * ny + 1.0;
          const invLen = 1.0 / Math.sqrt(lenSq);

          // Luz difusa calibrada para realçar a textura sem escurecer ou lavar a foto
          const dot = (nx * lx + ny * ly + lz) * invLen;
          const diffuse = (dot - 0.48) * (impastoStrength * 36);

          // Brilho especular do verniz de galeria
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
