/**
 * Atelier Óleo — Configurações dos Modelos de Pintura:
 * 1. Pintura a Óleo Clássica (Belas Artes / Realismo de Galeria com Máxima Fidelidade à Foto)
 * 2. Pintura Estilo Van Gogh (Pós-Impressionismo com Máxima Fidelidade e Pinceladas Rítmicas)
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
    brushSize: 4,
    detailLevel: 95,
    strokeCurvature: 70,
    swirlIntensity: 0,
    impastoStrength: 65,
    canvasTexture: 30,
    colorVibrance: 10,
    warmthShift: 2,
    jitter: 2,
    oilBlendRatio: 0.88,
    brokenColorRatio: 0.0,
    bristleCount: 6,
    strokeLength: 2.6,
    desc: 'Alta semelhança e nitidez com a foto original, pinceladas fluidas e relevo 3D de galeria.'
  },

  oil_portrait: {
    id: 'oil_portrait',
    name: 'Óleo Retrato (Alta Fidelidade)',
    model: 'oil',
    brushSize: 3,
    detailLevel: 98,
    strokeCurvature: 60,
    swirlIntensity: 0,
    impastoStrength: 55,
    canvasTexture: 25,
    colorVibrance: 6,
    warmthShift: 0,
    jitter: 1,
    oilBlendRatio: 0.94,
    brokenColorRatio: 0.0,
    bristleCount: 5,
    strokeLength: 2.0,
    desc: 'Máxima precisão e fidelidade fotográfica a rostos, olhos e expressões com traços finos de marta.'
  },

  oil_impasto: {
    id: 'oil_impasto',
    name: 'Óleo Alla Prima (Espátula)',
    model: 'oil',
    brushSize: 5,
    detailLevel: 90,
    strokeCurvature: 75,
    swirlIntensity: 0,
    impastoStrength: 82,
    canvasTexture: 38,
    colorVibrance: 15,
    warmthShift: 4,
    jitter: 4,
    oilBlendRatio: 0.82,
    brokenColorRatio: 0.02,
    bristleCount: 7,
    strokeLength: 3.0,
    desc: 'Pinceladas mais encorpadas com alto relevo de tinta a óleo fresca mantendo a foto reconhecível.'
  },

  // ==========================================
  // MODELO 2: PINTURA ESTILO VAN GOGH
  // ==========================================
  vangogh_starry: {
    id: 'vangogh_starry',
    name: 'Van Gogh: Noite Estrelada',
    model: 'vangogh',
    brushSize: 4,
    detailLevel: 92,
    strokeCurvature: 85,
    swirlIntensity: 62,
    impastoStrength: 80,
    canvasTexture: 32,
    colorVibrance: 18,
    warmthShift: 0,
    jitter: 4,
    oilBlendRatio: 0.82,
    brokenColorRatio: 0.10,
    bristleCount: 5,
    strokeLength: 2.2,
    desc: 'Pinceladas rítmicas de Van Gogh preservando com alta precisão os contornos e cores reais da foto.'
  },

  vangogh_sunflowers: {
    id: 'vangogh_sunflowers',
    name: 'Van Gogh: Girassóis & Arles',
    model: 'vangogh',
    brushSize: 4,
    detailLevel: 92,
    strokeCurvature: 80,
    swirlIntensity: 52,
    impastoStrength: 80,
    canvasTexture: 35,
    colorVibrance: 20,
    warmthShift: 6,
    jitter: 4,
    oilBlendRatio: 0.82,
    brokenColorRatio: 0.10,
    bristleCount: 5,
    strokeLength: 2.1,
    desc: 'Luz quente e vibrante de Arles com pinceladas rítmicas em relevo mantendo total semelhança com a foto.'
  },

  vangogh_portrait: {
    id: 'vangogh_portrait',
    name: 'Van Gogh: Retrato Expressivo',
    model: 'vangogh',
    brushSize: 3,
    detailLevel: 96,
    strokeCurvature: 78,
    swirlIntensity: 45,
    impastoStrength: 75,
    canvasTexture: 30,
    colorVibrance: 12,
    warmthShift: 2,
    jitter: 2,
    oilBlendRatio: 0.88,
    brokenColorRatio: 0.06,
    bristleCount: 5,
    strokeLength: 1.9,
    desc: 'Retrato no estilo de Van Gogh com fidelidade rigorosa às feições, olhar e identidade da pessoa.'
  }
};

// Aliases para retrocompatibilidade
window.AtelierOleo.STYLE_PRESETS.atelier = window.AtelierOleo.STYLE_PRESETS.oil_classic;
window.AtelierOleo.STYLE_PRESETS.vangogh = window.AtelierOleo.STYLE_PRESETS.vangogh_starry;

// ==========================================
// FUNÇÕES UTILITÁRIAS PARA FÍSICA DE PINTURA
// ==========================================
function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function clampInt(v, min, max) {
  return v < min ? min : v > max ? max : v | 0;
}

function clampFloat(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

/**
 * Converte RGB para HSV
 */
function rgbToHsv(r, g, b) {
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
}

/**
 * Converte HSV para RGB
 */
function hsvToRgb(h, s, v) {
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
}

/**
 * Gera uma vibração cromática óptica (Broken Color / Taches de Van Gogh)
 * que preserva 100% da identidade da cor original e do tom da foto.
 * Totalmente seguro contra perdas de contexto de 'this'.
 */
function getVanGoghBrokenColor(r, g, b, intensity = 1.0) {
  const [h, s, v] = rgbToHsv(r, g, b);
  const tempNudge = (Math.random() - 0.5) * 10 * intensity;
  const lumNudge = (Math.random() - 0.5) * 0.07 * intensity;
  const satNudge = (Math.random() - 0.5) * 0.08 * intensity;

  const newH = (h + (Math.random() - 0.5) * 0.02 * intensity + 1) % 1;
  const newS = Math.min(1, Math.max(0, s + satNudge));
  const newV = Math.min(1, Math.max(0, v + lumNudge));

  const [vr, vg, vb] = hsvToRgb(newH, newS, newV);
  const blend = 0.45;

  return [
    clampByte(Math.round(r * (1 - blend) + (vr + tempNudge) * blend)),
    clampByte(Math.round(g * (1 - blend) + vg * blend)),
    clampByte(Math.round(b * (1 - blend) + (vb - tempNudge * 0.7) * blend))
  ];
}

window.AtelierOleo.utils = {
  clampByte,
  clampInt,
  clampFloat,
  shuffleArray,
  rgbToHsv,
  hsvToRgb,
  getVanGoghBrokenColor
};
