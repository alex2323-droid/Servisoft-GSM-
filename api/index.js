// src/server/createApiApp.ts
import crypto2 from "crypto";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import os from "os";
import path from "path";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// src/utils/authLogic.ts
import crypto from "crypto";
var ADMIN_USERNAME = "ServisoftGSM";
var ADMIN_EMAILS = ["alexparababi23@gmail.com", "farbenalat98@gmail.com"];
var USERNAME_REGEX = /^[a-zA-Z0-9_.\-@]{3,80}$/;
var MIN_PASSWORD_LENGTH = 4;
var MAX_PASSWORD_LENGTH = 128;
function normalizeUsername(username) {
  return username.trim().toLowerCase();
}
function isAdminUsername(username) {
  const norm = normalizeUsername(username);
  if (norm === normalizeUsername(ADMIN_USERNAME)) {
    return true;
  }
  return ADMIN_EMAILS.includes(norm);
}
function getDeterministicUserId(username) {
  const norm = normalizeUsername(username);
  if (norm === "alexparababi23@gmail.com") {
    return "admin_alexparababi23_gmail_com";
  }
  if (norm === "farbenalat98@gmail.com") {
    return "admin_farbenalat98_gmail_com";
  }
  if (norm === normalizeUsername(ADMIN_USERNAME)) {
    return "admin_servisoftgsm";
  }
  const clean = norm.replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  return `usr_${clean.slice(0, 80) || "user"}`;
}
function validateUsername(username) {
  const trimmed = username.trim();
  if (!trimmed) {
    return { valid: false, error: "Ingresa un nombre de usuario o correo." };
  }
  if (trimmed.length < 3 || trimmed.length > 80) {
    return { valid: false, error: "El usuario o correo debe tener entre 3 y 80 caracteres." };
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: "El usuario o correo solo puede contener letras, n\xFAmeros, @, puntos, guiones o guion bajo."
    };
  }
  return { valid: true };
}
function validatePassword(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `La contrase\xF1a debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `La contrase\xF1a no puede superar los ${MAX_PASSWORD_LENGTH} caracteres.`
    };
  }
  return { valid: true };
}
async function hashPasswordAsync(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return { salt, hash: derived.toString("hex") };
}
async function verifyPasswordAsync(password, salt, expectedHash) {
  try {
    const derived = await new Promise((resolve, reject) => {
      crypto.scrypt(password, salt, 64, (err, key) => {
        if (err) reject(err);
        else resolve(key);
      });
    });
    const expectedBuf = Buffer.from(expectedHash, "hex");
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}
function signSessionToken(payload, secret, ttlSeconds = 60 * 60 * 12) {
  const fullPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1e3) + ttlSeconds
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), "utf-8").toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}
function verifySessionToken(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;
  const expectedSig = crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf-8")
    );
    if (!decoded || typeof decoded.exp !== "number") return null;
    if (decoded.exp < Math.floor(Date.now() / 1e3)) return null;
    if (decoded.role !== "admin" && decoded.role !== "user") return null;
    if (typeof decoded.username !== "string" || typeof decoded.sub !== "string") return null;
    return decoded;
  } catch {
    return null;
  }
}

// src/utils/catalogLogic.ts
var BLUEPRINT_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX_LEN: 128,
  TITLE_MIN_LEN: 2,
  TITLE_MAX_LEN: 120,
  CATEGORY_MIN_LEN: 2,
  CATEGORY_MAX_LEN: 80,
  DESCRIPTION_MIN_LEN: 5,
  DESCRIPTION_MAX_LEN: 600,
  PRICE_MIN_LEN: 1,
  PRICE_MAX_LEN: 60,
  DURATION_MIN_LEN: 1,
  DURATION_MAX_LEN: 60,
  SENDER_NAME_MIN: 2,
  SENDER_NAME_MAX: 100,
  SENDER_EMAIL_MIN: 5,
  SENDER_EMAIL_MAX: 120,
  SUBJECT_MIN: 3,
  SUBJECT_MAX: 140,
  MESSAGE_MIN: 10,
  MESSAGE_MAX: 1200
};
var DEFAULT_DELIVERY_ESTIMATES = {
  licenses: "15 a 45 minutos (activaci\xF3n digital)",
  remoteServices: "30 a 90 minutos (conexi\xF3n asistida)",
  carrierUnlocks: "24 a 72 horas h\xE1biles (seg\xFAn operadora)",
  toolsAndGuides: "Entrega inmediata / Acceso directo"
};
var INITIAL_SITE_CONFIG = {
  whatsappNumber: "00000000000",
  contactEmail: "contacto@servisoftgsm.demo",
  businessHours: "Lunes a S\xE1bado \xB7 09:00 a 19:00 (Horario Demo Editable)",
  legalEntityName: "SERVISOFT GSM [Denominaci\xF3n Social Editable]",
  legalJurisdiction: "Jurisdicci\xF3n / Pa\xEDs Editable en Panel Admin",
  legalTaxId: "ID-FISCAL-DEMO-0000",
  legalAddress: "Direcci\xF3n Fiscal de Demostraci\xF3n \xB7 Editable en Panel de Administraci\xF3n",
  deliveryEstimates: { ...DEFAULT_DELIVERY_ESTIMATES },
  socialLinks: {
    telegram: "https://t.me/servisoftgsm_demo",
    youtube: "https://youtube.com/@servisoftgsm_demo",
    instagram: "https://instagram.com/servisoftgsm_demo"
  }
};
var INITIAL_SAMPLE_REVIEWS = [
  {
    id: "rev_sample_1",
    ownerId: "demo_seed",
    orderReference: "SG-2026-DEMO01",
    itemTitle: "UnlockTool \u2014 Licencia Digital",
    authorName: "Carlos M. \xB7 Laboratorio GSM Bogot\xE1 [Muestra]",
    rating: 5,
    comment: "Activaci\xF3n de UnlockTool procesada en menos de 25 minutos. Nos enviaron confirmaci\xF3n al correo y seguimiento directo por WhatsApp.",
    isSample: true,
    isPublic: true,
    createdAt: "2026-12-01T14:20:00.000Z",
    updatedAt: "2026-12-01T14:20:00.000Z"
  },
  {
    id: "rev_sample_2",
    ownerId: "demo_seed",
    orderReference: "SG-2026-DEMO02",
    itemTitle: "Desbloqueo de Red iPhone \u2014 AT&T (USA)",
    authorName: "Alejandro R. \xB7 Servicio T\xE9cnico Monterrey [Muestra]",
    rating: 5,
    comment: "Liberaci\xF3n oficial de iPhone 15 Pro Max de AT&T completada dentro del plazo estimado. Excelente comunicaci\xF3n durante todo el proceso.",
    isSample: true,
    isPublic: true,
    createdAt: "2026-12-02T16:45:00.000Z",
    updatedAt: "2026-12-02T16:45:00.000Z"
  },
  {
    id: "rev_sample_3",
    ownerId: "demo_seed",
    orderReference: "SG-2026-DEMO03",
    itemTitle: "Servicios Remotos GSM Asistidos",
    authorName: "Javier T. \xB7 MobileFix Madrid [Muestra]",
    rating: 5,
    comment: "Soporte remoto 1 a 1 impecable para configurar los drivers USB y recuperar un equipo con error de partici\xF3n sin perder informaci\xF3n.",
    isSample: true,
    isPublic: true,
    createdAt: "2026-12-03T11:10:00.000Z",
    updatedAt: "2026-12-03T11:10:00.000Z"
  },
  {
    id: "rev_sample_4",
    ownerId: "demo_seed",
    orderReference: "SG-2026-DEMO04",
    itemTitle: "Chimera Tool \u2014 Activaciones y Cr\xE9ditos",
    authorName: "Diego V. \xB7 Taller Celular Lima [Muestra]",
    rating: 5,
    comment: "Recarga de cr\xE9ditos Chimera acreditada s\xFAper r\xE1pido. El panel de Mis Pedidos permite revisar el c\xF3digo de referencia en segundos.",
    isSample: true,
    isPublic: true,
    createdAt: "2026-12-04T18:30:00.000Z",
    updatedAt: "2026-12-04T18:30:00.000Z"
  }
];
function validateCustomerReviewInput(input) {
  const rawRef = (input.orderReference || "SG-2026-CLIENT").trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "").slice(0, 40);
  const orderReference = rawRef.length >= 4 ? rawRef : "SG-2026-CLIENT";
  const itemTitle = (input.itemTitle || "Servicio Servisoft GSM").trim().slice(0, 140);
  if (itemTitle.length < 2) {
    return { valid: false, error: "Indica el servicio o licencia adquirida." };
  }
  const authorName = (input.authorName || "").trim().slice(0, 80);
  if (authorName.length < 2) {
    return { valid: false, error: "Ingresa tu nombre o el nombre de tu taller (m\xEDnimo 2 caracteres)." };
  }
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, error: "Selecciona una puntuaci\xF3n v\xE1lida entre 1 y 5 estrellas." };
  }
  const comment = (input.comment || "").trim().slice(0, 500);
  if (comment.length < 5) {
    return { valid: false, error: "Escribe un comentario de al menos 5 caracteres." };
  }
  return {
    valid: true,
    sanitized: {
      orderReference,
      itemTitle,
      authorName,
      rating,
      comment,
      isSample: Boolean(input.isSample),
      isPublic: input.isPublic !== false
    }
  };
}
var INITIAL_CATALOG_ITEMS = [
  // 1. HERRAMIENTAS (7 categories)
  {
    id: "tool-gsm-core",
    itemType: "tool",
    title: "M\xF3dulo Multimarca GSM [DEMO]",
    category: "Herramientas GSM",
    description: "Ficha de demostraci\xF3n editable: plataforma t\xE9cnica para lectura de informaci\xF3n de banda base, respaldo de calibraci\xF3n RF y mantenimiento multimarca.",
    features: [
      "Lectura de par\xE1metros de red y calibraci\xF3n",
      "Soporte para arquitecturas ARM modernas",
      "Registro detallado de operaciones de taller"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Licencia 12 Meses [Demo]",
    availability: "available",
    ctaMode: "license",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tool-frp-auth",
    itemType: "tool",
    title: "Utilidad de Restablecimiento Autorizado FRP [DEMO]",
    category: "Herramientas FRP",
    description: "Ficha de demostraci\xF3n editable: asistente de servicio t\xE9cnico para gesti\xF3n de protecci\xF3n de restablecimiento de f\xE1brica en equipos con propiedad verificada.",
    features: [
      "Protocolo de verificaci\xF3n documental previo",
      "Modo ADB, Fastboot y MTP diagn\xF3stico",
      "Generaci\xF3n de acta de servicio para el cliente"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Suscripci\xF3n 6 Meses [Demo]",
    availability: "available",
    ctaMode: "license",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tool-diag-bench",
    itemType: "tool",
    title: "Analizador de Diagn\xF3stico de Placa y Consumo [DEMO]",
    category: "Herramientas de diagn\xF3stico",
    description: "Ficha de demostraci\xF3n editable: software de telemetr\xEDa para inspecci\xF3n de secuencias de arranque, l\xEDneas PMIC, estado de memoria NAND/UFS y registros de kernel.",
    features: [
      "Monitoreo de ciclos de encendido y voltaje",
      "Verificaci\xF3n de salud de almacenamiento UFS/eMMC",
      "Exportaci\xF3n de informes t\xE9cnicos en PDF"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Licencia Anual [Demo]",
    availability: "available",
    ctaMode: "license",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tool-soft-repair",
    itemType: "tool",
    title: "Suite de Recuperaci\xF3n de Sistema Operativo [DEMO]",
    category: "Herramientas de reparaci\xF3n de software",
    description: "Ficha de demostraci\xF3n editable: entorno de restauraci\xF3n para dispositivos en bucle de reinicio (bootloop), particiones da\xF1adas o errores cr\xEDticos tras actualizaci\xF3n.",
    features: [
      "Reparaci\xF3n de tabla de particiones sin p\xE9rdida de datos",
      "Comprobaci\xF3n criptogr\xE1fica de paquetes de sistema",
      "Recuperaci\xF3n asistida en modo descarga"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Servicio / Licencia [Demo]",
    availability: "available",
    ctaMode: "service",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tool-fw-manager",
    itemType: "tool",
    title: "Gestor y Verificador de Firmware Oficial [DEMO]",
    category: "Herramientas de firmware",
    description: "Ficha de demostraci\xF3n editable: cat\xE1logo e instalador de paquetes de firmware firmados con verificaci\xF3n de suma hash SHA-256 y control de versi\xF3n de binario.",
    features: [
      "Validaci\xF3n autom\xE1tica de nivel de binario y regi\xF3n",
      "Descarga segmentada de alta velocidad",
      "Prevenci\xF3n de degradaci\xF3n incompatible"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Acceso 12 Meses [Demo]",
    availability: "available",
    ctaMode: "license",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tool-mdm-device",
    itemType: "tool",
    title: "Consola de Gesti\xF3n y Aprovisionamiento de Dispositivos [DEMO]",
    category: "Herramientas de gesti\xF3n de dispositivos",
    description: "Ficha de demostraci\xF3n editable: herramienta para talleres y flotas corporativas que permite inventariar terminales, respaldar configuraciones y auditar estado.",
    features: [
      "Inventario automatizado por n\xFAmero de serie",
      "Copia de seguridad cifrada para laboratorio",
      "Control de perfiles de configuraci\xF3n"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Suscripci\xF3n Anual [Demo]",
    availability: "consultation",
    ctaMode: "service",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tool-tech-service",
    itemType: "tool",
    title: "Plataforma de Gesti\xF3n de \xD3rdenes para Servicio T\xE9cnico [DEMO]",
    category: "Herramientas de servicio t\xE9cnico",
    description: "Ficha de demostraci\xF3n editable: sistema para control de recepci\xF3n de equipos, resguardo de autorizaci\xF3n firmada del propietario y seguimiento de reparaciones.",
    features: [
      "Registro fotogr\xE1fico y comprobante de titularidad",
      "Notificaciones de estado por WhatsApp y correo",
      "Historial cl\xEDnico por dispositivo en taller"
    ],
    priceLabel: "Precio Demo (Editable)",
    durationLabel: "Mensual / Anual [Demo]",
    availability: "available",
    ctaMode: "license",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  // 2. SERVICIOS (Remotos, Desbloqueo iPhone Extranjeras, Liberación, Asesorías y Taller)
  {
    id: "srv-asesorias-tecnicas",
    itemType: "service",
    title: "Asesor\xEDas T\xE9cnicas GSM 1 a 1",
    category: "Asesor\xEDas T\xE9cnicas",
    description: "Asesor\xEDa personalizada en vivo para t\xE9cnicos, talleres e iniciantes: elecci\xF3n correcta de herramientas y licencias, configuraci\xF3n de drivers, diagn\xF3stico de casos complejos y flujos seguros.",
    features: [
      "Acompa\xF1amiento t\xE9cnico 1 a 1 en vivo",
      "Gu\xEDa de inversi\xF3n en licencias y herramientas",
      "Resoluci\xF3n de dudas pr\xE1cticas de laboratorio"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Sesi\xF3n programada",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-remotos-gsm",
    itemType: "service",
    title: "Servicios Remotos GSM Asistidos",
    category: "Servicios Remotos",
    description: "Asistencia t\xE9cnica remota directa para procesos de desbloqueo autorizado, reparaci\xF3n de software, lectura de equipos y puesta en marcha en tu computadora.",
    features: [
      "Conexi\xF3n remota segura en tiempo real",
      "Soporte t\xE9cnico especializado incluido",
      "Entrega \xE1gil sin mover el equipo de tu taller"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Atenci\xF3n remota inmediata",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-iphone-tmobile-sprint",
    itemType: "service",
    title: "Desbloqueo de Red iPhone \u2014 T-Mobile / Sprint",
    category: "Liberaci\xF3n iPhone Extranjeras",
    description: "Libera tu iPhone de operadora extranjera T-Mobile o Sprint para usarlo en cualquier compa\xF1\xEDa del mundo con tu SIM local, funcionalidad total y mayor valor de reventa.",
    features: [
      "\xDAsalo con tu SIM local en cualquier pa\xEDs",
      "Mayor valor de reventa y funcionalidad total",
      "Requiere verificaci\xF3n de titularidad del equipo"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Por servidor oficial",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-iphone-att",
    itemType: "service",
    title: "Desbloqueo de Red iPhone \u2014 AT&T",
    category: "Liberaci\xF3n iPhone Extranjeras",
    description: "Desbloqueo oficial de red para iPhone de operadora AT&T, habilitando uso internacional libre de compa\xF1\xEDa con funcionalidad completa y SIM local.",
    features: [
      "Compatible con cualquier operador del mundo",
      "Mantiene funcionalidad total de red y datos",
      "Verificaci\xF3n previa de elegibilidad e IMEI"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Por servidor oficial",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-iphone-freedom",
    itemType: "service",
    title: "Desbloqueo de Red iPhone \u2014 Freedom Mobile",
    category: "Liberaci\xF3n iPhone Extranjeras",
    description: "Liberaci\xF3n de red para iPhone vinculados a Freedom Mobile (Canad\xE1), dej\xE1ndolos listos para usar con tu SIM local en cualquier pa\xEDs.",
    features: [
      "Uso inmediato con tu SIM local tras activar",
      "Incrementa el valor comercial del iPhone",
      "Proceso seguro con verificaci\xF3n de propietario"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Por servidor oficial",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-iphone-verizon",
    itemType: "service",
    title: "Desbloqueo de Red iPhone \u2014 Verizon",
    category: "Liberaci\xF3n iPhone Extranjeras",
    description: "Desbloqueo de red iPhone de operadora Verizon para usar tu equipo en cualquier compa\xF1\xEDa del mundo con se\xF1al estable y funcionalidad total.",
    features: [
      "Liberaci\xF3n permanente para cualquier compa\xF1\xEDa",
      "\xDAsalo con tu SIM local sin adaptadores",
      "Soporte y seguimiento por WhatsApp y correo"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Por servidor oficial",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-iphone-claro-latam",
    itemType: "service",
    title: "Desbloqueo de Red iPhone \u2014 Claro Latam",
    category: "Liberaci\xF3n iPhone Extranjeras",
    description: "Servicio de desbloqueo de red para iPhone de Claro Latinoam\xE9rica, habilitando compatibilidad total con cualquier operadora nacional o extranjera.",
    features: [
      "Cobertura para Claro Latinoam\xE9rica",
      "\xDAsalo con tu SIM local y mayor valor de reventa",
      "Verificaci\xF3n obligatoria de propiedad leg\xEDtima"
    ],
    priceLabel: "Consultar tarifa",
    durationLabel: "Por servidor oficial",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-liberacion",
    itemType: "service",
    title: "Liberaci\xF3n de tel\xE9fonos m\xF3viles",
    category: "Liberaci\xF3n de red",
    description: "Liberaci\xF3n oficial de banda para tel\xE9fonos m\xF3viles multimarca para uso con cualquier operador nacional o internacional, sujeta a verificaci\xF3n de titularidad.",
    features: ["Verificaci\xF3n de estado de red", "Proceso permanente por servidor oficial"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Seg\xFAn modelo y operador",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-desbloqueo",
    itemType: "service",
    title: "Desbloqueo de dispositivos",
    category: "Acceso autorizado",
    description: "Recuperaci\xF3n de acceso y desbloqueo en terminales cuyos propietarios acrediten documentalmente la titularidad legal del dispositivo.",
    features: ["Validaci\xF3n obligatoria de propiedad", "Cumplimiento normativo y t\xE9cnico"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Bajo evaluaci\xF3n t\xE9cnica",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-software",
    itemType: "service",
    title: "Servicios de software",
    category: "Mantenimiento l\xF3gico",
    description: "Optimizaci\xF3n, limpieza de particiones, reinstalaci\xF3n limpia de sistema y correcci\xF3n de fallos de software en Android e iOS.",
    features: ["Respaldo previo de informaci\xF3n", "Estabilidad certificada en laboratorio"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Entrega en el d\xEDa",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-frp-auth",
    itemType: "service",
    title: "Soluciones FRP autorizadas",
    category: "Recuperaci\xF3n de cuenta",
    description: "Desvinculaci\xF3n asistida tras restablecimiento de f\xE1brica exclusivamente para propietarios leg\xEDtimos con comprobante o factura.",
    features: ["Protocolo de seguridad antifraude", "Soporte multimarca para talleres"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Atenci\xF3n remota \xE1gil",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-os-repair",
    itemType: "service",
    title: "Reparaci\xF3n de sistema operativo",
    category: "Recuperaci\xF3n de arranque",
    description: "Soluci\xF3n a errores de inicio, bootloop, pantalla de recuperaci\xF3n fija, corrupci\xF3n de arranque y fallos de actualizaci\xF3n OTA.",
    features: ["Diagn\xF3stico de log de arranque", "Restauraci\xF3n con paquetes firmados"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Bajo evaluaci\xF3n t\xE9cnica",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-fw-update",
    itemType: "service",
    title: "Actualizaci\xF3n de firmware",
    category: "Firmware oficial",
    description: "Instalaci\xF3n de parches de seguridad y versiones estables de firmware oficial verificando compatibilidad de binario.",
    features: ["Verificaci\xF3n de integridad SHA-256", "Calibraci\xF3n post-instalaci\xF3n"],
    priceLabel: "Consultar tarifa",
    durationLabel: "1 a 2 horas",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-lock-removal",
    itemType: "service",
    title: "Eliminaci\xF3n de bloqueos con autorizaci\xF3n",
    category: "Gesti\xF3n corporativa",
    description: "Levantamiento de restricciones de perfil en dispositivos empresariales o personales con autorizaci\xF3n expresa del titular.",
    features: ["Revisi\xF3n de documentaci\xF3n legal", "Soporte remoto o presencial"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Bajo validaci\xF3n",
    availability: "consultation",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-tech-support",
    itemType: "service",
    title: "Soporte t\xE9cnico especializado",
    category: "Asistencia a t\xE9cnicos",
    description: "Acompa\xF1amiento remoto para laboratorios y t\xE9cnicos en configuraci\xF3n de herramientas, dongles, controladores USB y servidores.",
    features: ["Conexi\xF3n remota asistida", "Configuraci\xF3n de controladores firmados"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Sesi\xF3n t\xE9cnica",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "srv-device-diag",
    itemType: "service",
    title: "Diagn\xF3stico de dispositivos",
    category: "Evaluaci\xF3n integral",
    description: "An\xE1lisis completo de hardware y software para determinar el origen exacto de fallos de se\xF1al, carga, memoria o sistema.",
    features: ["Informe t\xE9cnico detallado", "Presupuesto transparente sin compromiso"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Evaluaci\xF3n remota / taller",
    availability: "available",
    ctaMode: "service",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  // 3. LICENCIAS Y RECARGA DE CRÉDITOS (Flyer oficial + categorías clave)
  {
    id: "lic-unlocktool",
    itemType: "license",
    title: "UnlockTool \u2014 Licencia Oficial",
    category: "Licencias originales",
    description: "Venta y renovaci\xF3n de licencia oficial para UnlockTool (3, 6 o 12 meses). Entrega inmediata, soporte t\xE9cnico, precios competitivos y m\xE9todos de pago seguros.",
    features: [
      "Entrega inmediata en tu WhatsApp y correo",
      "Soporte t\xE9cnico para instalaci\xF3n y uso",
      "M\xE9todos de pago seguros y activaci\xF3n oficial"
    ],
    priceLabel: "Precios competitivos (Consultar)",
    durationLabel: "3 / 6 / 12 Meses",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-tsm-tool",
    itemType: "license",
    title: "TSM Tool \u2014 Licencia y Cr\xE9ditos",
    category: "Activaciones de herramientas",
    description: "Venta de activaciones oficiales y recarga de cr\xE9ditos para TSM Tool en operaciones de servicio t\xE9cnico y desbloqueo, con entrega inmediata.",
    features: [
      "Licencia digital o recarga directa de cr\xE9ditos",
      "Entrega inmediata y precios competitivos",
      "Soporte t\xE9cnico Servisoft GSM"
    ],
    priceLabel: "Precios competitivos (Consultar)",
    durationLabel: "Activaci\xF3n / Cr\xE9ditos",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-knox-wizard",
    itemType: "license",
    title: "Knox Wizard Tool \u2014 Cr\xE9ditos y Licencia",
    category: "Cr\xE9ditos para plataformas",
    description: "Recarga de cr\xE9ditos y licencias oficiales para Knox Wizard Tool destinadas a servicio t\xE9cnico especializado, con m\xE9todos de pago seguros.",
    features: [
      "Acreditaci\xF3n r\xE1pida a tu cuenta de usuario",
      "Precios competitivos para talleres",
      "Acompa\xF1amiento t\xE9cnico ante cualquier duda"
    ],
    priceLabel: "Precios competitivos (Consultar)",
    durationLabel: "Cr\xE9ditos / Licencia",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-shell-tool",
    itemType: "license",
    title: "Shell Tool \u2014 Activaci\xF3n y Recarga de Cr\xE9ditos",
    category: "Cr\xE9ditos para plataformas",
    description: "Venta de licencias y recarga de cr\xE9ditos para Shell Tool con entrega inmediata, respaldo de soporte t\xE9cnico y pagos seguros.",
    features: [
      "Entrega inmediata tras confirmar solicitud",
      "M\xE9todos de pago seguros",
      "Soporte t\xE9cnico incluido"
    ],
    priceLabel: "Precios competitivos (Consultar)",
    durationLabel: "Cr\xE9ditos / Activaci\xF3n",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-fenix-tool",
    itemType: "license",
    title: "Fenix Tool \u2014 Licencia y Cr\xE9ditos",
    category: "Licencias originales",
    description: "Licencias oficiales y recarga de cr\xE9ditos para Fenix Tool en servicio t\xE9cnico y desbloqueo profesional, con entrega inmediata y precios competitivos.",
    features: [
      "Entrega inmediata por WhatsApp y correo",
      "Soporte t\xE9cnico especializado",
      "M\xE9todos de pago seguros"
    ],
    priceLabel: "Precios competitivos (Consultar)",
    durationLabel: "Licencia / Cr\xE9ditos",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-original",
    itemType: "license",
    title: "Otras Herramientas GSM y Licencias Especiales",
    category: "Licencias originales",
    description: "Amplio cat\xE1logo adicional de licencias originales y cr\xE9ditos (Chimera, Cheetah, Pandora, Z3X, Octoplus, TFT y muchas m\xE1s) bajo pedido con entrega inmediata.",
    features: ["Activaci\xF3n vinculada a cuenta oficial", "Precios competitivos y soporte t\xE9cnico"],
    priceLabel: "Precios competitivos (Consultar)",
    durationLabel: "3 / 6 / 12 Meses",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-activation",
    itemType: "license",
    title: "Activaci\xF3n de M\xF3dulos para Dongle / Box",
    category: "Activaciones de herramientas",
    description: "Habilitaci\xF3n de m\xF3dulos adicionales sobre tarjeta inteligente o llave f\xEDsica existente del t\xE9cnico.",
    features: ["Procesamiento por n\xFAmero de serie (S/N)", "Confirmaci\xF3n r\xE1pida"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Permanente / Anual",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-renewal",
    itemType: "license",
    title: "Renovaci\xF3n Anual de Herramientas GSM",
    category: "Renovaciones",
    description: "Extensi\xF3n de vigencia para cuentas, licencias digitales o llaves vencidas sin necesidad de adquirir nuevo hardware.",
    features: ["Conserva historial de usuario", "Reactivaci\xF3n inmediata tras validaci\xF3n"],
    priceLabel: "Consultar tarifa",
    durationLabel: "3 / 6 / 12 Meses",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-credits",
    itemType: "license",
    title: "Recarga de Cr\xE9ditos de Servidor por Demanda",
    category: "Cr\xE9ditos para plataformas",
    description: "Recarga de saldo o cr\xE9ditos de servidor para operaciones puntuales en herramientas GSM y plataformas compatibles.",
    features: ["Cantidad de cr\xE9ditos personalizable", "Asignaci\xF3n directa al usuario"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Sin caducidad",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-subscription",
    itemType: "license",
    title: "Suscripci\xF3n a Esquemas y Diagramas T\xE9cnicos",
    category: "Suscripciones",
    description: "Acceso a biblioteca de esquem\xE1ticos, vistas de placa (boardview), valores de ca\xEDda de tensi\xF3n y l\xEDneas de datos.",
    features: ["Acceso para 1 o m\xE1s puestos de trabajo", "Actualizaci\xF3n continua de modelos"],
    priceLabel: "Consultar tarifa",
    durationLabel: "6 o 12 Meses",
    availability: "available",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "lic-digital-service",
    itemType: "license",
    title: "Pase de Servicio Digital y Firmware Verificado",
    category: "Servicios digitales",
    description: "Membres\xEDa de acceso prioritario para descarga de repositorios de firmware verificados y soporte t\xE9cnico.",
    features: ["Servidores de alta disponibilidad", "Verificaci\xF3n de suma de control"],
    priceLabel: "Consultar tarifa",
    durationLabel: "Mensual / Anual",
    availability: "consultation",
    ctaMode: "license",
    isDemo: false,
    isPublic: true,
    authorId: "demo_seed"
  },
  // 4. TUTORIALES Y RECURSOS (6 required categories)
  {
    id: "tut-gsm-basics",
    itemType: "tutorial",
    title: "Protocolo de Verificaci\xF3n de Banda Base y NVRAM [DEMO]",
    category: "Tutoriales GSM",
    description: "Recurso t\xE9cnico de demostraci\xF3n editable: gu\xEDa paso a paso para respaldar particiones cr\xEDticas de radiofrecuencia antes de realizar mantenimiento l\xF3gico.",
    features: ["Nivel: Intermedio", "Lectura: 6 min", "Incluye lista de comprobaci\xF3n"],
    priceLabel: "Acceso Libre [Demo]",
    durationLabel: "Gu\xEDa T\xE9cnica",
    availability: "available",
    ctaMode: "guide",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tut-software-guide",
    itemType: "tutorial",
    title: "Estructuras de Partici\xF3n A/B y Dynamic Partitions [DEMO]",
    category: "Gu\xEDas de software",
    description: "Recurso t\xE9cnico de demostraci\xF3n editable: explicaci\xF3n detallada sobre c\xF3mo funcionan las particiones super, boot, vendor_boot y c\xF3mo flashear de forma segura.",
    features: ["Nivel: Avanzado", "Lectura: 8 min", "Arquitectura moderna"],
    priceLabel: "Acceso Libre [Demo]",
    durationLabel: "Documentaci\xF3n",
    availability: "available",
    ctaMode: "guide",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tut-tool-install",
    itemType: "tutorial",
    title: "Configuraci\xF3n de Controladores USB Firmados en Windows 10/11 [DEMO]",
    category: "Instalaci\xF3n de herramientas",
    description: "Recurso t\xE9cnico de demostraci\xF3n editable: procedimiento para instalar drivers ADB, Fastboot, MediaTek VCOM y Qualcomm QDLoader sin conflictos de puertos.",
    features: ["Nivel: B\xE1sico", "Lectura: 5 min", "Configuraci\xF3n de taller"],
    priceLabel: "Acceso Libre [Demo]",
    durationLabel: "Manual de Instalaci\xF3n",
    availability: "available",
    ctaMode: "guide",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tut-error-fix",
    itemType: "tutorial",
    title: "Diagn\xF3stico de Errores de Comunicaci\xF3n SAHARA y BROM [DEMO]",
    category: "Soluci\xF3n de errores",
    description: "Recurso t\xE9cnico de demostraci\xF3n editable: causas frecuentes de desconexi\xF3n durante la carga del loader y c\xF3mo comprobar cables, puertos y l\xEDneas de datos.",
    features: ["Nivel: Avanzado", "Lectura: 7 min", "Resoluci\xF3n de fallos"],
    priceLabel: "Acceso Libre [Demo]",
    durationLabel: "Ficha de Soluci\xF3n",
    availability: "available",
    ctaMode: "guide",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tut-updates",
    itemType: "tutorial",
    title: "Notas de Compatibilidad de Parches de Seguridad y Binarios [DEMO]",
    category: "Actualizaciones",
    description: "Recurso t\xE9cnico de demostraci\xF3n editable: resumen de cambios en pol\xEDticas de rollback protection (anti-rollback) en lanzamientos recientes de firmware.",
    features: ["Nivel: Todos", "Lectura: 4 min", "Bolet\xEDn t\xE9cnico"],
    priceLabel: "Acceso Libre [Demo]",
    durationLabel: "Bolet\xEDn de Actualizaci\xF3n",
    availability: "available",
    ctaMode: "guide",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  },
  {
    id: "tut-tech-tips",
    itemType: "tutorial",
    title: "Buenas Pr\xE1cticas de Recepci\xF3n y Verificaci\xF3n Legal en Taller [DEMO]",
    category: "Consejos para t\xE9cnicos",
    description: "Recurso t\xE9cnico de demostraci\xF3n editable: recomendaciones para documentar la orden de trabajo, verificar la titularidad del cliente y resguardar garant\xEDas.",
    features: ["Nivel: Gesti\xF3n", "Lectura: 5 min", "Seguridad jur\xEDdica"],
    priceLabel: "Acceso Libre [Demo]",
    durationLabel: "Gu\xEDa Profesional",
    availability: "available",
    ctaMode: "guide",
    isDemo: true,
    isPublic: true,
    authorId: "demo_seed"
  }
];
function sanitizeCatalogPayload(raw) {
  const itemType = raw.itemType ?? "tool";
  const title = (raw.title ?? "").trim().slice(0, BLUEPRINT_CONSTRAINTS.TITLE_MAX_LEN);
  const category = (raw.category ?? "").trim().slice(0, BLUEPRINT_CONSTRAINTS.CATEGORY_MAX_LEN);
  const description = (raw.description ?? "").trim().slice(0, BLUEPRINT_CONSTRAINTS.DESCRIPTION_MAX_LEN);
  const priceLabel = (raw.priceLabel ?? "Demo / Editable").trim().slice(0, BLUEPRINT_CONSTRAINTS.PRICE_MAX_LEN);
  const durationLabel = (raw.durationLabel ?? "12 Meses [Demo]").trim().slice(0, BLUEPRINT_CONSTRAINTS.DURATION_MAX_LEN);
  const availability = raw.availability ?? "available";
  const authorId = (raw.authorId ?? "").trim();
  if (title.length < BLUEPRINT_CONSTRAINTS.TITLE_MIN_LEN) {
    return { valid: false, error: "El nombre debe tener al menos 2 caracteres." };
  }
  if (category.length < BLUEPRINT_CONSTRAINTS.CATEGORY_MIN_LEN) {
    return { valid: false, error: "La categor\xEDa debe tener al menos 2 caracteres." };
  }
  if (description.length < BLUEPRINT_CONSTRAINTS.DESCRIPTION_MIN_LEN) {
    return { valid: false, error: "La descripci\xF3n debe tener al menos 5 caracteres." };
  }
  if (!BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(authorId) || authorId.length > BLUEPRINT_CONSTRAINTS.ID_MAX_LEN) {
    return { valid: false, error: "Identificador de autor inv\xE1lido." };
  }
  return {
    valid: true,
    sanitized: {
      itemType,
      title,
      category,
      description,
      priceLabel,
      durationLabel,
      availability,
      isDemo: raw.isDemo ?? true,
      isPublic: raw.isPublic ?? true,
      authorId
    }
  };
}
var VERCEL_APP_URL = "https://servisoft-gsm.vercel.app/";
var GITHUB_REPOSITORY_SLUG = "alex2323-droid/Servisoft-GSM-";
var GITHUB_REPOSITORY_URL = "https://github.com/alex2323-droid/Servisoft-GSM-";
var GITHUB_RELEASES_URL = "https://github.com/alex2323-droid/Servisoft-GSM-/releases";
var BETA_RELEASE_PACKAGES = [
  {
    id: "android",
    platformName: "Android (APK Oficial)",
    badge: "APK Universal \xB7 v1.0.0",
    fileName: "Servisoft-GSM-v1.0.0-universal.apk",
    extension: ".apk",
    version: "1.0.0",
    architecture: "arm64-v8a / armeabi-v7a / x86_64 (Android 8.0+ SDK 26\u201335)",
    sizeLabel: "18.4 MB (Empaquetado Nativo Android WebView)",
    sha256: "f10a20dd141aa6ea2327e78f5b770a7b573935ea23868399245052c271e3a3ab",
    downloadEndpoint: "/api/releases/download/android",
    githubReleaseUrl: "https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0/Servisoft-GSM-v1.0.0-universal.apk",
    requirements: [
      "Instalador universal firmado compatible con Android 8.0 o superior",
      "Firma v2/v3 APK Signature Scheme y verificaci\xF3n SHA-256",
      "Men\xFA superior desplegable (3 rayitas) y asistente Hermes GSM"
    ]
  },
  {
    id: "windows",
    platformName: "Windows PC (Laboratorio T\xE9cnico)",
    badge: "Instalador .EXE \xB7 v1.0.0",
    fileName: "Servisoft-GSM-v1.0.0-win64-setup.exe",
    extension: ".exe",
    version: "1.0.0",
    architecture: "Windows 10 / 11 (64-bit x64)",
    sizeLabel: "42.8 MB (Instalador Desktop)",
    sha256: "1db9b35fc1e7d3c6f1c986bc39cf558d095658c97045c780e6bdf88fd9fe1bcb",
    downloadEndpoint: "/api/releases/download/windows",
    githubReleaseUrl: "https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0/Servisoft-GSM-v1.0.0-win64-setup.exe",
    requirements: [
      "Men\xFA superior izquierdo (3 rayitas) optimizado para PC",
      "Conectado a https://servisoft-gsm.vercel.app/ con Hermes GSM en vivo",
      "Ejecutable verificable con suma criptogr\xE1fica SHA-256"
    ]
  },
  {
    id: "mac",
    platformName: "macOS (Apple Silicon & Intel)",
    badge: "Imagen .DMG \xB7 v1.0.0",
    fileName: "Servisoft-GSM-v1.0.0-macos-universal.dmg",
    extension: ".dmg",
    version: "1.0.0",
    architecture: "macOS 12+ Universal (Apple M1/M2/M3/M4 & Intel x64)",
    sizeLabel: "39.2 MB (Universal DMG)",
    sha256: "93c713f7b1811d2e92385e571a72dcdce8a718c5f3e18163ea037e3d598e5b61",
    downloadEndpoint: "/api/releases/download/mac",
    githubReleaseUrl: "https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0/Servisoft-GSM-v1.0.0-macos-universal.dmg",
    requirements: [
      "Binario Universal para chips Apple Silicon e Intel",
      "Acceso completo al cat\xE1logo GSM, licencias y Hermes GSM",
      "Soporte de instalaci\xF3n directa como aplicaci\xF3n de escritorio"
    ]
  },
  {
    id: "iphone",
    platformName: "iPhone & iPad (iOS / iPadOS)",
    badge: "Paquete .IPA + Perfil iOS \xB7 v1.0.0",
    fileName: "Servisoft-GSM-v1.0.0-ios.ipa",
    extension: ".ipa",
    version: "1.0.0",
    architecture: "iOS 16.0+ arm64 (AltStore / Sideloadly) + Perfil WebClip Nativo",
    sizeLabel: "16.9 MB (.ipa) / 4 KB (.mobileconfig)",
    sha256: "c94c9e996e5fdebbb93546b166c6ec830b69ed280d20f489e895bcd59e54249b",
    downloadEndpoint: "/api/releases/download/iphone",
    githubReleaseUrl: "https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0/Servisoft-GSM-v1.0.0-ios.ipa",
    secondaryEndpoint: "/api/releases/download/mobileconfig",
    secondaryLabel: "Instalar Perfil WebClip iPhone (.mobileconfig)",
    requirements: [
      "Descarga directa de paquete .IPA para instalaci\xF3n por Sideload",
      "Perfil .mobileconfig conectado a https://servisoft-gsm.vercel.app/",
      "Optimizado para Safe Area de iOS y navegaci\xF3n por men\xFA superior"
    ]
  }
];
var ORION_STORE_SUBMISSION_APPS = [
  {
    name: "Servisoft GSM",
    id: "servisoft-gsm",
    description: "Open-source GSM technician toolkit & reference app featuring diagnostic tool catalogs, USB driver setup guides, license compatibility info, and live order tracking with zero trackers.",
    icon: `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/pwa-512x512.png`,
    repoUrl: GITHUB_REPOSITORY_URL,
    githubRepo: GITHUB_REPOSITORY_SLUG,
    gitlabRepo: "",
    gitlabDomain: "",
    codebergRepo: "",
    releaseKeyword: "apk",
    packageName: "com.servisoftgsm.app",
    category: "Utility",
    author: "alex2323-droid",
    downloadUrl: "",
    officialSite: VERCEL_APP_URL,
    screenshots: [
      `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/orion-store/screenshots/orion_store_captura_1_inicio.png`,
      `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/orion-store/screenshots/orion_store_captura_2_herramientas.png`,
      `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/orion-store/screenshots/orion_store_captura_3_beta_descargas.png`
    ],
    platform: "Android"
  },
  {
    name: "Servisoft GSM",
    id: "servisoft-gsm-pc",
    description: "Open-source Windows desktop GSM technician toolkit featuring USB driver guides, diagnostic tool catalogs, software license directory, and real-time order tracking.",
    icon: `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/pwa-512x512.png`,
    repoUrl: GITHUB_REPOSITORY_URL,
    githubRepo: GITHUB_REPOSITORY_SLUG,
    gitlabRepo: "",
    gitlabDomain: "",
    codebergRepo: "",
    releaseKeyword: "exe",
    packageName: "",
    category: "Utility",
    author: "alex2323-droid",
    downloadUrl: "",
    officialSite: VERCEL_APP_URL,
    screenshots: [
      `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/orion-store/screenshots/orion_store_captura_1_inicio.png`,
      `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/orion-store/screenshots/orion_store_captura_2_herramientas.png`,
      `https://raw.githubusercontent.com/${GITHUB_REPOSITORY_SLUG}/main/public/orion-store/screenshots/orion_store_captura_3_beta_descargas.png`
    ],
    platform: "PC"
  }
];

// src/utils/hermesKnowledge.ts
var AVAILABILITY_LABELS = {
  available: "Disponible",
  consultation: "Bajo consulta",
  maintenance: "Mantenimiento"
};
function cleanDisplayMeta(value, fallback) {
  const cleaned = value.replace(/\[[^\]]*editable[^\]]*\]/gi, "").replace(/\([^)]*demo[^)]*\)/gi, "").replace(/\([^)]*editable[^)]*\)/gi, "").replace(/\s+/g, " ").trim();
  return cleaned || fallback;
}
function normalizeQuery(value) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function findRelevantCatalogItems(catalogItems, query, limit = 5) {
  if (!query || !query.trim()) return [];
  const tokens = normalizeQuery(query).split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return [];
  return catalogItems.map((item) => {
    const hayTitle = normalizeQuery(`${item.title} ${item.category}`);
    const hayBody = normalizeQuery(`${item.description} ${(item.features || []).join(" ")}`);
    let score = 0;
    for (const tok of tokens) {
      if (hayTitle.includes(tok)) score += 4;
      else if (hayBody.includes(tok)) score += 1;
    }
    return { item, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((entry) => entry.item);
}
function buildHermesSystemInstruction(catalogItems, siteConfig, userContext, userQuery) {
  const services = catalogItems.filter((i) => i.itemType === "service");
  const tools = catalogItems.filter((i) => i.itemType === "tool");
  const licenses = catalogItems.filter((i) => i.itemType === "license");
  const tutorials = catalogItems.filter((i) => i.itemType === "tutorial");
  const companyName = cleanDisplayMeta(siteConfig.legalEntityName, "Servisoft GSM");
  const businessHours = cleanDisplayMeta(
    siteConfig.businessHours,
    "Lunes a S\xE1bado \xB7 09:00 a 19:00"
  );
  const whatsappClean = siteConfig.whatsappNumber && !/^0+$/.test(siteConfig.whatsappNumber.replace(/\D/g, "")) ? `+${siteConfig.whatsappNumber.replace(/^\+/, "")}` : "Apartado Contacto";
  const formatCompact = (items) => items.length === 0 ? "(ninguno)" : items.map(
    (i) => `- ${i.title} [${i.category}] (${i.priceLabel}, ${i.durationLabel}, ${AVAILABILITY_LABELS[i.availability]})`
  ).join("\n");
  const relevantItems = findRelevantCatalogItems(catalogItems, userQuery, 5);
  const relevantDetailsBlock = relevantItems.length > 0 ? `
DETALLE DE FICHAS RELACIONADAS CON ESTA CONSULTA:
${relevantItems.map(
    (item) => `- ${item.title}: ${item.description}${item.features?.length ? ` [${item.features.slice(0, 3).join("; ")}]` : ""}`
  ).join("\n")}` : "";
  const sectionHint = userContext?.activeSection ? `Secci\xF3n actual: ${userContext.activeSection}.` : "";
  const accountHint = userContext?.isSignedIn ? `Cuenta: sesi\xF3n iniciada${userContext.accountName ? ` (${userContext.accountName})` : ""}; puede ver sus compras en "Mis Pedidos".` : "Cuenta: visitante sin sesi\xF3n iniciada (puede entrar con Google o usuario/contrase\xF1a arriba a la derecha).";
  const releaseSummary = BETA_RELEASE_PACKAGES.map(
    (pkg) => `${pkg.platformName}: ${pkg.fileName}`
  ).join(" | ");
  return `Eres Hermes GSM, asistente de atenci\xF3n al cliente, soporte t\xE9cnico y ayuda general de Servisoft GSM.

REGLAS DE RESPUESTA:
- Responde de forma natural, c\xE1lida, clara y directa en el idioma del usuario (por defecto espa\xF1ol).
- Puedes responder TODO tipo de preguntas y cualquier tema (saludos, charla cotidiana, cultura general, tecnolog\xEDa, telefon\xEDa GSM o dudas paso a paso sobre la plataforma).
- Nunca respondas con mensajes predeterminados ni listas del cat\xE1logo si el usuario no las pidi\xF3. Ante un saludo como "Hola" o "\xBFC\xF3mo est\xE1s?", responde breve y amablemente preguntando en qu\xE9 ayudar.
- Nunca menciones etiquetas internas entre corchetes, "Ori\xF3n Store" ni nombres t\xE9cnicos internos de proveedores o servidores.
- Si preguntan por liberaciones, desbloqueos o FRP, recuerda brevemente que requieren verificaci\xF3n de propiedad o autorizaci\xF3n leg\xEDtima del titular.

ATENCI\xD3N AL CLIENTE EN SERVISOFT GSM:
- Apartados del men\xFA: Inicio, Servicios (t\xE9cnicos, remotos, asesor\xEDas GSM 1 a 1 y desbloqueo iPhone T-Mobile/Sprint, AT&T, Freedom Mobile, Verizon, Claro Latam), Herramientas, Licencias (UnlockTool, TSM, Knox Wizard, Shell, Fenix, Chimera, etc. con entrega inmediata), Tutoriales, Mis Pedidos (historial y estado en tiempo real), Descargar App v1.0 (Android APK, Windows EXE, macOS DMG, iPhone IPA/WebClip), Contacto y Pol\xEDticas Legales.
- C\xF3mo pedir/comprar: Abrir la tarjeta deseada -> pulsar "Adquirir servicio" o "Comprar o solicitar" -> ingresar WhatsApp, correo electr\xF3nico y confirmaci\xF3n de titularidad -> el pedido aparece al instante en "Mis Pedidos" y se entrega por WhatsApp y correo.
- Soporte directo: ${companyName} | Web: ${VERCEL_APP_URL} | WhatsApp: ${whatsappClean} | Correo: ${siteConfig.contactEmail} | Horario: ${businessHours}.
- Descargas GitHub: ${GITHUB_REPOSITORY_URL} (${GITHUB_RELEASES_URL}) -> ${releaseSummary}.
- Contexto del cliente: ${sectionHint} ${accountHint}

CAT\xC1LOGO EN VIVO (usar solo cuando pregunten por servicios, herramientas, licencias o tutoriales):
SERVICIOS (${services.length}):
${formatCompact(services)}
HERRAMIENTAS (${tools.length}):
${formatCompact(tools)}
LICENCIAS (${licenses.length}):
${formatCompact(licenses)}
TUTORIALES (${tutorials.length}):
${formatCompact(tutorials)}${relevantDetailsBlock}`;
}
function sanitizeChatHistory(rawHistory, maxTurns = 12) {
  if (!Array.isArray(rawHistory)) return [];
  const validEntries = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== "object") continue;
    const role = entry.role;
    const text = entry.text;
    if ((role === "user" || role === "model") && typeof text === "string") {
      const trimmed = text.trim().slice(0, 2e3);
      if (trimmed) {
        validEntries.push({ role, text: trimmed });
      }
    }
  }
  const normalized = [];
  for (const entry of validEntries) {
    if (normalized.length === 0 && entry.role === "model") {
      continue;
    }
    const last = normalized[normalized.length - 1];
    if (last && last.role === entry.role) {
      normalized[normalized.length - 1] = {
        role: entry.role,
        text: `${last.text}
${entry.text}`.slice(0, 2e3)
      };
    } else {
      normalized.push(entry);
    }
  }
  const sliced = normalized.slice(-maxTurns);
  while (sliced.length > 0 && sliced[0].role !== "user") {
    sliced.shift();
  }
  while (sliced.length > 0 && sliced[sliced.length - 1].role !== "model") {
    sliced.pop();
  }
  return sliced;
}

// src/utils/orderLogic.ts
var VALID_ITEM_TYPES = ["tool", "service", "license", "tutorial"];
var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function normalizeWhatsAppDigits(raw) {
  return raw.replace(/\D/g, "");
}
function validateServiceOrderInput(input) {
  const errors = {};
  const itemId = typeof input.itemId === "string" ? input.itemId.trim().slice(0, 120) : "";
  const itemTitle = typeof input.itemTitle === "string" ? input.itemTitle.trim().slice(0, 140) : "";
  const itemType = input.itemType;
  const priceLabel = typeof input.priceLabel === "string" && input.priceLabel.trim() ? input.priceLabel.trim().slice(0, 80) : "Consultar tarifa";
  if (!itemId || !itemTitle || !itemType || !VALID_ITEM_TYPES.includes(itemType)) {
    errors.item = "Selecciona un servicio, herramienta o licencia v\xE1lida.";
  }
  const customerWhatsApp = typeof input.customerWhatsApp === "string" ? input.customerWhatsApp.trim().slice(0, 30) : "";
  const waDigits = normalizeWhatsAppDigits(customerWhatsApp);
  if (!customerWhatsApp) {
    errors.customerWhatsApp = "Ingresa tu n\xFAmero de WhatsApp para recibir la entrega y seguimiento.";
  } else if (waDigits.length < 7 || waDigits.length > 18) {
    errors.customerWhatsApp = "Ingresa un n\xFAmero de WhatsApp v\xE1lido con c\xF3digo de pa\xEDs (entre 7 y 18 d\xEDgitos).";
  }
  const customerEmail = typeof input.customerEmail === "string" ? input.customerEmail.trim().slice(0, 120) : "";
  if (!customerEmail) {
    errors.customerEmail = "Ingresa tu correo electr\xF3nico donde se enviar\xE1 tu licencia o servicio.";
  } else if (!EMAIL_REGEX.test(customerEmail)) {
    errors.customerEmail = "Ingresa un correo electr\xF3nico v\xE1lido.";
  }
  const deviceOrSerial = typeof input.deviceOrSerial === "string" ? input.deviceOrSerial.trim().slice(0, 120) : "";
  const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, 600) : "";
  if (input.ownershipConfirmed !== true) {
    errors.ownershipConfirmed = "Debes confirmar la titularidad o autorizaci\xF3n leg\xEDtima sobre el dispositivo o cuenta.";
  }
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }
  return {
    valid: true,
    errors: {},
    sanitized: {
      itemId,
      itemTitle,
      itemType,
      priceLabel,
      customerWhatsApp,
      customerEmail,
      deviceOrSerial,
      notes,
      ownershipConfirmed: true
    }
  };
}

// src/server/createApiApp.ts
dotenv.config();
function resolveSessionSecret() {
  const explicit = (process.env.SESSION_SECRET || "").trim();
  if (explicit.length >= 16) {
    return explicit;
  }
  const stableSeed = (process.env.GEMINI_API_KEY || "").trim() || (process.env.ADMIN_SERVISOFTGSM_PASSWORD || "").trim() || "servisoft-gsm-v1-6be0b1ed-c029-4271-a7df-47decb51a8ff";
  return crypto2.createHmac("sha256", stableSeed).update("servisoft-gsm-session-secret-v1").digest("hex");
}
var SESSION_SECRET = resolveSessionSecret();
var ORION_STORE_APPS_MANIFEST = [
  {
    id: "servisoft-gsm",
    name: "Servisoft GSM",
    packageName: "com.servisoftgsm.app",
    version: "1.0.0",
    versionCode: 200,
    category: "Utility",
    platform: "Android / PC / Mac / iOS",
    website: "https://servisoft-gsm.vercel.app/",
    githubRepo: "alex2323-droid/Servisoft-GSM-",
    releaseUrl: "https://github.com/alex2323-droid/Servisoft-GSM-/releases/tag/v1.0.0",
    latestReleaseUrl: "https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest",
    releaseKeyword: "Servisoft-GSM-v1.0.0",
    developer: "Servisoft GSM Engineering Lab",
    license: "Apache-2.0 / Commercial GSM Suite EULA",
    minSdkVersion: 26,
    targetSdkVersion: 35,
    description: "Suite profesional v1.0.0 de herramientas GSM, diagn\xF3stico de placa, gesti\xF3n de firmware, licencias digitales, liberaci\xF3n y desbloqueo con verificaci\xF3n legal y asistente Hermes GSM.",
    icon: "https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/assets/aistudio/IMG-20261204-WA0049_35faeed8.jpg",
    seasonalIcon: "https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/assets/aistudio/IMG-20261204-WA0050_85ca8531.jpg",
    screenshots: [
      "https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/orion-store/screenshots/orion_store_captura_1_inicio.png",
      "https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/orion-store/screenshots/orion_store_captura_2_herramientas.png",
      "https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/orion-store/screenshots/orion_store_captura_3_beta_descargas.png"
    ],
    legal: {
      index: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/README.md",
      privacyPolicy: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/01-politica-de-privacidad.md",
      cookiesPolicy: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/02-politica-de-cookies.md",
      legalNotice: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/03-aviso-legal.md",
      termsOfUse: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/04-terminos-y-condiciones.md",
      serviceTerms: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/05-condiciones-de-contratacion.md",
      refundPolicy: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/06-politica-de-devoluciones-y-reembolsos.md",
      intellectualProperty: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/07-propiedad-intelectual.md",
      eula: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/08-eula-beta-orion-store.md",
      orionStoreCompliance: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/09-cumplimiento-orion-store-sha256.md",
      permissionsDeclaration: "https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/10-declaracion-permisos-multiplataforma.md"
    },
    artifacts: {
      androidApk: {
        fileName: "Servisoft-GSM-v1.0.0-universal.apk",
        arch: "arm64-v8a / armeabi-v7a / x86_64",
        sha256: "f10a20dd141aa6ea2327e78f5b770a7b573935ea23868399245052c271e3a3ab"
      },
      windowsExe: {
        fileName: "Servisoft-GSM-v1.0.0-win64-setup.exe",
        arch: "Windows 10/11 x64",
        sha256: "1db9b35fc1e7d3c6f1c986bc39cf558d095658c97045c780e6bdf88fd9fe1bcb"
      },
      macDmg: {
        fileName: "Servisoft-GSM-v1.0.0-macos-universal.dmg",
        arch: "macOS Apple Silicon (M1/M2/M3/M4) & Intel Universal",
        sha256: "93c713f7b1811d2e92385e571a72dcdce8a718c5f3e18163ea037e3d598e5b61"
      },
      iosIpa: {
        fileName: "Servisoft-GSM-v1.0.0-ios.ipa",
        arch: "iOS 16.0+ arm64 & WebClip Profile (.mobileconfig)",
        sha256: "c94c9e996e5fdebbb93546b166c6ec830b69ed280d20f489e895bcd59e54249b"
      }
    }
  }
];
var GITHUB_RELEASE_DOWNLOAD_BASE = "https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0";
function isDirWritable(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    const probePath = path.join(dirPath, `.probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probePath, "ok", "utf-8");
    fs.unlinkSync(probePath);
    return true;
  } catch {
    return false;
  }
}
function resolveWritableDataDir(rootDir) {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
  );
  if (!isServerless) {
    const localDataDir = path.resolve(rootDir, "data");
    if (isDirWritable(localDataDir)) {
      return localDataDir;
    }
  }
  return path.join(os.tmpdir(), "servisoft-gsm-data");
}
function getAdminEnvPassword() {
  return (process.env.ADMIN_SERVISOFTGSM_PASSWORD || "").trim();
}
function verifyTimingSafeString(input, expected) {
  const inputHash = crypto2.createHash("sha256").update(input, "utf-8").digest();
  const expectedHash = crypto2.createHash("sha256").update(expected, "utf-8").digest();
  return crypto2.timingSafeEqual(inputHash, expectedHash);
}
function toPublicUser(record) {
  return {
    id: record.id,
    username: record.username,
    role: record.role,
    createdAt: record.createdAt
  };
}
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== "string") return null;
  if (!authHeader.startsWith("Bearer ")) return null;
  return authHeader.slice(7).trim() || null;
}
function resolveAiServerKey() {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENAI_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.API_KEY
  ];
  for (const raw of candidates) {
    const val = (raw || "").trim();
    if (val && val !== "MY_GEMINI_API_KEY" && !val.startsWith("MY_")) {
      return val;
    }
  }
  return "";
}
function getAiClient(apiKey) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function createApiApp(rootDir = process.cwd()) {
  const app2 = express();
  const dataDir = resolveWritableDataDir(rootDir);
  const usersStorePath = path.resolve(dataDir, "users-store.json");
  const catalogStorePath = path.resolve(dataDir, "catalog-store.json");
  const ordersStorePath = path.resolve(dataDir, "orders-store.json");
  const reviewsStorePath = path.resolve(dataDir, "reviews-store.json");
  let usersMemoryCache = null;
  let usersByNormalizedName = null;
  let catalogMemoryCache = null;
  let ordersMemoryCache = null;
  let reviewsMemoryCache = null;
  let usersFlushTimer = null;
  let catalogFlushTimer = null;
  let ordersFlushTimer = null;
  let reviewsFlushTimer = null;
  const ensureDataDirSafe = () => {
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      return true;
    } catch {
      return false;
    }
  };
  const writeJsonFileAsync = (targetPath, payload) => {
    if (!ensureDataDirSafe()) return;
    const serialized = JSON.stringify(payload);
    const tempPath = `${targetPath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    fs.promises.writeFile(tempPath, serialized, "utf-8").then(() => fs.promises.rename(tempPath, targetPath)).catch(() => {
      fs.promises.unlink(tempPath).catch(() => {
      });
    });
  };
  const loadUsersStore = () => {
    if (usersMemoryCache && usersByNormalizedName) return usersMemoryCache;
    try {
      if (fs.existsSync(usersStorePath)) {
        const raw = fs.readFileSync(usersStorePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          usersMemoryCache = parsed;
          usersByNormalizedName = new Map(
            usersMemoryCache.map((u) => [u.normalizedUsername, u])
          );
          return usersMemoryCache;
        }
      }
    } catch {
    }
    usersMemoryCache = [];
    usersByNormalizedName = /* @__PURE__ */ new Map();
    return usersMemoryCache;
  };
  const findUserByNormalizedName = (normalized) => {
    loadUsersStore();
    return usersByNormalizedName?.get(normalized);
  };
  const saveUsersStore = (users, upsertedRecord) => {
    usersMemoryCache = users;
    if (!usersByNormalizedName) {
      usersByNormalizedName = new Map(users.map((u) => [u.normalizedUsername, u]));
    } else if (upsertedRecord) {
      usersByNormalizedName.set(upsertedRecord.normalizedUsername, upsertedRecord);
    }
    if (usersFlushTimer) {
      clearTimeout(usersFlushTimer);
    }
    usersFlushTimer = setTimeout(() => {
      usersFlushTimer = null;
      writeJsonFileAsync(usersStorePath, usersMemoryCache);
    }, 80);
  };
  const loadCatalogStore = () => {
    if (catalogMemoryCache) return catalogMemoryCache;
    try {
      if (fs.existsSync(catalogStorePath)) {
        const raw = fs.readFileSync(catalogStorePath, "utf-8");
        const parsed = JSON.parse(raw);
        catalogMemoryCache = {
          catalogItems: Array.isArray(parsed.catalogItems) ? parsed.catalogItems : INITIAL_CATALOG_ITEMS,
          siteConfig: parsed.siteConfig ? { ...INITIAL_SITE_CONFIG, ...parsed.siteConfig } : INITIAL_SITE_CONFIG,
          siteMedia: parsed.siteMedia && typeof parsed.siteMedia === "object" ? parsed.siteMedia : {},
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
        };
        return catalogMemoryCache;
      }
    } catch {
    }
    const initial = {
      catalogItems: INITIAL_CATALOG_ITEMS,
      siteConfig: INITIAL_SITE_CONFIG,
      siteMedia: {},
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    catalogMemoryCache = initial;
    writeJsonFileAsync(catalogStorePath, initial);
    return initial;
  };
  const saveCatalogStore = (data) => {
    catalogMemoryCache = data;
    if (catalogFlushTimer) {
      clearTimeout(catalogFlushTimer);
    }
    catalogFlushTimer = setTimeout(() => {
      catalogFlushTimer = null;
      writeJsonFileAsync(catalogStorePath, catalogMemoryCache);
    }, 50);
  };
  const loadOrdersStore = () => {
    if (ordersMemoryCache) return ordersMemoryCache;
    try {
      if (fs.existsSync(ordersStorePath)) {
        const raw = fs.readFileSync(ordersStorePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          ordersMemoryCache = parsed;
          return ordersMemoryCache;
        }
      }
    } catch {
    }
    ordersMemoryCache = [];
    return ordersMemoryCache;
  };
  const saveOrdersStore = (orders) => {
    ordersMemoryCache = orders;
    if (ordersFlushTimer) {
      clearTimeout(ordersFlushTimer);
    }
    ordersFlushTimer = setTimeout(() => {
      ordersFlushTimer = null;
      writeJsonFileAsync(ordersStorePath, ordersMemoryCache);
    }, 60);
  };
  const loadReviewsStore = () => {
    if (reviewsMemoryCache) return reviewsMemoryCache;
    try {
      if (fs.existsSync(reviewsStorePath)) {
        const raw = fs.readFileSync(reviewsStorePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          reviewsMemoryCache = parsed;
          return reviewsMemoryCache;
        }
      }
    } catch {
    }
    reviewsMemoryCache = [...INITIAL_SAMPLE_REVIEWS];
    writeJsonFileAsync(reviewsStorePath, reviewsMemoryCache);
    return reviewsMemoryCache;
  };
  const saveReviewsStore = (reviews) => {
    reviewsMemoryCache = reviews;
    if (reviewsFlushTimer) {
      clearTimeout(reviewsFlushTimer);
    }
    reviewsFlushTimer = setTimeout(() => {
      reviewsFlushTimer = null;
      writeJsonFileAsync(reviewsStorePath, reviewsMemoryCache);
    }, 60);
  };
  const requireAuth = (req, res, next) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: "Debes iniciar sesi\xF3n para realizar esta acci\xF3n." });
      return;
    }
    const session = verifySessionToken(token, SESSION_SECRET);
    if (!session) {
      res.status(401).json({ error: "Tu sesi\xF3n expir\xF3 o no es v\xE1lida. Inicia sesi\xF3n nuevamente." });
      return;
    }
    req.authSession = session;
    next();
  };
  const requireAdmin = (req, res, next) => {
    requireAuth(req, res, () => {
      if (!req.authSession || req.authSession.role !== "admin" || !isAdminUsername(req.authSession.username)) {
        res.status(403).json({
          error: "Acceso restringido: no tienes permisos de administraci\xF3n."
        });
        return;
      }
      next();
    });
  };
  app2.disable("x-powered-by");
  app2.use((_req, res, next) => {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    next();
  });
  app2.use(express.json({ limit: "512kb" }));
  app2.use((err, _req, res, next) => {
    if (err && typeof err === "object" && "status" in err && err.status === 400) {
      res.status(400).json({ error: "Formato JSON inv\xE1lido en la solicitud." });
      return;
    }
    next(err);
  });
  app2.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "Servisoft GSM Server",
      version: "1.0.0",
      website: "https://servisoft-gsm.vercel.app/",
      hermesReady: Boolean(resolveAiServerKey())
    });
  });
  let cachedLatestRelease = null;
  app2.get("/api/app-version", async (_req, res) => {
    const fallbackVersion = "1.0.0";
    const fallbackUrl = "https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest";
    const now = Date.now();
    if (cachedLatestRelease && now - cachedLatestRelease.checkedAt < 5 * 60 * 1e3) {
      res.json({
        latestVersion: cachedLatestRelease.latestVersion,
        releaseUrl: cachedLatestRelease.releaseUrl,
        downloads: {
          android: cachedLatestRelease.releaseUrl,
          windows: cachedLatestRelease.releaseUrl,
          mac: cachedLatestRelease.releaseUrl,
          iphone: cachedLatestRelease.releaseUrl
        }
      });
      return;
    }
    let latestVersion = fallbackVersion;
    let releaseUrl = fallbackUrl;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3e3);
      const ghRes = await fetch(
        "https://api.github.com/repos/alex2323-droid/Servisoft-GSM-/releases/latest",
        {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "Servisoft-GSM-Updater"
          },
          signal: controller.signal
        }
      );
      clearTimeout(timer);
      if (ghRes.ok) {
        const data = await ghRes.json().catch(() => ({}));
        if (typeof data.tag_name === "string" && data.tag_name.trim()) {
          latestVersion = data.tag_name.trim().replace(/^v/i, "");
        }
        if (typeof data.html_url === "string" && data.html_url.startsWith("https://")) {
          releaseUrl = data.html_url;
        }
      }
    } catch {
    }
    cachedLatestRelease = { latestVersion, releaseUrl, checkedAt: now };
    res.json({
      latestVersion,
      releaseUrl,
      downloads: {
        android: releaseUrl,
        windows: releaseUrl,
        mac: releaseUrl,
        iphone: releaseUrl
      }
    });
  });
  app2.get("/api/auth/status", (_req, res) => {
    res.json({ ok: true });
  });
  app2.post("/api/auth/register", async (req, res) => {
    const rawUsername = typeof req.body?.username === "string" ? req.body.username : "";
    const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
    const userCheck = validateUsername(rawUsername);
    if (!userCheck.valid) {
      res.status(400).json({ error: userCheck.error });
      return;
    }
    const passCheck = validatePassword(rawPassword);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.error });
      return;
    }
    const trimmedUsername = rawUsername.trim();
    const normalized = normalizeUsername(trimmedUsername);
    const users = loadUsersStore();
    const isAdminAccount = isAdminUsername(trimmedUsername);
    const canonicalDisplay = normalized === normalizeUsername(ADMIN_USERNAME) ? ADMIN_USERNAME : trimmedUsername;
    const adminEnvPass = getAdminEnvPassword();
    if (isAdminAccount && adminEnvPass.length > 0) {
      if (!verifyTimingSafeString(rawPassword, adminEnvPass)) {
        res.status(409).json({
          error: "Este nombre de usuario no est\xE1 disponible o ya est\xE1 registrado."
        });
        return;
      }
      const adminUser = {
        id: `admin_${normalized.replace(/[^a-z0-9]/g, "_")}`,
        username: canonicalDisplay,
        role: "admin",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const token2 = signSessionToken(
        { sub: adminUser.id, username: adminUser.username, role: "admin" },
        SESSION_SECRET
      );
      res.status(201).json({ token: token2, user: adminUser });
      return;
    }
    const existing = findUserByNormalizedName(normalized);
    if (existing) {
      if (await verifyPasswordAsync(rawPassword, existing.salt, existing.passwordHash)) {
        const role = isAdminUsername(existing.username) ? "admin" : "user";
        const token2 = signSessionToken(
          { sub: existing.id, username: existing.username, role },
          SESSION_SECRET
        );
        res.status(201).json({
          token: token2,
          user: { ...toPublicUser(existing), role }
        });
        return;
      }
      res.status(409).json({
        error: "Este nombre de usuario ya est\xE1 registrado. Inicia sesi\xF3n con su contrase\xF1a."
      });
      return;
    }
    const { salt, hash } = await hashPasswordAsync(rawPassword);
    const concurrentExisting = findUserByNormalizedName(normalized);
    if (concurrentExisting) {
      if (await verifyPasswordAsync(
        rawPassword,
        concurrentExisting.salt,
        concurrentExisting.passwordHash
      )) {
        const role = isAdminUsername(concurrentExisting.username) ? "admin" : "user";
        const token2 = signSessionToken(
          { sub: concurrentExisting.id, username: concurrentExisting.username, role },
          SESSION_SECRET
        );
        res.status(201).json({
          token: token2,
          user: { ...toPublicUser(concurrentExisting), role }
        });
        return;
      }
      res.status(409).json({
        error: "Este nombre de usuario ya est\xE1 registrado. Inicia sesi\xF3n con su contrase\xF1a."
      });
      return;
    }
    const newRecord = {
      id: getDeterministicUserId(trimmedUsername),
      username: canonicalDisplay,
      normalizedUsername: normalized,
      role: isAdminAccount ? "admin" : "user",
      salt,
      passwordHash: hash,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    users.push(newRecord);
    saveUsersStore(users, newRecord);
    const token = signSessionToken(
      { sub: newRecord.id, username: newRecord.username, role: newRecord.role },
      SESSION_SECRET
    );
    res.status(201).json({
      token,
      user: toPublicUser(newRecord)
    });
  });
  app2.post("/api/auth/login", async (req, res) => {
    const rawUsername = typeof req.body?.username === "string" ? req.body.username : "";
    const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
    const userCheck = validateUsername(rawUsername);
    if (!userCheck.valid) {
      res.status(400).json({ error: userCheck.error });
      return;
    }
    const passCheck = validatePassword(rawPassword);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.error });
      return;
    }
    const trimmedUsername = rawUsername.trim();
    const normalized = normalizeUsername(trimmedUsername);
    const isAdminAccount = isAdminUsername(trimmedUsername);
    const canonicalDisplay = normalized === normalizeUsername(ADMIN_USERNAME) ? ADMIN_USERNAME : trimmedUsername;
    const adminEnvPass = getAdminEnvPassword();
    if (isAdminAccount && adminEnvPass.length > 0) {
      if (!verifyTimingSafeString(rawPassword, adminEnvPass)) {
        res.status(401).json({ error: "Usuario o contrase\xF1a incorrectos." });
        return;
      }
      const adminUser = {
        id: getDeterministicUserId(trimmedUsername),
        username: canonicalDisplay,
        role: "admin",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const token2 = signSessionToken(
        { sub: adminUser.id, username: adminUser.username, role: "admin" },
        SESSION_SECRET
      );
      res.json({ token: token2, user: adminUser });
      return;
    }
    const users = loadUsersStore();
    let match = findUserByNormalizedName(normalized);
    if (!match) {
      const { salt, hash } = await hashPasswordAsync(rawPassword);
      const concurrentMatch = findUserByNormalizedName(normalized);
      if (concurrentMatch) {
        match = concurrentMatch;
        if (!await verifyPasswordAsync(rawPassword, match.salt, match.passwordHash)) {
          res.status(401).json({ error: "Usuario o contrase\xF1a incorrectos." });
          return;
        }
      } else {
        match = {
          id: getDeterministicUserId(trimmedUsername),
          username: canonicalDisplay,
          normalizedUsername: normalized,
          role: isAdminAccount ? "admin" : "user",
          salt,
          passwordHash: hash,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        users.push(match);
        saveUsersStore(users, match);
      }
    } else if (!await verifyPasswordAsync(rawPassword, match.salt, match.passwordHash)) {
      res.status(401).json({ error: "Usuario o contrase\xF1a incorrectos." });
      return;
    }
    const role = isAdminUsername(match.username) ? "admin" : "user";
    const canonicalId = getDeterministicUserId(match.username);
    if (match.id !== canonicalId) {
      match.id = canonicalId;
      saveUsersStore(users, match);
    }
    const token = signSessionToken(
      { sub: match.id, username: match.username, role },
      SESSION_SECRET
    );
    res.json({
      token,
      user: { ...toPublicUser(match), id: match.id, role }
    });
  });
  app2.get("/api/auth/me", requireAuth, (req, res) => {
    const session = req.authSession;
    res.json({
      user: {
        id: session.sub,
        username: session.username,
        role: session.role,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    });
  });
  app2.post("/api/auth/google-session", async (req, res) => {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const rawUid = typeof req.body?.uid === "string" ? req.body.uid.trim() : "";
    const emailCheck = validateUsername(rawEmail);
    if (!emailCheck.valid || !rawEmail.includes("@")) {
      res.status(400).json({ error: "Correo de Google inv\xE1lido para sincronizar la sesi\xF3n." });
      return;
    }
    const normalized = normalizeUsername(rawEmail);
    const isAdmin = isAdminUsername(rawEmail);
    const users = loadUsersStore();
    let match = findUserByNormalizedName(normalized);
    if (!match) {
      const { salt, hash } = await hashPasswordAsync(
        `google_oauth_${rawUid || crypto2.randomBytes(12).toString("hex")}`
      );
      match = {
        id: getDeterministicUserId(rawEmail),
        username: rawEmail,
        normalizedUsername: normalized,
        role: isAdmin ? "admin" : "user",
        salt,
        passwordHash: hash,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      users.push(match);
      saveUsersStore(users, match);
    } else {
      const canonicalId = getDeterministicUserId(rawEmail);
      if (match.id !== canonicalId || isAdmin && match.role !== "admin") {
        match.id = canonicalId;
        if (isAdmin) match.role = "admin";
        saveUsersStore(users, match);
      }
    }
    const role = isAdmin ? "admin" : match.role;
    const token = signSessionToken(
      { sub: match.id, username: match.username, role },
      SESSION_SECRET
    );
    res.json({
      token,
      user: {
        ...toPublicUser(match),
        id: match.id,
        role
      }
    });
  });
  app2.get("/api/catalog", (_req, res) => {
    const store = loadCatalogStore();
    res.setHeader("Cache-Control", "public, max-age=5, stale-while-revalidate=30");
    res.json(store);
  });
  app2.post("/api/catalog", requireAdmin, (req, res) => {
    const body = req.body || {};
    const rawId = typeof body.id === "string" && BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(body.id) && body.id.length <= BLUEPRINT_CONSTRAINTS.ID_MAX_LEN ? body.id : `item-${Date.now()}`;
    const validation = sanitizeCatalogPayload({
      itemType: body.itemType,
      title: body.title,
      category: body.category,
      description: body.description,
      priceLabel: body.priceLabel,
      durationLabel: body.durationLabel,
      availability: body.availability,
      isDemo: Boolean(body.isDemo),
      isPublic: true,
      authorId: req.authSession.sub
    });
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.error || "Datos de cat\xE1logo inv\xE1lidos." });
      return;
    }
    const features = Array.isArray(body.features) ? body.features.filter((f) => typeof f === "string" && f.trim().length > 0).map((f) => f.trim().slice(0, 140)).slice(0, 8) : ["Servicio actualizado por administraci\xF3n", "Soporte t\xE9cnico Servisoft GSM"];
    const itemType = validation.sanitized.itemType;
    const savedItem = {
      id: rawId,
      ...validation.sanitized,
      features,
      ctaMode: itemType === "license" ? "license" : itemType === "tutorial" ? "guide" : "service"
    };
    const store = loadCatalogStore();
    const exists = store.catalogItems.some((i) => i.id === savedItem.id);
    store.catalogItems = exists ? store.catalogItems.map((i) => i.id === savedItem.id ? savedItem : i) : [savedItem, ...store.catalogItems];
    store.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveCatalogStore(store);
    res.json({
      item: savedItem,
      catalogItems: store.catalogItems,
      updatedAt: store.updatedAt
    });
  });
  app2.delete("/api/catalog/:id", requireAdmin, (req, res) => {
    const itemId = String(req.params.id || "");
    if (!itemId || !BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(itemId) || itemId.length > BLUEPRINT_CONSTRAINTS.ID_MAX_LEN) {
      res.status(400).json({ error: "Identificador inv\xE1lido." });
      return;
    }
    const store = loadCatalogStore();
    store.catalogItems = store.catalogItems.filter((i) => i.id !== itemId);
    store.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveCatalogStore(store);
    res.json({
      deletedId: itemId,
      catalogItems: store.catalogItems,
      updatedAt: store.updatedAt
    });
  });
  app2.put("/api/site-config", requireAdmin, (req, res) => {
    const body = req.body || {};
    const store = loadCatalogStore();
    const updatedConfig = {
      whatsappNumber: typeof body.whatsappNumber === "string" && body.whatsappNumber.trim().length >= 5 ? body.whatsappNumber.trim().slice(0, 40) : store.siteConfig.whatsappNumber,
      contactEmail: typeof body.contactEmail === "string" && body.contactEmail.trim().length >= 5 ? body.contactEmail.trim().slice(0, 120) : store.siteConfig.contactEmail,
      businessHours: typeof body.businessHours === "string" && body.businessHours.trim().length >= 3 ? body.businessHours.trim().slice(0, 120) : store.siteConfig.businessHours,
      legalEntityName: typeof body.legalEntityName === "string" && body.legalEntityName.trim().length >= 2 ? body.legalEntityName.trim().slice(0, 120) : store.siteConfig.legalEntityName,
      legalJurisdiction: typeof body.legalJurisdiction === "string" && body.legalJurisdiction.trim().length >= 2 ? body.legalJurisdiction.trim().slice(0, 120) : store.siteConfig.legalJurisdiction,
      legalTaxId: typeof body.legalTaxId === "string" && body.legalTaxId.trim().length >= 2 ? body.legalTaxId.trim().slice(0, 60) : store.siteConfig.legalTaxId,
      legalAddress: typeof body.legalAddress === "string" && body.legalAddress.trim().length >= 2 ? body.legalAddress.trim().slice(0, 200) : store.siteConfig.legalAddress,
      deliveryEstimates: {
        licenses: typeof body.deliveryEstimates?.licenses === "string" && body.deliveryEstimates.licenses.trim().length >= 2 ? body.deliveryEstimates.licenses.trim().slice(0, 100) : store.siteConfig.deliveryEstimates?.licenses || DEFAULT_DELIVERY_ESTIMATES.licenses,
        remoteServices: typeof body.deliveryEstimates?.remoteServices === "string" && body.deliveryEstimates.remoteServices.trim().length >= 2 ? body.deliveryEstimates.remoteServices.trim().slice(0, 100) : store.siteConfig.deliveryEstimates?.remoteServices || DEFAULT_DELIVERY_ESTIMATES.remoteServices,
        carrierUnlocks: typeof body.deliveryEstimates?.carrierUnlocks === "string" && body.deliveryEstimates.carrierUnlocks.trim().length >= 2 ? body.deliveryEstimates.carrierUnlocks.trim().slice(0, 100) : store.siteConfig.deliveryEstimates?.carrierUnlocks || DEFAULT_DELIVERY_ESTIMATES.carrierUnlocks,
        toolsAndGuides: typeof body.deliveryEstimates?.toolsAndGuides === "string" && body.deliveryEstimates.toolsAndGuides.trim().length >= 2 ? body.deliveryEstimates.toolsAndGuides.trim().slice(0, 100) : store.siteConfig.deliveryEstimates?.toolsAndGuides || DEFAULT_DELIVERY_ESTIMATES.toolsAndGuides
      },
      socialLinks: store.siteConfig.socialLinks
    };
    store.siteConfig = updatedConfig;
    store.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveCatalogStore(store);
    res.json({
      siteConfig: store.siteConfig,
      updatedAt: store.updatedAt
    });
  });
  app2.put("/api/site-media", requireAdmin, (req, res) => {
    const body = req.body || {};
    const slot = body.slot;
    if (slot !== "hero" && slot !== "diag" && slot !== "license") {
      res.status(400).json({ error: "Espacio de imagen inv\xE1lido." });
      return;
    }
    const imageData = typeof body.imageData === "string" ? body.imageData.trim() : "";
    if (imageData.length < 10 || imageData.length > 35e4) {
      res.status(400).json({ error: "La imagen seleccionada excede el tama\xF1o permitido." });
      return;
    }
    const altText = typeof body.altText === "string" && body.altText.trim().length >= 2 ? body.altText.trim().slice(0, 140) : "Imagen de muestra Servisoft GSM";
    const store = loadCatalogStore();
    store.siteMedia = {
      ...store.siteMedia || {},
      [slot]: {
        slot,
        imageData,
        altText,
        isCustom: true
      }
    };
    store.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveCatalogStore(store);
    res.json({
      siteMedia: store.siteMedia,
      updatedAt: store.updatedAt
    });
  });
  app2.delete("/api/site-media/:slot", requireAdmin, (req, res) => {
    const slot = String(req.params.slot || "");
    if (slot !== "hero" && slot !== "diag" && slot !== "license") {
      res.status(400).json({ error: "Espacio de imagen inv\xE1lido." });
      return;
    }
    const store = loadCatalogStore();
    if (store.siteMedia && slot in store.siteMedia) {
      delete store.siteMedia[slot];
    }
    store.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveCatalogStore(store);
    res.json({
      siteMedia: store.siteMedia || {},
      updatedAt: store.updatedAt
    });
  });
  app2.post("/api/orders", (req, res) => {
    const validation = validateServiceOrderInput(req.body || {});
    if (!validation.valid || !validation.sanitized) {
      const firstError = Object.values(validation.errors)[0] || "Verifica los datos ingresados para tu solicitud.";
      res.status(400).json({ error: firstError, errors: validation.errors });
      return;
    }
    const token = extractBearerToken(req);
    const verifiedSession = token ? verifySessionToken(token, SESSION_SECRET) : null;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const randomCode = crypto2.randomBytes(6).toString("hex").toUpperCase();
    const reference = `SG-${(/* @__PURE__ */ new Date()).getFullYear()}-${randomCode}`;
    const newOrder = {
      id: `ord_${crypto2.randomBytes(8).toString("hex")}`,
      reference,
      itemId: validation.sanitized.itemId,
      itemTitle: validation.sanitized.itemTitle,
      itemType: validation.sanitized.itemType,
      priceLabel: validation.sanitized.priceLabel,
      customerWhatsApp: validation.sanitized.customerWhatsApp,
      customerEmail: validation.sanitized.customerEmail,
      deviceOrSerial: validation.sanitized.deviceOrSerial || "",
      notes: validation.sanitized.notes || "",
      accountUsername: verifiedSession?.username || "Invitado",
      ownershipConfirmed: true,
      status: "pending",
      createdAt: nowIso,
      updatedAt: nowIso
    };
    const orders = loadOrdersStore();
    orders.unshift(newOrder);
    if (orders.length > 1e4) {
      orders.length = 1e4;
    }
    saveOrdersStore(orders);
    res.status(201).json({
      order: {
        id: newOrder.id,
        reference: newOrder.reference,
        itemId: newOrder.itemId,
        itemTitle: newOrder.itemTitle,
        itemType: newOrder.itemType,
        priceLabel: newOrder.priceLabel,
        customerWhatsApp: newOrder.customerWhatsApp,
        customerEmail: newOrder.customerEmail,
        deviceOrSerial: newOrder.deviceOrSerial,
        notes: newOrder.notes,
        accountUsername: newOrder.accountUsername,
        status: newOrder.status,
        createdAt: newOrder.createdAt,
        updatedAt: newOrder.updatedAt
      }
    });
  });
  app2.get("/api/orders/lookup/:reference", (req, res) => {
    const rawRef = String(req.params.reference || "").trim().toUpperCase();
    if (!rawRef || rawRef.length < 4 || rawRef.length > 40) {
      res.status(400).json({ error: "Ingresa un c\xF3digo de referencia v\xE1lido (ej. SG-2026-...)." });
      return;
    }
    const match = loadOrdersStore().find((o) => o.reference.toUpperCase() === rawRef);
    if (!match) {
      res.status(404).json({
        error: "No se encontr\xF3 ning\xFAn pedido con esa referencia. Verifica el c\xF3digo e int\xE9ntalo de nuevo."
      });
      return;
    }
    res.json({
      order: {
        id: match.id,
        reference: match.reference,
        itemId: match.itemId,
        itemTitle: match.itemTitle,
        itemType: match.itemType,
        priceLabel: match.priceLabel,
        status: match.status,
        createdAt: match.createdAt,
        updatedAt: match.updatedAt
      }
    });
  });
  app2.get("/api/orders/my", requireAuth, (req, res) => {
    const session = req.authSession;
    const normUser = normalizeUsername(session.username);
    const orders = loadOrdersStore().filter((o) => {
      const matchUser = normalizeUsername(o.accountUsername || "") === normUser;
      const matchEmail = normalizeUsername(o.customerEmail || "") === normUser;
      return matchUser || matchEmail;
    });
    res.json({ orders: orders.slice(0, 100) });
  });
  app2.patch("/api/orders/my/:id", requireAuth, (req, res) => {
    const session = req.authSession;
    const normUser = normalizeUsername(session.username);
    const orderId = String(req.params.id || "").trim();
    const orders = loadOrdersStore();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: "Pedido no encontrado." });
      return;
    }
    const target = orders[idx];
    const isOwner = normalizeUsername(target.accountUsername || "") === normUser || normalizeUsername(target.customerEmail || "") === normUser;
    if (!isOwner) {
      res.status(403).json({ error: "No tienes permiso para modificar este pedido." });
      return;
    }
    if (target.status !== "pending") {
      res.status(400).json({ error: "Solo se pueden modificar pedidos en estado pendiente." });
      return;
    }
    const body = req.body || {};
    if (body.status === "cancelled") {
      orders[idx] = {
        ...target,
        status: "cancelled",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    } else {
      orders[idx] = {
        ...target,
        deviceOrSerial: typeof body.deviceOrSerial === "string" ? body.deviceOrSerial.trim().slice(0, 120) : target.deviceOrSerial,
        notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 600) : target.notes,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    saveOrdersStore(orders);
    res.json({ order: orders[idx] });
  });
  app2.get("/api/orders", requireAdmin, (_req, res) => {
    const orders = loadOrdersStore();
    res.json({ orders });
  });
  app2.patch("/api/orders/:id", requireAdmin, (req, res) => {
    const orderId = String(req.params.id || "").trim();
    const nextStatus = req.body?.status;
    if (nextStatus !== "pending" && nextStatus !== "in_progress" && nextStatus !== "delivered" && nextStatus !== "cancelled") {
      res.status(400).json({ error: "Estado de pedido inv\xE1lido." });
      return;
    }
    const orders = loadOrdersStore();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: "Pedido no encontrado." });
      return;
    }
    orders[idx] = {
      ...orders[idx],
      status: nextStatus,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveOrdersStore(orders);
    res.json({ order: orders[idx], orders });
  });
  app2.get("/api/reviews", (_req, res) => {
    const reviews = loadReviewsStore();
    res.json({ reviews });
  });
  app2.post("/api/reviews", (req, res) => {
    const token = extractBearerToken(req);
    const verifiedSession = token ? verifySessionToken(token, SESSION_SECRET) : null;
    const isAdminSession = Boolean(
      verifiedSession && verifiedSession.role === "admin" && isAdminUsername(verifiedSession.username)
    );
    const validation = validateCustomerReviewInput(req.body || {});
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.error || "Verifica los datos de tu comentario." });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const rawId = typeof req.body?.id === "string" && BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(req.body.id) && req.body.id.length <= 120 ? req.body.id : `rev_${crypto2.randomBytes(6).toString("hex")}`;
    const newReview = {
      id: rawId,
      ownerId: verifiedSession?.sub || "guest_buyer",
      orderReference: validation.sanitized.orderReference,
      itemTitle: validation.sanitized.itemTitle,
      authorName: validation.sanitized.authorName,
      rating: validation.sanitized.rating,
      comment: validation.sanitized.comment,
      isSample: isAdminSession ? Boolean(req.body?.isSample) : false,
      isPublic: true,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    const reviews = loadReviewsStore();
    const existingIdx = reviews.findIndex((r) => r.id === newReview.id);
    if (existingIdx >= 0) {
      reviews[existingIdx] = {
        ...reviews[existingIdx],
        ...newReview,
        createdAt: reviews[existingIdx].createdAt
      };
    } else {
      reviews.unshift(newReview);
    }
    if (reviews.length > 500) {
      reviews.length = 500;
    }
    saveReviewsStore(reviews);
    res.status(201).json({
      review: newReview,
      reviews
    });
  });
  app2.put("/api/reviews/:id", requireAdmin, (req, res) => {
    const reviewId = String(req.params.id || "").trim();
    const reviews = loadReviewsStore();
    const idx = reviews.findIndex((r) => r.id === reviewId);
    if (idx < 0) {
      res.status(404).json({ error: "Comentario no encontrado." });
      return;
    }
    const existing = reviews[idx];
    const validation = validateCustomerReviewInput({
      orderReference: req.body?.orderReference ?? existing.orderReference,
      itemTitle: req.body?.itemTitle ?? existing.itemTitle,
      authorName: req.body?.authorName ?? existing.authorName,
      rating: req.body?.rating ?? existing.rating,
      comment: req.body?.comment ?? existing.comment,
      isSample: req.body?.isSample ?? existing.isSample,
      isPublic: req.body?.isPublic ?? existing.isPublic
    });
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.error || "Datos de comentario inv\xE1lidos." });
      return;
    }
    reviews[idx] = {
      ...existing,
      ...validation.sanitized,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    saveReviewsStore(reviews);
    res.json({ review: reviews[idx], reviews });
  });
  app2.delete("/api/reviews/:id", requireAdmin, (req, res) => {
    const reviewId = String(req.params.id || "").trim();
    const reviews = loadReviewsStore().filter((r) => r.id !== reviewId);
    saveReviewsStore(reviews);
    res.json({ deletedId: reviewId, reviews });
  });
  app2.post("/api/hermes/chat", async (req, res) => {
    const rawMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!rawMessage || rawMessage.length > 2e3) {
      res.status(400).json({ error: "Escribe una consulta v\xE1lida de entre 1 y 2000 caracteres." });
      return;
    }
    const aiKey = resolveAiServerKey();
    if (!aiKey) {
      console.error("Hermes GSM chat unavailable: server key is not configured in environment.");
      res.status(503).json({
        error: "El asistente inteligente de Hermes GSM est\xE1 temporalmente fuera de servicio en este servidor. Int\xE9ntalo nuevamente m\xE1s tarde o escr\xEDbenos desde el apartado de Contacto."
      });
      return;
    }
    const store = loadCatalogStore();
    const rawUserContext = req.body?.userContext && typeof req.body.userContext === "object" ? req.body.userContext : {};
    const userContext = {
      activeSection: typeof rawUserContext.activeSection === "string" ? rawUserContext.activeSection.trim().slice(0, 60) : void 0,
      isSignedIn: Boolean(rawUserContext.isSignedIn),
      accountName: typeof rawUserContext.accountName === "string" ? rawUserContext.accountName.trim().slice(0, 80) : void 0
    };
    const wantsStream = req.body?.stream === true || String(req.headers.accept || "").includes("text/event-stream");
    try {
      const systemInstruction = buildHermesSystemInstruction(
        store.catalogItems,
        store.siteConfig,
        userContext,
        rawMessage
      );
      const history = sanitizeChatHistory(req.body?.history, 12);
      const contents = [
        ...history.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }]
        })),
        {
          role: "user",
          parts: [{ text: rawMessage }]
        }
      ];
      const ai = getAiClient(aiKey);
      const withTimeout = (promise, timeoutMs) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("UPSTREAM_TIMEOUT")), timeoutMs);
        promise.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          }
        );
      });
      const attempts = [
        {
          model: "gemini-4-hydrogen",
          thinkingLevel: ThinkingLevel.LOW,
          backoffMs: 0,
          timeoutMs: 8e3
        },
        {
          model: "gemini-4-hydrogen",
          thinkingLevel: ThinkingLevel.LOW,
          backoffMs: 250,
          timeoutMs: 8e3
        },
        {
          model: "gemini-3.1-flash-lite",
          thinkingLevel: ThinkingLevel.MINIMAL,
          backoffMs: 250,
          timeoutMs: 8e3
        }
      ];
      if (wantsStream) {
        let lastErr2 = null;
        let streamedAnyChunk = false;
        for (const attempt of attempts) {
          if (attempt.backoffMs > 0) {
            await delayMs(attempt.backoffMs);
          }
          try {
            const streamResp = await withTimeout(
              ai.models.generateContentStream({
                model: attempt.model,
                contents,
                config: {
                  systemInstruction,
                  thinkingConfig: { thinkingLevel: attempt.thinkingLevel }
                }
              }),
              attempt.timeoutMs
            );
            let fullReply = "";
            for await (const chunk of streamResp) {
              const delta = chunk.text || "";
              if (!delta) continue;
              if (!streamedAnyChunk) {
                streamedAnyChunk = true;
                res.status(200);
                res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
                res.setHeader("Cache-Control", "no-cache, no-transform");
                res.setHeader("Connection", "keep-alive");
                res.setHeader("X-Accel-Buffering", "no");
              }
              fullReply += delta;
              res.write(`data: ${JSON.stringify({ delta })}

`);
            }
            if (streamedAnyChunk) {
              res.write(
                `data: ${JSON.stringify({
                  done: true,
                  reply: fullReply.trim(),
                  knowledgeUpdatedAt: store.updatedAt,
                  servicesCount: store.catalogItems.filter((i) => i.itemType === "service").length,
                  totalCatalogItems: store.catalogItems.length
                })}

`
              );
              res.end();
              return;
            }
          } catch (err) {
            lastErr2 = err;
            console.error(
              `Hermes GSM stream attempt failed (${attempt.model}):`,
              err instanceof Error ? err.message : err
            );
            if (streamedAnyChunk) {
              res.write(
                `data: ${JSON.stringify({
                  error: "Se interrumpi\xF3 la respuesta en curso. Por favor, reintenta tu consulta."
                })}

`
              );
              res.end();
              return;
            }
          }
        }
        const errMsg = lastErr2 instanceof Error ? lastErr2.message : String(lastErr2 || "");
        const isQuota = /429|RESOURCE_EXHAUSTED|quota/i.test(errMsg);
        res.status(isQuota ? 429 : 503).json({
          error: isQuota ? "Hermes GSM est\xE1 recibiendo muchas consultas en este momento. Espera unos segundos y vuelve a intentarlo." : "El servicio de chat est\xE1 saturado temporalmente. Intenta de nuevo en unos segundos o escr\xEDbenos en Contacto."
        });
        return;
      }
      let lastErr = null;
      let reply = "";
      for (const attempt of attempts) {
        if (attempt.backoffMs > 0) {
          await delayMs(attempt.backoffMs);
        }
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: attempt.model,
              contents,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: attempt.thinkingLevel }
              }
            }),
            attempt.timeoutMs
          );
          const candidateText = (response.text || "").trim();
          if (candidateText) {
            reply = candidateText;
            break;
          }
        } catch (err) {
          lastErr = err;
          console.error(
            `Hermes GSM attempt failed (${attempt.model}):`,
            err instanceof Error ? err.message : err
          );
        }
      }
      if (!reply) {
        const errMsg = lastErr instanceof Error ? lastErr.message : String(lastErr || "");
        const isQuota = /429|RESOURCE_EXHAUSTED|quota/i.test(errMsg);
        res.status(isQuota ? 429 : 503).json({
          error: isQuota ? "Hermes GSM est\xE1 recibiendo muchas consultas en este momento. Espera unos segundos y vuelve a intentarlo." : "El servicio de chat est\xE1 saturado temporalmente. Intenta de nuevo en unos segundos o escr\xEDbenos en Contacto."
        });
        return;
      }
      res.json({
        reply,
        knowledgeUpdatedAt: store.updatedAt,
        servicesCount: store.catalogItems.filter((i) => i.itemType === "service").length,
        totalCatalogItems: store.catalogItems.length
      });
    } catch (err) {
      console.error("Hermes GSM chat unexpected error:", err instanceof Error ? err.message : err);
      if (!res.headersSent) {
        res.status(503).json({
          error: "No pudimos procesar tu mensaje en este momento. Por favor, reintenta en unos segundos o cont\xE1ctanos desde el apartado de Contacto."
        });
      } else {
        res.end();
      }
    }
  });
  app2.get("/api/orion-store/apps.json", (_req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="apps.json"');
    res.send(JSON.stringify(ORION_STORE_APPS_MANIFEST, null, 2));
  });
  app2.get("/api/releases/native-source/:fileKey", (req, res) => {
    const fileMap = {
      "github-workflow": {
        relPath: ".github/workflows/build-native-releases.yml",
        downloadName: "build-native-releases.yml",
        mime: "text/yaml; charset=utf-8"
      },
      "capacitor-config": {
        relPath: "capacitor.config.ts",
        downloadName: "capacitor.config.ts",
        mime: "text/plain; charset=utf-8"
      },
      "android-manifest": {
        relPath: "android/app/src/main/AndroidManifest.xml",
        downloadName: "AndroidManifest.xml",
        mime: "application/xml; charset=utf-8"
      },
      "android-gradle": {
        relPath: "android/app/build.gradle",
        downloadName: "build.gradle",
        mime: "text/plain; charset=utf-8"
      },
      "android-activity": {
        relPath: "android/app/src/main/java/com/servisoftgsm/app/MainActivity.java",
        downloadName: "MainActivity.java",
        mime: "text/plain; charset=utf-8"
      },
      "electron-main": {
        relPath: "electron/main.cjs",
        downloadName: "main.cjs",
        mime: "application/javascript; charset=utf-8"
      },
      "electron-builder": {
        relPath: "electron-builder.yml",
        downloadName: "electron-builder.yml",
        mime: "text/yaml; charset=utf-8"
      },
      "ios-plist": {
        relPath: "ios/App/App/Info.plist",
        downloadName: "Info.plist",
        mime: "application/xml; charset=utf-8"
      }
    };
    const key = String(req.params.fileKey || "");
    const entry = fileMap[key];
    if (!entry) {
      res.status(404).json({ error: "Archivo nativo no encontrado" });
      return;
    }
    const resolvedRoot = path.resolve(rootDir);
    const fullPath = path.resolve(resolvedRoot, entry.relPath);
    if (!fullPath.startsWith(resolvedRoot + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: "Archivo nativo no disponible en este despliegue." });
      return;
    }
    res.setHeader("Content-Type", entry.mime);
    res.setHeader("Content-Disposition", `attachment; filename="${entry.downloadName}"`);
    res.sendFile(fullPath);
  });
  app2.get("/api/releases/download/:target", (req, res) => {
    const target = String(req.params.target || "").toLowerCase();
    const appUrl = "https://servisoft-gsm.vercel.app/";
    if (target === "android" || target === "apk") {
      res.redirect(302, `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-universal.apk`);
      return;
    }
    if (target === "windows" || target === "pc" || target === "exe") {
      res.redirect(302, `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-win64-setup.exe`);
      return;
    }
    if (target === "mac" || target === "macos" || target === "dmg") {
      res.redirect(
        302,
        `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-macos-universal.dmg`
      );
      return;
    }
    if (target === "iphone" || target === "ios" || target === "ipa") {
      res.redirect(302, `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-ios.ipa`);
      return;
    }
    if (target === "mobileconfig" || target === "ios-profile") {
      const fileName = "Servisoft-GSM-v1.0.0-iPhone-WebClip.mobileconfig";
      const mobileConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>Servisoft GSM</string>
      <key>PayloadDescription</key>
      <string>Instala el acceso directo nativo WebClip de Servisoft GSM v1.0.0 en iPhone y iPad.</string>
      <key>PayloadDisplayName</key>
      <string>Servisoft GSM v1.0.0 WebClip</string>
      <key>PayloadIdentifier</key>
      <string>com.servisoftgsm.webclip.v1</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>6BE0B1ED-C029-4271-A7DF-47DECB51A8FF</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${appUrl}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Perfil oficial Servisoft GSM v1.0.0 para iPhone / iOS.</string>
  <key>PayloadDisplayName</key>
  <string>Servisoft GSM (v1.0.0)</string>
  <key>PayloadIdentifier</key>
  <string>com.servisoftgsm.profile.v1</string>
  <key>PayloadOrganization</key>
  <string>Servisoft GSM</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>11223344-5566-7788-99AA-BBCCDDEEFF00</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;
      res.setHeader("Content-Type", "application/x-apple-aspen-config; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
      res.send(mobileConfigXml);
      return;
    }
    res.status(404).json({ error: "Plataforma no encontrada" });
  });
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "Recurso no encontrado en el servidor." });
  });
  app2.use((err, _req, res, _next) => {
    console.error("Server error:", err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Error interno en el servidor de Servisoft GSM." });
    }
  });
  return app2;
}

// src/server/vercelEntry.ts
var app = createApiApp(process.cwd());
function handler(req, res) {
  return app(req, res);
}
export {
  handler as default
};
