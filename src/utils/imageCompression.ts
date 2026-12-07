/**
 * Client-side image compression and validation helpers for Servisoft GSM
 * showcase images stored in Firestore (/site_media/{slot}).
 * Strict byte ceiling matches firebase-blueprint.json (maxLength: 350000).
 */

export type SiteMediaSlot = 'hero' | 'diag' | 'license';

export interface SiteMediaEntry {
  slot: SiteMediaSlot;
  imageData: string;
  altText: string;
  isCustom: boolean;
}

export type SiteMediaMap = Record<SiteMediaSlot, SiteMediaEntry>;

export const SITE_MEDIA_MAX_CHARS = 300_000;
export const SITE_MEDIA_TARGET_CHARS = 210_000;

export const SITE_MEDIA_SLOT_META: Record<
  SiteMediaSlot,
  {
    label: string;
    description: string;
    defaultAlt: string;
    maxWidth: number;
    maxHeight: number;
  }
> = {
  hero: {
    label: 'Portada principal (Inicio)',
    description: 'Imagen panorámica destacada en la parte superior de la página.',
    defaultAlt: 'Estación de trabajo técnica Servisoft GSM',
    maxWidth: 1280,
    maxHeight: 720,
  },
  diag: {
    label: 'Muestra 1: Diagnóstico lógico y firmware',
    description: 'Tarjeta izquierda de la sección de precisión técnica en Inicio.',
    defaultAlt: 'Diagnóstico de placa base y recuperación de firmware',
    maxWidth: 960,
    maxHeight: 680,
  },
  license: {
    label: 'Muestra 2: Licencias y renovaciones',
    description: 'Tarjeta derecha de la sección de licencias digitales en Inicio.',
    defaultAlt: 'Gestión de licencias digitales y tarjetas inteligentes GSM',
    maxWidth: 960,
    maxHeight: 680,
  },
};

export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  approxKb: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer el archivo de imagen seleccionado.'));
    img.src = src;
  });
}

export async function compressDeviceImage(
  file: File,
  slot: SiteMediaSlot
): Promise<CompressedImageResult> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error('La imagen seleccionada supera los 20 MB. Elige una imagen más ligera.');
  }

  const meta = SITE_MEDIA_SLOT_META[slot];
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(objectUrl);
    const naturalW = img.naturalWidth || img.width || meta.maxWidth;
    const naturalH = img.naturalHeight || img.height || meta.maxHeight;

    let scale = Math.min(1, meta.maxWidth / naturalW, meta.maxHeight / naturalH);
    let targetW = Math.max(120, Math.round(naturalW * scale));
    let targetH = Math.max(120, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Tu navegador no pudo procesar la imagen seleccionada.');
    }

    const mimeCandidates = ['image/webp', 'image/jpeg'];
    const qualities = [0.84, 0.72, 0.58, 0.45];

    for (let dimPass = 0; dimPass < 4; dimPass++) {
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const mime of mimeCandidates) {
        for (const quality of qualities) {
          const dataUrl = canvas.toDataURL(mime, quality);
          if (dataUrl.startsWith('data:image/') && dataUrl.length <= SITE_MEDIA_TARGET_CHARS) {
            return {
              dataUrl,
              width: targetW,
              height: targetH,
              approxKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
            };
          }
        }
      }

      scale *= 0.8;
      targetW = Math.max(320, Math.round(naturalW * scale));
      targetH = Math.max(200, Math.round(naturalH * scale));
    }

    const fallbackUrl = canvas.toDataURL('image/jpeg', 0.4);
    if (fallbackUrl.length > SITE_MEDIA_MAX_CHARS) {
      throw new Error('La imagen sigue siendo demasiado pesada tras optimizarla. Prueba otra imagen.');
    }

    return {
      dataUrl: fallbackUrl,
      width: targetW,
      height: targetH,
      approxKb: Math.max(1, Math.round((fallbackUrl.length * 0.75) / 1024)),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
