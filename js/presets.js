/**
 * Atelier Óleo — Configurações dos Modelos de Pintura:
 * 1. Pintura a Óleo Clássica (Fine Art / Realismo de Galeria)
 * 2. Pintura Estilo Van Gogh (Pós-Impressionismo / Turbilhões Rítmicos)
 */

window.AtelierOleo = window.AtelierOleo || {};

window.AtelierOleo.STYLE_PRESETS = {
  // ==========================================
  // MODELO 1: PINTURA A ÓLEO CLÁSSICA
  // ==========================================
  oil_classic: {
    id: 'oil_classic',
    name: 'Óleo Clássico (Galeria)',
    model: 'oil',
    brushSize: 5,
    detailLevel: 92,
    strokeCurvature: 75,
    swirlIntensity: 0,
    impastoStrength: 65,
    canvasTexture: 35,
    colorVibrance: 25,
    warmthShift: 10,
    jitter: 4,
    oilBlendRatio: 0.85,
    brokenColorRatio: 0.05,
    bristleCount: 6,
    strokeLength: 2.8,
    desc: 'Pinceladas suaves guiadas pelos contornos reais da foto, acabamento fino e relevo sutil de galeria.'
  },

  oil_portrait: {
    id: 'oil_portrait',
    name: 'Óleo Retrato (Alta Fidelidade)',
    model: 'oil',
    brushSize: 3,
    detailLevel: 96,
    strokeCurvature: 65,
    swirlIntensity: 0,
    impastoStrength: 50,
    canvasTexture: 25,
    colorVibrance: 20,
    warmthShift: 8,
    jitter: 2,
    oilBlendRatio: 0.90,
    brokenColorRatio: 0.02,
    bristleCount: 5,
    strokeLength: 2.0,
    desc: 'Máxima precisão e nitidez para rostos e olhos, com traços finos de marta e velaturas translúcidas.'
  },

  oil_impasto: {
    id: 'oil_impasto',
    name: 'Óleo Alla Prima (Espátula)',
    model: 'oil',
    brushSize: 7,
    detailLevel: 84,
    strokeCurvature: 80,
    swirlIntensity: 0,
    impastoStrength: 90,
    canvasTexture: 45,
    colorVibrance: 35,
    warmthShift: 12,
    jitter: 7,
    oilBlendRatio: 0.75,
    brokenColorRatio: 0.08,
    bristleCount: 7,
    strokeLength: 3.4,
    desc: 'Pinceladas largas e encorpadas com alto relevo de tinta a óleo fresca aplicada com espátula.'
  },

  // ==========================================
  // MODELO 2: PINTURA ESTILO VAN GOGH
  // ==========================================
  vangogh_starry: {
    id: 'vangogh_starry',
    name: 'Van Gogh: Noite Estrelada',
    model: 'vangogh',
    brushSize: 5,
    detailLevel: 88,
    strokeCurvature: 92,
    swirlIntensity: 82,
    impastoStrength: 88,
    canvasTexture: 35,
    colorVibrance: 45,
    warmthShift: 5,
    jitter: 14,
    oilBlendRatio: 0.68,
    brokenColorRatio: 0.32,
    bristleCount: 5,
    strokeLength: 2.4,
    desc: 'Turbilhões cósmicos hipnóticos, paleta azul-cobalto e ouro radiante com pinceladas rítmicas em ondas.'
  },

  vangogh_sunflowers: {
    id: 'vangogh_sunflowers',
    name: 'Van Gogh: Girassóis & Arles',
    model: 'vangogh',
    brushSize: 5,
    detailLevel: 86,
    strokeCurvature: 85,
    swirlIntensity: 68,
    impastoStrength: 85,
    canvasTexture: 40,
    colorVibrance: 52,
    warmthShift: 22,
    jitter: 12,
    oilBlendRatio: 0.70,
    brokenColorRatio: 0.30,
    bristleCount: 5,
    strokeLength: 2.2,
    desc: 'Cores quentes e solares de Arles com vibração de amarelos, ocres e toques contrastantes de verde esmeralda.'
  },

  vangogh_portrait: {
    id: 'vangogh_portrait',
    name: 'Van Gogh: Retrato Expressivo',
    model: 'vangogh',
    brushSize: 4,
    detailLevel: 90,
    strokeCurvature: 88,
    swirlIntensity: 72,
    impastoStrength: 82,
    canvasTexture: 35,
    colorVibrance: 40,
    warmthShift: 10,
    jitter: 10,
    oilBlendRatio: 0.74,
    brokenColorRatio: 0.24,
    bristleCount: 5,
    strokeLength: 2.0,
    desc: 'Pinceladas rítmicas densas moldando o rosto com fidelidade às feições e turbilhão dinâmico ao redor.'
  }
};

// Aliases para retrocompatibilidade
window.AtelierOleo.STYLE_PRESETS.atelier = window.AtelierOleo.STYLE_PRESETS.oil_classic;
window.AtelierOleo.STYLE_PRESETS.vangogh = window.AtelierOleo.STYLE_PRESETS.vangogh_starry;

window.AtelierOleo.utils = {
  clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v | 0;
  },

  clampInt(v, min, max) {
    return v < min ? min : v > max ? max : v | 0;
  },

  clampFloat(v, min, max) {
    return v < min ? min : v > max ? max : v;
  },

  shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  },

  /**
   * Converte RGB para HSV
   */
  rgbToHsv(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;

    if (max !== min) {
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [h, s, v];
  },

  /**
   * Converte HSV para RGB
   */
  hsvToRgb(h, s, v) {
    let r, g, b;
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);

    switch (i % 6) {
      case 0: r = v; g = t; b = p; break;
      case 1: r = q; g = v; b = p; break;
      case 2: r = p; g = v; b = t; break;
      case 3: r = p; g = q; b = v; break;
      case 4: r = t; g = p; b = v; break;
      case 5: r = v; g = p; b = q; break;
    }
    return [
      Math.round(r * 255),
      Math.round(g * 255),
      Math.round(b * 255)
    ];
  },

  /**
   * Gera uma vibração cromática óptica (Broken Color / Taches de Van Gogh)
   * baseada na paleta histórica de Van Gogh (Cobalto, Ocre, Amarelo Cromo, Esmeralda, Vermelho Cádmio).
   */
  getVanGoghBrokenColor(r, g, b, intensity = 1.0) {
    const [h, s, v] = this.rgbToHsv(r, g, b);

    // Se a cor for muito escura ou muito desaturada, faça apenas um ajuste de tom
    if (v < 0.12 || s < 0.15) {
      const delta = (Math.random() - 0.5) * 28 * intensity;
      return [
        this.clampByte(r + delta),
        this.clampByte(g + delta * 0.7),
        this.clampByte(b + delta * 1.3)
      ];
    }

    // Salto cromático de Van Gogh:
    // Azuis -> toques de amarelo ouro ou violeta
    // Amarelos -> toques de azul cobalto ou verde esmeralda
    // Verdes -> toques de ocre ou carmim
    let targetHue = h;
    const roll = Math.random();

    if (h >= 0.55 && h <= 0.75) {
      // Tons azuis / celestes
      targetHue = roll < 0.45 ? 0.13 : (h + (Math.random() - 0.5) * 0.12 + 1) % 1; // amarelo ouro ou vibração azul/índigo
    } else if (h >= 0.08 && h <= 0.22) {
      // Tons amarelos / alaranjados
      targetHue = roll < 0.4 ? 0.6 : (h + (Math.random() - 0.5) * 0.12 + 1) % 1; // azul cobalto ou vibração ocre
    } else if (h > 0.22 && h < 0.45) {
      // Tons verdes / oliva
      targetHue = roll < 0.4 ? 0.04 : (h + (Math.random() - 0.5) * 0.12 + 1) % 1; // carmim/ocre ou vibração esmeralda
    } else {
      // Vermelhos / tons de pele
      targetHue = roll < 0.35 ? 0.14 : (h + (Math.random() - 0.5) * 0.08 + 1) % 1; // ocre dourado
    }

    const newH = (targetHue + 1) % 1;
    const newS = Math.min(1, Math.max(0.25, s * (0.85 + Math.random() * 0.3)));
    const newV = Math.min(1, Math.max(0.18, v * (0.88 + Math.random() * 0.24)));

    const [vr, vg, vb] = this.hsvToRgb(newH, newS, newV);
    const blend = 0.55 * intensity;

    return [
      Math.round(r * (1 - blend) + vr * blend),
      Math.round(g * (1 - blend) + vg * blend),
      Math.round(b * (1 - blend) + vb * blend)
    ];
  }
};
