import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FileText,
  Filter,
  HeartPulse,
  MapPin,
  Plus,
  PlusCircle,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

// ============================================================================
// TIPOS Y CONSTANTES DE DOMINIO
// ============================================================================

type TabId = 'fichas' | 'nueva' | 'colonias';
type SexoType = 'Macho' | 'Hembra' | 'Desconocido';
type EdadType = 'Cachorro' | 'Adulto' | 'Senior';
type IntervencionType =
  | 'Esterilización CER'
  | 'Desparasitación'
  | 'Vacunación'
  | 'Curas / Heridas'
  | 'Analítica / Test'
  | 'Otro';
type TestFelvFivType = 'No realizado' | 'Negativo' | 'Positivo FIV' | 'Positivo FeLV';
type ResultadoTestGeneral = 'Negativo' | 'Positivo' | 'Normal' | 'Alterado';
type EstadoActualType = 'En clínica' | 'Listo para suelta' | 'En acogida';

interface TestClinicoItem {
  nombre: string;
  resultado: ResultadoTestGeneral;
}

interface FichaVeterinaria {
  id: string;
  createdAt: string;
  fechaRegistro: string;
  colonia: string;
  voluntario: string;
  telefonoVoluntario: string;
  clinicaVeterinario: string;
  gatoNombreId: string;
  sexo: SexoType;
  edad: EdadType;
  capa: string;
  pesoKg: string;
  fotoUrl: string;
  intervenciones: IntervencionType[];
  intervencionDetalle: string;
  testFelvFiv: TestFelvFivType;
  testsAdicionales: TestClinicoItem[];
  marcajeOreja: boolean;
  microchip: boolean;
  microchipNumero: string;
  fechaEntrada: string;
  fechaSalida: string;
  sigueIngresado: boolean;
  estadoActual: EstadoActualType;
  medicacion: string;
  observaciones: string;
}

interface SupabaseConfig {
  url: string;
  anonKey: string;
}

const STORAGE_KEYS = {
  FICHAS: 'coloniacare_fichas_v1',
  COLONIAS: 'coloniacare_colonias_v1',
  SUPABASE: 'coloniacare_supabase_v1',
} as const;

const DEFAULT_COLONIAS = [
  'Colonia Parque Norte',
  'Colonia Río',
  'Colonia Estación',
];

const VOLUNTARIOS_SUGERIDOS = ['Laura Gómez', 'Carlos Ruiz', 'Marta S.'];

const INTERVENCIONES_OPCIONES: IntervencionType[] = [
  'Esterilización CER',
  'Desparasitación',
  'Vacunación',
  'Curas / Heridas',
  'Analítica / Test',
  'Otro',
];

const TEST_OPCIONES: TestFelvFivType[] = [
  'No realizado',
  'Negativo',
  'Positivo FIV',
  'Positivo FeLV',
];

const TESTS_HABITUALES: { nombre: string; opciones: [ResultadoTestGeneral, ResultadoTestGeneral] }[] = [
  { nombre: 'Panleucopenia (FPV)', opciones: ['Negativo', 'Positivo'] },
  { nombre: 'Coronavirus (FCoV)', opciones: ['Negativo', 'Positivo'] },
  { nombre: 'Calicivirus / Herpes', opciones: ['Negativo', 'Positivo'] },
  { nombre: 'Giardia / Coprológico', opciones: ['Negativo', 'Positivo'] },
  { nombre: 'Tiña / Hongos (Wood)', opciones: ['Negativo', 'Positivo'] },
  { nombre: 'Hemograma / Bioquímica', opciones: ['Normal', 'Alterado'] },
];

const SAMPLE_PHOTOS = [
  {
    id: 'carey',
    label: 'Carey',
    url: '/src/assets/images/cat_carey_sample_1796841925318.jpg',
  },
  {
    id: 'atigrado',
    label: 'Atigrado',
    url: '/src/assets/images/cat_tabby_sample_1796841926433.jpg',
  },
  {
    id: 'bicolor',
    label: 'Bicolor',
    url: '/src/assets/images/cat_blackwhite_sample_1796841926258.jpg',
  },
] as const;

const SUPABASE_SQL_SCRIPT = `CREATE TABLE IF NOT EXISTS public.fichas_veterinarias (
  id text PRIMARY KEY,
  created_at timestamptz DEFAULT now(),
  fecha_registro date NOT NULL,
  colonia text NOT NULL,
  voluntario text,
  telefono_voluntario text,
  clinica_veterinario text,
  gato_nombre_id text NOT NULL,
  sexo text,
  edad text,
  capa text,
  peso_kg text,
  foto_url text,
  intervenciones jsonb DEFAULT '[]'::jsonb,
  intervencion_detalle text,
  test_felv_fiv text,
  tests_adicionales jsonb DEFAULT '[]'::jsonb,
  marcaje_oreja boolean DEFAULT false,
  microchip boolean DEFAULT false,
  microchip_numero text,
  fecha_entrada date,
  fecha_salida date,
  sigue_ingresado boolean DEFAULT false,
  estado_actual text NOT NULL,
  medicacion text,
  observaciones text
);

ALTER TABLE public.fichas_veterinarias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acceso publico fichas" ON public.fichas_veterinarias
  FOR ALL USING (true) WITH CHECK (true);`;

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDaysAgoISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateES(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

const INITIAL_FICHAS: FichaVeterinaria[] = [
  {
    id: 'CC-2026-042',
    createdAt: '2026-12-08T10:15:00.000Z',
    fechaRegistro: getDaysAgoISO(1),
    colonia: 'Colonia Parque Norte',
    voluntario: 'Laura Gómez',
    telefonoVoluntario: '612 340 891',
    clinicaVeterinario: 'Clínica Vet Vida · Dra. Navarro',
    gatoNombreId: 'Luna / ID #042',
    sexo: 'Hembra',
    edad: 'Adulto',
    capa: 'Carey tricolor con mancha crema en hocico',
    pesoKg: '3.4',
    fotoUrl: SAMPLE_PHOTOS[0].url,
    intervenciones: ['Esterilización CER', 'Desparasitación', 'Analítica / Test'],
    intervencionDetalle:
      'Ovariohisterectomía por flanco con sutura intradérmica reabsorbible. Desparasitación interna y externa.',
    testFelvFiv: 'Negativo',
    testsAdicionales: [
      { nombre: 'Panleucopenia (FPV)', resultado: 'Negativo' },
    ],
    marcajeOreja: true,
    microchip: true,
    microchipNumero: '941000024819203',
    fechaEntrada: getDaysAgoISO(2),
    fechaSalida: getDaysAgoISO(1),
    sigueIngresado: false,
    estadoActual: 'Listo para suelta',
    medicacion: 'Meloxicam 0,05 mg/kg cada 24h durante 3 días (completado).',
    observaciones:
      'Buena recuperación postoperatoria, ingesta normal de alimento húmedo. Apta para retorno al punto de alimentación norte.',
  },
  {
    id: 'CC-2026-043',
    createdAt: '2026-12-09T08:30:00.000Z',
    fechaRegistro: getTodayISO(),
    colonia: 'Colonia Río',
    voluntario: 'Carlos Ruiz',
    telefonoVoluntario: '654 902 118',
    clinicaVeterinario: 'Hospital Felino Sur',
    gatoNombreId: 'Tigre / ID #043',
    sexo: 'Macho',
    edad: 'Adulto',
    capa: 'Atigrado pardo mackerel con guantes blancos',
    pesoKg: '4.2',
    fotoUrl: SAMPLE_PHOTOS[1].url,
    intervenciones: ['Esterilización CER', 'Curas / Heridas', 'Vacunación'],
    intervencionDetalle:
      'Orquiectomía y limpieza de absceso superficial en extremidad anterior derecha.',
    testFelvFiv: 'Negativo',
    testsAdicionales: [
      { nombre: 'Panleucopenia (FPV)', resultado: 'Negativo' },
      { nombre: 'Hemograma / Bioquímica', resultado: 'Normal' },
    ],
    marcajeOreja: true,
    microchip: false,
    microchipNumero: '',
    fechaEntrada: getTodayISO(),
    fechaSalida: '',
    sigueIngresado: true,
    estadoActual: 'En clínica',
    medicacion: 'Amoxicilina/Ácido clavulánico 12,5 mg/kg cada 12h (5 días).',
    observaciones:
      'Permanece en jaula de recuperación 48h para vigilar evolución de la cura en pata delantera.',
  },
  {
    id: 'CC-2026-044',
    createdAt: '2026-12-06T16:40:00.000Z',
    fechaRegistro: getDaysAgoISO(3),
    colonia: 'Colonia Estación',
    voluntario: 'Marta S.',
    telefonoVoluntario: '',
    clinicaVeterinario: 'Centro Veterinario Alamedas',
    gatoNombreId: 'Oreo / ID #044',
    sexo: 'Macho',
    edad: 'Senior',
    capa: 'Bicolor negro y blanco (smoking), ojos verdes',
    pesoKg: '3.9',
    fotoUrl: SAMPLE_PHOTOS[2].url,
    intervenciones: ['Analítica / Test', 'Desparasitación', 'Vacunación'],
    intervencionDetalle:
      'Revisión dental geriátrica, analítica bioquímica completa y test rápido SNAP FeLV/FIV.',
    testFelvFiv: 'Positivo FIV',
    testsAdicionales: [
      { nombre: 'Hemograma / Bioquímica', resultado: 'Alterado' },
      { nombre: 'Giardia / Coprológico', resultado: 'Negativo' },
    ],
    marcajeOreja: true,
    microchip: true,
    microchipNumero: '941000024819517',
    fechaEntrada: getDaysAgoISO(4),
    fechaSalida: getDaysAgoISO(3),
    sigueIngresado: false,
    estadoActual: 'En acogida',
    medicacion: 'Suplemento inmunitario L-lisina 500 mg/día con comida húmeda.',
    observaciones:
      'Carácter dócil y tranquilo. Al resultar positivo a FIV se traslada a casa de acogida controlada sin otros gatos negativos.',
  },
];

// ============================================================================
// CAPA DE SERVICIO DE PERSISTENCIA (localStorage + REST API Supabase)
// ============================================================================

interface SupabaseRow {
  id: string;
  created_at: string;
  fecha_registro: string;
  colonia: string;
  voluntario: string | null;
  telefono_voluntario: string | null;
  clinica_veterinario: string | null;
  gato_nombre_id: string;
  sexo: SexoType | null;
  edad: EdadType | null;
  capa: string | null;
  peso_kg: string | null;
  foto_url: string | null;
  intervenciones: IntervencionType[] | null;
  intervencion_detalle: string | null;
  test_felv_fiv: TestFelvFivType | null;
  tests_adicionales: TestClinicoItem[] | null;
  marcaje_oreja: boolean | null;
  microchip: boolean | null;
  microchip_numero: string | null;
  fecha_entrada: string | null;
  fecha_salida: string | null;
  sigue_ingresado: boolean | null;
  estado_actual: EstadoActualType;
  medicacion: string | null;
  observaciones: string | null;
}

function toSupabaseRow(f: FichaVeterinaria): SupabaseRow {
  return {
    id: f.id,
    created_at: f.createdAt,
    fecha_registro: f.fechaRegistro,
    colonia: f.colonia,
    voluntario: f.voluntario || null,
    telefono_voluntario: f.telefonoVoluntario || null,
    clinica_veterinario: f.clinicaVeterinario || null,
    gato_nombre_id: f.gatoNombreId,
    sexo: f.sexo,
    edad: f.edad,
    capa: f.capa || null,
    peso_kg: f.pesoKg || null,
    foto_url: f.fotoUrl || null,
    intervenciones: f.intervenciones,
    intervencion_detalle: f.intervencionDetalle || null,
    test_felv_fiv: f.testFelvFiv,
    tests_adicionales: f.testsAdicionales,
    marcaje_oreja: f.marcajeOreja,
    microchip: f.microchip,
    microchip_numero: f.microchipNumero || null,
    fecha_entrada: f.fechaEntrada || null,
    fecha_salida: f.fechaSalida || null,
    sigue_ingresado: f.sigueIngresado,
    estado_actual: f.estadoActual,
    medicacion: f.medicacion || null,
    observaciones: f.observaciones || null,
  };
}

function fromSupabaseRow(r: SupabaseRow): FichaVeterinaria {
  return {
    id: r.id,
    createdAt: r.created_at || new Date().toISOString(),
    fechaRegistro: r.fecha_registro || getTodayISO(),
    colonia: r.colonia || 'Sin colonia',
    voluntario: r.voluntario || '',
    telefonoVoluntario: r.telefono_voluntario || '',
    clinicaVeterinario: r.clinica_veterinario || '',
    gatoNombreId: r.gato_nombre_id || 'Sin nombre',
    sexo: r.sexo || 'Desconocido',
    edad: r.edad || 'Adulto',
    capa: r.capa || '',
    pesoKg: r.peso_kg || '',
    fotoUrl: r.foto_url || '',
    intervenciones: Array.isArray(r.intervenciones) ? r.intervenciones : [],
    intervencionDetalle: r.intervencion_detalle || '',
    testFelvFiv: r.test_felv_fiv || 'No realizado',
    testsAdicionales: Array.isArray(r.tests_adicionales) ? r.tests_adicionales : [],
    marcajeOreja: Boolean(r.marcaje_oreja),
    microchip: Boolean(r.microchip),
    microchipNumero: r.microchip_numero || '',
    fechaEntrada: r.fecha_entrada || '',
    fechaSalida: r.fecha_salida || '',
    sigueIngresado: Boolean(r.sigue_ingresado),
    estadoActual: r.estado_actual || 'En clínica',
    medicacion: r.medicacion || '',
    observaciones: r.observaciones || '',
  };
}

const dbService = {
  getSupabaseConfig(): SupabaseConfig {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SUPABASE);
      if (!raw) return { url: '', anonKey: '' };
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: (parsed.url || '').trim().replace(/\/+$/, ''),
        anonKey: (parsed.anonKey || '').trim(),
      };
    } catch {
      return { url: '', anonKey: '' };
    }
  },

  saveSupabaseConfig(config: SupabaseConfig): SupabaseConfig {
    const clean: SupabaseConfig = {
      url: config.url.trim().replace(/\/+$/, ''),
      anonKey: config.anonKey.trim(),
    };
    localStorage.setItem(STORAGE_KEYS.SUPABASE, JSON.stringify(clean));
    return clean;
  },

  isSupabaseConfigured(config?: SupabaseConfig): boolean {
    const c = config || this.getSupabaseConfig();
    return Boolean(c.url && c.anonKey && c.url.startsWith('http'));
  },

  getLocalFichas(): FichaVeterinaria[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.FICHAS);
      if (!raw) {
        localStorage.setItem(STORAGE_KEYS.FICHAS, JSON.stringify(INITIAL_FICHAS));
        return INITIAL_FICHAS;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return INITIAL_FICHAS;
      return parsed.map((item) => ({
        ...item,
        testsAdicionales: Array.isArray(item.testsAdicionales) ? item.testsAdicionales : [],
      }));
    } catch {
      return INITIAL_FICHAS;
    }
  },

  saveLocalFichas(fichas: FichaVeterinaria[]): void {
    localStorage.setItem(STORAGE_KEYS.FICHAS, JSON.stringify(fichas));
  },

  getColonias(): string[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.COLONIAS);
      const base = raw ? (JSON.parse(raw) as string[]) : DEFAULT_COLONIAS;
      const merged = Array.from(new Set([...DEFAULT_COLONIAS, ...(Array.isArray(base) ? base : [])]));
      return merged;
    } catch {
      return DEFAULT_COLONIAS;
    }
  },

  addColonia(nombre: string): string[] {
    const clean = nombre.trim();
    const actuales = this.getColonias();
    if (!clean) return actuales;
    if (actuales.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      return actuales;
    }
    const next = [...actuales, clean];
    localStorage.setItem(STORAGE_KEYS.COLONIAS, JSON.stringify(next));
    return next;
  },

  async testSupabaseConnection(config: SupabaseConfig): Promise<{ ok: boolean; message: string }> {
    const url = config.url.trim().replace(/\/+$/, '');
    const anonKey = config.anonKey.trim();
    if (!url || !anonKey) {
      return { ok: false, message: 'Introduce la URL y la Anon Key de Supabase.' };
    }
    try {
      const res = await fetch(`${url}/rest/v1/fichas_veterinarias?select=id&limit=1`, {
        method: 'GET',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          ok: false,
          message: `Error ${res.status}: verifica que la tabla fichas_veterinarias exista y tenga políticas RLS.`,
          ...(errText ? {} : {}),
        };
      }
      return { ok: true, message: 'Conexión verificada con Supabase REST API.' };
    } catch {
      return {
        ok: false,
        message: 'No se pudo conectar con Supabase. Se mantiene el respaldo local.',
      };
    }
  },

  async fetchFichas(): Promise<{ fichas: FichaVeterinaria[]; syncedFromCloud: boolean; error?: string }> {
    const localFichas = this.getLocalFichas();
    const cfg = this.getSupabaseConfig();
    if (!this.isSupabaseConfigured(cfg)) {
      return { fichas: localFichas, syncedFromCloud: false };
    }

    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/fichas_veterinarias?select=*&order=created_at.desc`,
        {
          method: 'GET',
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${cfg.anonKey}`,
          },
        }
      );
      if (!res.ok) {
        return {
          fichas: localFichas,
          syncedFromCloud: false,
          error: `Error HTTP ${res.status} al leer Supabase. Mostrando datos locales.`,
        };
      }
      const rows = (await res.json()) as SupabaseRow[];
      if (Array.isArray(rows) && rows.length > 0) {
        const mapped = rows.map(fromSupabaseRow);
        this.saveLocalFichas(mapped);
        return { fichas: mapped, syncedFromCloud: true };
      }
      return { fichas: localFichas, syncedFromCloud: true };
    } catch {
      return {
        fichas: localFichas,
        syncedFromCloud: false,
        error: 'Sin conexión a Supabase. Trabajando con almacenamiento local.',
      };
    }
  },

  async saveFicha(ficha: FichaVeterinaria): Promise<{ fichas: FichaVeterinaria[]; syncedToCloud: boolean }> {
    const current = this.getLocalFichas();
    const existsIdx = current.findIndex((item) => item.id === ficha.id);
    const updated =
      existsIdx >= 0
        ? current.map((item) => (item.id === ficha.id ? ficha : item))
        : [ficha, ...current];

    this.saveLocalFichas(updated);
    this.addColonia(ficha.colonia);

    const cfg = this.getSupabaseConfig();
    if (!this.isSupabaseConfigured(cfg)) {
      return { fichas: updated, syncedToCloud: false };
    }

    try {
      const res = await fetch(`${cfg.url}/rest/v1/fichas_veterinarias`, {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify(toSupabaseRow(ficha)),
      });
      return { fichas: updated, syncedToCloud: res.ok };
    } catch {
      return { fichas: updated, syncedToCloud: false };
    }
  },

  async deleteFicha(id: string): Promise<{ fichas: FichaVeterinaria[]; syncedToCloud: boolean }> {
    const current = this.getLocalFichas();
    const updated = current.filter((item) => item.id !== id);
    this.saveLocalFichas(updated);

    const cfg = this.getSupabaseConfig();
    if (!this.isSupabaseConfigured(cfg)) {
      return { fichas: updated, syncedToCloud: false };
    }

    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/fichas_veterinarias?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${cfg.anonKey}`,
          },
        }
      );
      return { fichas: updated, syncedToCloud: res.ok };
    } catch {
      return { fichas: updated, syncedToCloud: false };
    }
  },

  async pushAllLocalToSupabase(fichas: FichaVeterinaria[]): Promise<{ ok: boolean; message: string }> {
    const cfg = this.getSupabaseConfig();
    if (!this.isSupabaseConfigured(cfg)) {
      return { ok: false, message: 'Configura primero la URL y Anon Key de Supabase.' };
    }
    try {
      const payload = fichas.map(toSupabaseRow);
      const res = await fetch(`${cfg.url}/rest/v1/fichas_veterinarias`, {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return { ok: false, message: `Error ${res.status} al sincronizar fichas con Supabase.` };
      }
      return { ok: true, message: `${fichas.length} fichas sincronizadas con Supabase.` };
    } catch {
      return { ok: false, message: 'Fallo de red al intentar sincronizar con Supabase.' };
    }
  },
};

// ============================================================================
// UTILIDADES DE IMAGEN Y EXPORTACIÓN CSV
// ============================================================================

async function readAndOptimizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width <= maxSide && height <= maxSide) {
          resolve(dataUrl);
          return;
        }
        if (width > height) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function csvEscape(val: string | boolean): string {
  const str = typeof val === 'boolean' ? (val ? 'Sí' : 'No') : String(val ?? '');
  const cleaned = str.replace(/\r?\n/g, ' ');
  return `"${cleaned.replace(/"/g, '""')}"`;
}

function exportFichasToCSV(fichas: FichaVeterinaria[]): void {
  const headers = [
    'ID Ficha',
    'Fecha Registro',
    'Colonia Felina',
    'Voluntario',
    'Teléfono Voluntario',
    'Clínica / Veterinario',
    'Gato (Nombre / ID)',
    'Sexo',
    'Edad',
    'Capa / Descripción',
    'Peso (kg)',
    'Intervenciones',
    'Detalle Intervención',
    'Test FeLV/FIV',
    'Otros Tests y Analíticas',
    'Marcaje Oreja (CER)',
    'Microchip',
    'Número Microchip',
    'Fecha Entrada',
    'Fecha Salida',
    'Sigue Ingresado',
    'Estado Actual',
    'Medicación / Pauta',
    'Observaciones',
  ];

  const rows = fichas.map((f) =>
    [
      f.id,
      f.fechaRegistro,
      f.colonia,
      f.voluntario,
      f.telefonoVoluntario,
      f.clinicaVeterinario,
      f.gatoNombreId,
      f.sexo,
      f.edad,
      f.capa,
      f.pesoKg,
      f.intervenciones.join(', '),
      f.intervencionDetalle,
      f.testFelvFiv,
      (f.testsAdicionales || []).map((t) => `${t.nombre}: ${t.resultado}`).join(' | '),
      f.marcajeOreja,
      f.microchip,
      f.microchipNumero,
      f.fechaEntrada,
      f.sigueIngresado ? 'En clínica' : f.fechaSalida,
      f.sigueIngresado,
      f.estadoActual,
      f.medicacion,
      f.observaciones,
    ]
      .map(csvEscape)
      .join(';')
  );

  const csvContent = '\uFEFF' + [headers.map(csvEscape).join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Control_Veterinario_Colonias_Felinas_${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================================
// COMPONENTES AUXILIARES DE UI ORGÁNICA
// ============================================================================

function getEstadoBadgeStyle(estado: EstadoActualType) {
  switch (estado) {
    case 'Listo para suelta':
      return {
        bg: 'bg-[#E6F0EA]',
        text: 'text-[#26543C]',
        icon: CheckCircle2,
      };
    case 'En clínica':
      return {
        bg: 'bg-[#FDF0EA]',
        text: 'text-[#C25934]',
        icon: HeartPulse,
      };
    case 'En acogida':
      return {
        bg: 'bg-[#FCE8EC]',
        text: 'text-[#A2344D]',
        icon: ShieldAlert,
      };
  }
}

function getTestBadgeStyle(test: TestFelvFivType) {
  if (test === 'Negativo') {
    return 'bg-[#E6F0EA] text-[#26543C]';
  }
  if (test === 'Positivo FIV' || test === 'Positivo FeLV') {
    return 'bg-[#FCE8EC] text-[#A2344D]';
  }
  return 'bg-[#F5ECEA] text-[#6E5258]';
}

function getGeneralTestBadgeStyle(resultado: ResultadoTestGeneral) {
  if (resultado === 'Negativo' || resultado === 'Normal') {
    return 'bg-[#E6F0EA] text-[#26543C]';
  }
  return 'bg-[#FCE8EC] text-[#A2344D]';
}

function CatPhoto({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F5ECEA] text-[#6E5258] ${className}`}
        aria-label={alt}
      >
        <Camera className="w-6 h-6 text-[#6E5258]/70" strokeWidth={1.75} />
        <span className="text-[11px] font-medium mt-1">Sin foto</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover ${className}`}
    />
  );
}

function OrganicToggle({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  id: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 min-h-[44px]">
      <label htmlFor={id} className="flex-1 cursor-pointer select-none">
        <span className="block text-[14px] font-medium text-[#332024]">{label}</span>
        {description && (
          <span className="block text-[12px] text-[#6E5258] mt-0.5">{description}</span>
        )}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[28px] w-[50px] shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#993A8B] ${
          checked ? 'bg-[#993A8B]' : 'bg-[#CEB8B5]'
        }`}
      >
        <span
          className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-[25px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}

// ============================================================================
// APLICACIÓN PRINCIPAL COLONIACARE
// ============================================================================

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('nueva');
  const [fichas, setFichas] = useState<FichaVeterinaria[]>(() => dbService.getLocalFichas());
  const [colonias, setColonias] = useState<string[]>(() => dbService.getColonias());
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() =>
    dbService.getSupabaseConfig()
  );
  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);

  // Estado de Pestaña "Fichas"
  const [searchQuery, setSearchQuery] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<'Todos' | EstadoActualType>('Todos');
  const [coloniaFiltro, setColoniaFiltro] = useState<string>('Todas');
  const [selectedFicha, setSelectedFicha] = useState<FichaVeterinaria | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Estado de Formulario ("Nueva Ficha")
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const [fechaRegistro, setFechaRegistro] = useState<string>(getTodayISO());
  const [colonia, setColonia] = useState<string>(() => colonias[0] || DEFAULT_COLONIAS[0]);
  const [addingNewColonia, setAddingNewColonia] = useState(false);
  const [newColoniaInput, setNewColoniaInput] = useState('');

  const [voluntario, setVoluntario] = useState('');
  const [telefonoVoluntario, setTelefonoVoluntario] = useState('');
  const [clinicaVeterinario, setClinicaVeterinario] = useState('');

  const [gatoNombreId, setGatoNombreId] = useState('');
  const [sexo, setSexo] = useState<SexoType>('Hembra');
  const [edad, setEdad] = useState<EdadType>('Adulto');
  const [capa, setCapa] = useState('');
  const [pesoKg, setPesoKg] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');

  const [intervenciones, setIntervenciones] = useState<IntervencionType[]>(['Esterilización CER']);
  const [intervencionDetalle, setIntervencionDetalle] = useState('');
  const [testFelvFiv, setTestFelvFiv] = useState<TestFelvFivType>('No realizado');
  const [testsAdicionales, setTestsAdicionales] = useState<TestClinicoItem[]>([]);
  const [addingCustomTest, setAddingCustomTest] = useState(false);
  const [customTestName, setCustomTestName] = useState('');
  const [marcajeOreja, setMarcajeOreja] = useState(true);
  const [microchip, setMicrochip] = useState(false);
  const [microchipNumero, setMicrochipNumero] = useState('');

  const [fechaEntrada, setFechaEntrada] = useState<string>(getTodayISO());
  const [fechaSalida, setFechaSalida] = useState<string>(getTodayISO());
  const [sigueIngresado, setSigueIngresado] = useState(false);
  const [estadoActual, setEstadoActual] = useState<EstadoActualType>('Listo para suelta');
  const [medicacion, setMedicacion] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Estado de Pestaña "Colonias & Sync"
  const [supabasePanelOpen, setSupabasePanelOpen] = useState(false);
  const [sbUrlInput, setSbUrlInput] = useState(supabaseConfig.url);
  const [sbKeyInput, setSbKeyInput] = useState(supabaseConfig.anonKey);
  const [sbStatusFeedback, setSbStatusFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isTestingSb, setIsTestingSb] = useState(false);
  const [isSyncingSb, setIsSyncingSb] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  // Carga inicial desde servicio (localStorage o Supabase si está configurado)
  useEffect(() => {
    let mounted = true;
    dbService.fetchFichas().then((res) => {
      if (!mounted) return;
      setFichas(res.fichas);
      setIsCloudSynced(res.syncedFromCloud);
      const uniqueFromFichas = Array.from(
        new Set([...dbService.getColonias(), ...res.fichas.map((f) => f.colonia).filter(Boolean)])
      );
      setColonias(uniqueFromFichas);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-ocultar toast
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Sincronía lógica entre toggle "Sigue ingresado" y "Estado actual"
  const handleToggleIngresado = (next: boolean) => {
    setSigueIngresado(next);
    if (next) {
      setEstadoActual('En clínica');
    } else if (estadoActual === 'En clínica') {
      setEstadoActual('Listo para suelta');
    }
  };

  const handleSelectEstado = (next: EstadoActualType) => {
    setEstadoActual(next);
    if (next === 'En clínica') {
      setSigueIngresado(true);
    } else {
      setSigueIngresado(false);
    }
  };

  const handleToggleIntervencion = (item: IntervencionType) => {
    setIntervenciones((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimized = await readAndOptimizePhoto(file);
      setFotoUrl(optimized);
    } catch {
      setFormError('No pudimos procesar la fotografía seleccionada.');
    }
    e.target.value = '';
  };

  const handleAddNewColonia = () => {
    const trimmed = newColoniaInput.trim();
    if (!trimmed) return;
    const updated = dbService.addColonia(trimmed);
    setColonias(updated);
    setColonia(trimmed);
    setNewColoniaInput('');
    setAddingNewColonia(false);
  };

  const handleToggleHabitualTest = (
    nombre: string,
    defaultResult: ResultadoTestGeneral
  ) => {
    setTestsAdicionales((prev) => {
      const exists = prev.some((t) => t.nombre === nombre);
      if (exists) {
        return prev.filter((t) => t.nombre !== nombre);
      }
      return [...prev, { nombre, resultado: defaultResult }];
    });
  };

  const handleSetTestResult = (nombre: string, resultado: ResultadoTestGeneral) => {
    setTestsAdicionales((prev) =>
      prev.map((t) => (t.nombre === nombre ? { ...t, resultado } : t))
    );
  };

  const handleAddCustomTest = () => {
    const clean = customTestName.trim();
    if (!clean) return;
    setTestsAdicionales((prev) => {
      if (prev.some((t) => t.nombre.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return [...prev, { nombre: clean, resultado: 'Negativo' }];
    });
    setCustomTestName('');
    setAddingCustomTest(false);
  };

  const resetForm = () => {
    setFechaRegistro(getTodayISO());
    setVoluntario('');
    setTelefonoVoluntario('');
    setClinicaVeterinario('');
    setGatoNombreId('');
    setSexo('Hembra');
    setEdad('Adulto');
    setCapa('');
    setPesoKg('');
    setFotoUrl('');
    setIntervenciones(['Esterilización CER']);
    setIntervencionDetalle('');
    setTestFelvFiv('No realizado');
    setTestsAdicionales([]);
    setAddingCustomTest(false);
    setCustomTestName('');
    setMarcajeOreja(true);
    setMicrochip(false);
    setMicrochipNumero('');
    setFechaEntrada(getTodayISO());
    setFechaSalida(getTodayISO());
    setSigueIngresado(false);
    setEstadoActual('Listo para suelta');
    setMedicacion('');
    setObservaciones('');
    setFormError(null);
  };

  const handleSaveFicha = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!gatoNombreId.trim()) {
      setFormError('Indica el nombre o identificador del gato (ej. "Bigotes / ID #045").');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!colonia.trim()) {
      setFormError('Selecciona o añade una colonia felina.');
      return;
    }

    setIsSaving(true);
    const nextNumber = fichas.length + 42;
    const nuevaFicha: FichaVeterinaria = {
      id: `CC-${new Date().getFullYear()}-${String(nextNumber).padStart(3, '0')}-${Date.now()
        .toString()
        .slice(-3)}`,
      createdAt: new Date().toISOString(),
      fechaRegistro,
      colonia: colonia.trim(),
      voluntario: voluntario.trim() || 'Voluntariado CER',
      telefonoVoluntario: telefonoVoluntario.trim(),
      clinicaVeterinario: clinicaVeterinario.trim(),
      gatoNombreId: gatoNombreId.trim(),
      sexo,
      edad,
      capa: capa.trim(),
      pesoKg: pesoKg.trim(),
      fotoUrl,
      intervenciones,
      intervencionDetalle: intervencionDetalle.trim(),
      testFelvFiv,
      testsAdicionales,
      marcajeOreja,
      microchip,
      microchipNumero: microchip ? microchipNumero.trim() : '',
      fechaEntrada,
      fechaSalida: sigueIngresado ? '' : fechaSalida,
      sigueIngresado,
      estadoActual,
      medicacion: medicacion.trim(),
      observaciones: observaciones.trim(),
    };

    const result = await dbService.saveFicha(nuevaFicha);
    setFichas(result.fichas);
    setColonias(dbService.getColonias());
    setIsSaving(false);
    resetForm();
    setToastMessage(
      result.syncedToCloud
        ? 'Ficha guardada y sincronizada con Supabase.'
        : 'Ficha veterinaria guardada correctamente.'
    );
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateEstadoFromModal = async (ficha: FichaVeterinaria, nextEstado: EstadoActualType) => {
    const updated: FichaVeterinaria = {
      ...ficha,
      estadoActual: nextEstado,
      sigueIngresado: nextEstado === 'En clínica',
      fechaSalida:
        nextEstado === 'En clínica' ? '' : ficha.fechaSalida || getTodayISO(),
    };
    const res = await dbService.saveFicha(updated);
    setFichas(res.fichas);
    setSelectedFicha(updated);
    setToastMessage(`Estado actualizado a "${nextEstado}".`);
  };

  const handleDeleteFicha = async (id: string) => {
    const res = await dbService.deleteFicha(id);
    setFichas(res.fichas);
    setSelectedFicha(null);
    setConfirmDeleteId(null);
    setToastMessage('Ficha eliminada del registro.');
  };

  // Filtrado de fichas en Tab 1
  const filteredFichas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fichas.filter((f) => {
      if (estadoFiltro !== 'Todos' && f.estadoActual !== estadoFiltro) return false;
      if (coloniaFiltro !== 'Todas' && f.colonia !== coloniaFiltro) return false;
      if (!q) return true;
      return (
        f.gatoNombreId.toLowerCase().includes(q) ||
        f.colonia.toLowerCase().includes(q) ||
        f.voluntario.toLowerCase().includes(q) ||
        f.capa.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        (f.testsAdicionales || []).some(
          (t) =>
            t.nombre.toLowerCase().includes(q) ||
            t.resultado.toLowerCase().includes(q)
        )
      );
    });
  }, [fichas, searchQuery, estadoFiltro, coloniaFiltro]);

  // Estadísticas por colonia en Tab 3
  const coloniasStats = useMemo(() => {
    const allNames = Array.from(
      new Set([...colonias, ...fichas.map((f) => f.colonia).filter(Boolean)])
    );
    return allNames.map((nombre) => {
      const items = fichas.filter((f) => f.colonia === nombre);
      const esterilizados = items.filter((f) =>
        f.intervenciones.includes('Esterilización CER')
      ).length;
      const ingresados = items.filter((f) => f.estadoActual === 'En clínica').length;
      const positivos = items.filter(
        (f) =>
          f.testFelvFiv === 'Positivo FIV' ||
          f.testFelvFiv === 'Positivo FeLV' ||
          (f.testsAdicionales || []).some(
            (t) => t.resultado === 'Positivo' || t.resultado === 'Alterado'
          )
      ).length;
      const listos = items.filter((f) => f.estadoActual === 'Listo para suelta').length;
      return {
        nombre,
        total: items.length,
        esterilizados,
        ingresados,
        positivos,
        listos,
      };
    });
  }, [colonias, fichas]);

  const handleSaveAndTestSupabase = async () => {
    setIsTestingSb(true);
    setSbStatusFeedback(null);
    const saved = dbService.saveSupabaseConfig({ url: sbUrlInput, anonKey: sbKeyInput });
    setSupabaseConfig(saved);

    if (!saved.url || !saved.anonKey) {
      setIsCloudSynced(false);
      setIsTestingSb(false);
      setSbStatusFeedback({
        type: 'info',
        text: 'Credenciales borradas. Modo Local Activo.',
      });
      return;
    }

    const res = await dbService.testSupabaseConnection(saved);
    setIsCloudSynced(res.ok);
    setIsTestingSb(false);
    setSbStatusFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleManualSyncSupabase = async () => {
    setIsSyncingSb(true);
    setSbStatusFeedback(null);
    const pushRes = await dbService.pushAllLocalToSupabase(fichas);
    if (pushRes.ok) {
      const pullRes = await dbService.fetchFichas();
      setFichas(pullRes.fichas);
      setIsCloudSynced(true);
    }
    setIsSyncingSb(false);
    setSbStatusFeedback({
      type: pushRes.ok ? 'success' : 'error',
      text: pushRes.message,
    });
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SQL_SCRIPT);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2500);
    } catch {
      setSbStatusFeedback({
        type: 'info',
        text: 'Copia el script manualmente desde el cuadro SQL.',
      });
    }
  };

  const switchTab = (tab: TabId) => {
    setActiveTab(tab);
    setSelectedFicha(null);
    scrollContainerRef.current?.scrollTo({ top: 0 });
  };

  return (
    <>
      {/* ====================================================================
          MARCO MÓVIL CENTRADO (390x844px sobre fondo neutro #F0E8E6)
          ==================================================================== */}
      <div className="no-print min-h-screen w-full bg-[#F0E8E6] flex items-center justify-center sm:py-6 sm:px-4">
        <div className="w-full sm:w-[390px] h-[100dvh] sm:h-[844px] bg-[#FBF7F5] sm:rounded-[28px] sm:border sm:border-[#E6D7D4] sm:shadow-[0_12px_40px_rgba(35,39,36,0.08)] flex flex-col overflow-hidden relative">
          {/* HEADER SUPERIOR COMPACTO (54px) */}
          <header className="h-[54px] shrink-0 px-[20px] bg-[#FBF7F5]/95 backdrop-blur-md border-b border-[#E6D7D4] flex items-center justify-between z-20">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-[10px] bg-[#A2574F] flex items-center justify-center shrink-0">
                <Stethoscope className="w-[18px] h-[18px] text-white" strokeWidth={1.75} />
              </div>
              <span className="text-[13px] font-bold tracking-[-0.01em] text-[#332024] leading-[1.15]">
                Control Veterinario Colonias Felinas
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTab === 'fichas' ? (
                <button
                  type="button"
                  onClick={() => exportFichasToCSV(filteredFichas)}
                  disabled={filteredFichas.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full bg-[#F8EAF4] hover:bg-[#F0DCEC] disabled:opacity-50 text-[#993A8B] text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Exportar CSV / Excel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchTab('colonias')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5ECEA] text-[#6E5258] text-[11px] font-semibold whitespace-nowrap shrink-0 hover:text-[#332024] transition-colors cursor-pointer"
                >
                  {isCloudSynced ? (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-[#993A8B]" strokeWidth={1.75} />
                      <span className="text-[#26543C]">Supabase</span>
                    </>
                  ) : (
                    <>
                      <CloudOff className="w-3.5 h-3.5 text-[#6E5258]" strokeWidth={1.75} />
                      <span>Local</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </header>

          {/* TOAST DE CONFIRMACIÓN FLOTANTE */}
          {toastMessage && (
            <div className="absolute top-[64px] left-[20px] right-[20px] z-30 bg-[#993A8B] text-white px-4 py-3 rounded-[14px] shadow-[0_8px_24px_rgba(35,39,36,0.16)] flex items-center justify-between gap-2 text-[13px] font-medium">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="p-1 rounded-full hover:bg-white/15"
                aria-label="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          )}

          {/* CUERPO PRINCIPAL CON SCROLL */}
          <main
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto organic-scroll px-[20px] py-[16px]"
          >
            {/* ============================================================
                PESTAÑA 1: FICHAS (HISTORIAL Y EXPORTACIÓN)
                ============================================================ */}
            {activeTab === 'fichas' && (
              <div className="space-y-[16px] pb-4">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#332024] leading-tight">
                      Fichas Clínicas
                    </h1>
                    <p className="text-[13px] text-[#6E5258] mt-0.5 tabular-nums">
                      {filteredFichas.length} de {fichas.length} intervenciones registradas
                    </p>
                  </div>
                  {coloniaFiltro !== 'Todas' && (
                    <button
                      type="button"
                      onClick={() => setColoniaFiltro('Todas')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8EAF4] text-[#993A8B] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span className="max-w-[110px] truncate">{coloniaFiltro}</span>
                      <X className="w-3 h-3" strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                {/* Buscador en tiempo real */}
                <div className="relative">
                  <Search
                    className="w-[18px] h-[18px] text-[#6E5258] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar gato, colonia o voluntario..."
                    className="w-full h-[46px] pl-10 pr-4 bg-[#F5ECEA] border border-[#E6D7D4] rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/80 focus:outline-none focus:border-[#993A8B] focus:bg-white transition-colors"
                  />
                </div>

                {/* Filtros tipo chip */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {(['Todos', 'En clínica', 'Listo para suelta', 'En acogida'] as const).map(
                    (estado) => {
                      const active = estadoFiltro === estado;
                      return (
                        <button
                          key={estado}
                          type="button"
                          onClick={() => setEstadoFiltro(estado)}
                          className={`px-3.5 min-h-[38px] rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#993A8B] text-white'
                              : 'bg-white border border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                          }`}
                        >
                          {estado}
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Lista de fichas */}
                {filteredFichas.length === 0 ? (
                  <div className="bg-white border border-[#E6D7D4] rounded-[20px] p-6 text-center space-y-3 shadow-[0_8px_24px_rgba(35,39,36,0.04)]">
                    <div className="w-12 h-12 rounded-full bg-[#F5ECEA] flex items-center justify-center mx-auto">
                      <Filter className="w-5 h-5 text-[#6E5258]" strokeWidth={1.75} />
                    </div>
                    <div>
                      <p className="text-[16px] font-semibold text-[#332024]">
                        Sin fichas coincidentes
                      </p>
                      <p className="text-[13px] text-[#6E5258] mt-1">
                        Prueba a limpiar los filtros o registra una nueva intervención CER.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setEstadoFiltro('Todos');
                        setColoniaFiltro('Todas');
                      }}
                      className="px-4 py-2 rounded-full bg-[#F5ECEA] text-[#332024] text-[13px] font-semibold hover:bg-[#E6D7D4] transition-colors cursor-pointer"
                    >
                      Restablecer filtros
                    </button>
                  </div>
                ) : (
                  <div className="space-y-[12px]">
                    {filteredFichas.map((ficha) => {
                      const estadoStyle = getEstadoBadgeStyle(ficha.estadoActual);
                      const EstadoIcon = estadoStyle.icon;
                      const isPositive =
                        ficha.testFelvFiv === 'Positivo FIV' ||
                        ficha.testFelvFiv === 'Positivo FeLV';
                      const positiveOtherTests = (ficha.testsAdicionales || []).filter(
                        (t) => t.resultado === 'Positivo' || t.resultado === 'Alterado'
                      );

                      return (
                        <button
                          key={ficha.id}
                          type="button"
                          onClick={() => {
                            setSelectedFicha(ficha);
                            setConfirmDeleteId(null);
                          }}
                          className="w-full text-left bg-white border border-[#E6D7D4] rounded-[20px] p-3.5 shadow-[0_8px_24px_rgba(35,39,36,0.04)] hover:border-[#BF7587] transition-colors cursor-pointer block"
                        >
                          <div className="flex items-start gap-3">
                            <CatPhoto
                              src={ficha.fotoUrl}
                              alt={ficha.gatoNombreId}
                              className="w-[72px] h-[72px] rounded-[14px] shrink-0 border border-[#E6D7D4]"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <h2 className="text-[16px] font-semibold text-[#332024] truncate">
                                  {ficha.gatoNombreId}
                                </h2>
                                <ChevronRight
                                  className="w-4 h-4 text-[#6E5258] shrink-0 mt-1"
                                  strokeWidth={1.75}
                                />
                              </div>

                              <p className="text-[12px] text-[#6E5258] mt-0.5 truncate">
                                {ficha.colonia} · {formatDateES(ficha.fechaRegistro)}
                              </p>

                              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${estadoStyle.bg} ${estadoStyle.text}`}
                                >
                                  <EstadoIcon className="w-3 h-3" strokeWidth={2} />
                                  <span>{ficha.estadoActual}</span>
                                </span>

                                {isPositive && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FCE8EC] text-[#A2344D]">
                                    <AlertCircle className="w-3 h-3" strokeWidth={2} />
                                    <span>{ficha.testFelvFiv}</span>
                                  </span>
                                )}

                                {positiveOtherTests.map((t) => (
                                  <span
                                    key={t.nombre}
                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FCE8EC] text-[#A2344D]"
                                  >
                                    <AlertCircle className="w-3 h-3" strokeWidth={2} />
                                    <span>
                                      {t.nombre.split(' ')[0]}: {t.resultado}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-[#E6D7D4]/70 flex items-center justify-between text-[12px] text-[#6E5258]">
                            <span className="truncate pr-2">
                              {ficha.intervenciones.length > 0
                                ? ficha.intervenciones.join(' · ')
                                : 'Sin intervención especificada'}
                            </span>
                            <span className="shrink-0 font-medium text-[#332024] tabular-nums">
                              {ficha.voluntario || 'Voluntario'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ============================================================
                PESTAÑA 2: NUEVA FICHA (FORMULARIO VETERINARIO - DEFECTO)
                ============================================================ */}
            {activeTab === 'nueva' && (
              <form onSubmit={handleSaveFicha} className="space-y-[16px] pb-6" noValidate>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#332024] leading-tight">
                      Nueva Ficha
                    </h1>
                    <p className="text-[13px] text-[#6E5258] mt-0.5">
                      Registro de intervención clínica CER
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-[13px] font-semibold text-[#6E5258] hover:text-[#332024] px-2 py-1 min-h-[36px] cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="bg-[#FCE8EC] border border-[#A2344D]/25 text-[#A2344D] px-4 py-3 rounded-[14px] text-[13px] font-medium flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
                    <span>{formError}</span>
                  </div>
                )}

                {/* BLOQUE 1: FOTOGRAFÍA DEL GATO */}
                <section className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 shadow-[0_8px_24px_rgba(35,39,36,0.04)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[16px] font-semibold text-[#332024]">
                      1. Fotografía del gato
                    </h2>
                    {fotoUrl && (
                      <button
                        type="button"
                        onClick={() => setFotoUrl('')}
                        className="text-[12px] font-semibold text-[#A2344D] hover:underline cursor-pointer"
                      >
                        Eliminar foto
                      </button>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />

                  {fotoUrl ? (
                    <div className="relative rounded-[16px] overflow-hidden border border-[#E6D7D4] bg-[#F5ECEA]">
                      <CatPhoto
                        src={fotoUrl}
                        alt="Vista previa del gato"
                        className="w-full h-[196px]"
                      />
                      <div className="p-2.5 bg-white/95 backdrop-blur-sm border-t border-[#E6D7D4] flex items-center justify-between">
                        <span className="text-[12px] font-medium text-[#6E5258]">
                          Imagen lista para ficha
                        </span>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5ECEA] hover:bg-[#E6D7D4] text-[#332024] text-[12px] font-semibold transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Cambiar foto</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-[#CEB8B5] bg-[#F5ECEA] hover:bg-[#EDE0DD] rounded-[16px] py-7 px-4 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-full bg-white border border-[#E6D7D4] flex items-center justify-center mb-2.5">
                        <Camera className="w-5 h-5 text-[#A2574F]" strokeWidth={1.75} />
                      </div>
                      <span className="text-[14px] font-semibold text-[#332024]">
                        Tomar o subir fotografía
                      </span>
                      <span className="text-[12px] text-[#6E5258] mt-0.5">
                        Cámara directa o galería del dispositivo
                      </span>
                    </button>
                  )}

                  {/* 3 botones rápidos de foto de ejemplo */}
                  <div className="pt-1">
                    <span className="block text-[12px] font-medium text-[#6E5258] mb-1.5">
                      Usar foto de ejemplo:
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {SAMPLE_PHOTOS.map((sample) => {
                        const isSelected = fotoUrl === sample.url;
                        return (
                          <button
                            key={sample.id}
                            type="button"
                            onClick={() => setFotoUrl(sample.url)}
                            className={`py-2 px-2 rounded-[12px] text-[12px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#F8EAF4] border-[#993A8B] text-[#993A8B]'
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {sample.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* BLOQUE 2: IDENTIFICACIÓN Y LOGÍSTICA */}
                <section className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 shadow-[0_8px_24px_rgba(35,39,36,0.04)] space-y-3.5">
                  <h2 className="text-[16px] font-semibold text-[#332024]">
                    2. Identificación y logística
                  </h2>

                  <div>
                    <label
                      htmlFor="fechaRegistro"
                      className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                    >
                      Fecha de registro (FECHA)
                    </label>
                    <input
                      id="fechaRegistro"
                      type="date"
                      value={fechaRegistro}
                      onChange={(e) => setFechaRegistro(e.target.value)}
                      className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] focus:outline-none transition-colors tabular-nums"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="coloniaSelect"
                        className="text-[13px] font-semibold text-[#6E5258]"
                      >
                        Colonia Felina
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingNewColonia((v) => !v)}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#A2574F] hover:text-[#85443D] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{addingNewColonia ? 'Cancelar' : 'Nueva colonia'}</span>
                      </button>
                    </div>

                    {addingNewColonia ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newColoniaInput}
                          onChange={(e) => setNewColoniaInput(e.target.value)}
                          placeholder="Nombre de nueva colonia..."
                          className="flex-1 h-[46px] px-3.5 bg-[#F5ECEA] border border-[#993A8B] rounded-[14px] text-[15px] text-[#332024] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddNewColonia}
                          className="h-[46px] px-4 rounded-[14px] bg-[#993A8B] hover:bg-[#7D2D71] text-white text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Añadir
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <select
                          id="coloniaSelect"
                          value={colonia}
                          onChange={(e) => setColonia(e.target.value)}
                          className="w-full h-[46px] pl-3.5 pr-9 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] appearance-none focus:outline-none transition-colors"
                        >
                          {colonias.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-[#6E5258] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          strokeWidth={1.75}
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="voluntarioInput"
                      className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                    >
                      Voluntario/a responsable
                    </label>
                    <input
                      id="voluntarioInput"
                      type="text"
                      value={voluntario}
                      onChange={(e) => setVoluntario(e.target.value)}
                      placeholder="Nombre del responsable"
                      className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {VOLUNTARIOS_SUGERIDOS.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVoluntario(v)}
                          className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                            voluntario === v
                              ? 'bg-[#F8EAF4] text-[#993A8B]'
                              : 'bg-[#FBF7F5] border border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label
                        htmlFor="telefonoVoluntario"
                        className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                      >
                        Teléfono (opcional)
                      </label>
                      <input
                        id="telefonoVoluntario"
                        type="tel"
                        value={telefonoVoluntario}
                        onChange={(e) => setTelefonoVoluntario(e.target.value)}
                        placeholder="Ej. 612 340 891"
                        className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="clinicaVeterinario"
                        className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                      >
                        Clínica / Veterinario (opcional)
                      </label>
                      <input
                        id="clinicaVeterinario"
                        type="text"
                        value={clinicaVeterinario}
                        onChange={(e) => setClinicaVeterinario(e.target.value)}
                        placeholder="Ej. Clínica Vet Vida · Dra. Navarro"
                        className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                </section>

                {/* BLOQUE 3: DATOS DEL / DE LOS GATO/S */}
                <section className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 shadow-[0_8px_24px_rgba(35,39,36,0.04)] space-y-3.5">
                  <h2 className="text-[16px] font-semibold text-[#332024]">
                    3. Datos del gato
                  </h2>

                  <div>
                    <label
                      htmlFor="gatoNombreId"
                      className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                    >
                      Gato/s (Nombre o ID) *
                    </label>
                    <input
                      id="gatoNombreId"
                      type="text"
                      required
                      value={gatoNombreId}
                      onChange={(e) => setGatoNombreId(e.target.value)}
                      placeholder="Bigotes / ID #042"
                      className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <span className="block text-[13px] font-semibold text-[#6E5258] mb-1.5">
                      Sexo
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Macho', 'Hembra', 'Desconocido'] as const).map((op) => {
                        const active = sexo === op;
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => setSexo(op)}
                            className={`h-[40px] px-2 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#993A8B] border-[#993A8B] text-white'
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[13px] font-semibold text-[#6E5258] mb-1.5">
                      Edad estimada
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Cachorro', 'Adulto', 'Senior'] as const).map((op) => {
                        const active = edad === op;
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => setEdad(op)}
                            className={`h-[40px] px-2 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#993A8B] border-[#993A8B] text-white'
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_96px] gap-2.5">
                    <div>
                      <label
                        htmlFor="capaInput"
                        className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                      >
                        Capa / Descripción
                      </label>
                      <input
                        id="capaInput"
                        type="text"
                        value={capa}
                        onChange={(e) => setCapa(e.target.value)}
                        placeholder="Carey, mancha blanca..."
                        className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pesoInput"
                        className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                      >
                        Peso (kg)
                      </label>
                      <input
                        id="pesoInput"
                        type="number"
                        step="0.1"
                        min="0"
                        value={pesoKg}
                        onChange={(e) => setPesoKg(e.target.value)}
                        placeholder="3.6"
                        className="w-full h-[46px] px-3 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors tabular-nums"
                      />
                    </div>
                  </div>
                </section>

                {/* BLOQUE 4: INTERVENCIÓN VETERINARIA Y CLÍNICA */}
                <section className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 shadow-[0_8px_24px_rgba(35,39,36,0.04)] space-y-3.5">
                  <h2 className="text-[16px] font-semibold text-[#332024]">
                    4. Intervención veterinaria
                  </h2>

                  <div>
                    <span className="block text-[13px] font-semibold text-[#6E5258] mb-2">
                      Procedimientos realizados (selección múltiple)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {INTERVENCIONES_OPCIONES.map((item) => {
                        const selected = intervenciones.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => handleToggleIntervencion(item)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#F8EAF4] border-[#993A8B] text-[#993A8B]'
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {selected && <Check className="w-3.5 h-3.5" strokeWidth={2.25} />}
                            <span>{item}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="intervencionDetalle"
                      className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                    >
                      Descripción detallada de intervención
                    </label>
                    <input
                      id="intervencionDetalle"
                      type="text"
                      value={intervencionDetalle}
                      onChange={(e) => setIntervencionDetalle(e.target.value)}
                      placeholder="Técnica quirúrgica, vacuna aplicada, curas..."
                      className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <span className="block text-[13px] font-semibold text-[#6E5258] mb-2">
                      Test FeLV / FIV
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {TEST_OPCIONES.map((op) => {
                        const active = testFelvFiv === op;
                        const isPos = op === 'Positivo FIV' || op === 'Positivo FeLV';
                        const isNeg = op === 'Negativo';
                        return (
                          <button
                            key={op}
                            type="button"
                            onClick={() => setTestFelvFiv(op)}
                            className={`h-[40px] px-3 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? isPos
                                  ? 'bg-[#FCE8EC] border-[#A2344D] text-[#A2344D]'
                                  : isNeg
                                  ? 'bg-[#E6F0EA] border-[#26543C] text-[#26543C]'
                                  : 'bg-[#993A8B] border-[#993A8B] text-white'
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {op}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Otros tests y analíticas habituales */}
                  <div className="pt-2 border-t border-[#E6D7D4]/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#6E5258]">
                        Otros tests y analíticas habituales
                      </span>
                      <button
                        type="button"
                        onClick={() => setAddingCustomTest((v) => !v)}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#A2574F] hover:text-[#85443D] cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{addingCustomTest ? 'Cerrar' : 'Otro test'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {TESTS_HABITUALES.map((testDef) => {
                        const active = testsAdicionales.some((t) => t.nombre === testDef.nombre);
                        return (
                          <button
                            key={testDef.nombre}
                            type="button"
                            onClick={() =>
                              handleToggleHabitualTest(testDef.nombre, testDef.opciones[0])
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#F8EAF4] border-[#993A8B] text-[#993A8B]'
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {active && <Check className="w-3 h-3" strokeWidth={2.25} />}
                            <span>{testDef.nombre}</span>
                          </button>
                        );
                      })}
                    </div>

                    {addingCustomTest && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={customTestName}
                          onChange={(e) => setCustomTestName(e.target.value)}
                          placeholder="Ej. PCR Mycoplasma, Urianálisis..."
                          className="flex-1 h-[42px] px-3 bg-[#F5ECEA] border border-[#993A8B] rounded-[12px] text-[14px] text-[#332024] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomTest}
                          className="h-[42px] px-3.5 rounded-[12px] bg-[#993A8B] hover:bg-[#7D2D71] text-white text-[13px] font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Añadir
                        </button>
                      </div>
                    )}

                    {testsAdicionales.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {testsAdicionales.map((test) => {
                          const def = TESTS_HABITUALES.find((d) => d.nombre === test.nombre);
                          const opciones: ResultadoTestGeneral[] = def
                            ? def.opciones
                            : ['Negativo', 'Positivo', 'Normal', 'Alterado'];
                          return (
                            <div
                              key={test.nombre}
                              className="bg-[#FBF7F5] border border-[#E6D7D4] rounded-[14px] p-2.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[13px] font-semibold text-[#332024] truncate">
                                  {test.nombre}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTestsAdicionales((prev) =>
                                      prev.filter((t) => t.nombre !== test.nombre)
                                    )
                                  }
                                  className="text-[#6E5258] hover:text-[#A2344D] p-1 cursor-pointer"
                                  aria-label={`Quitar ${test.nombre}`}
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={2} />
                                </button>
                              </div>
                              <div
                                className={`grid gap-1.5 ${
                                  opciones.length === 2 ? 'grid-cols-2' : 'grid-cols-2'
                                }`}
                              >
                                {opciones.map((resOp) => {
                                  const selected = test.resultado === resOp;
                                  const isBad = resOp === 'Positivo' || resOp === 'Alterado';
                                  return (
                                    <button
                                      key={resOp}
                                      type="button"
                                      onClick={() => handleSetTestResult(test.nombre, resOp)}
                                      className={`h-[34px] rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
                                        selected
                                          ? isBad
                                            ? 'bg-[#FCE8EC] border-[#A2344D] text-[#A2344D]'
                                            : 'bg-[#E6F0EA] border-[#26543C] text-[#26543C]'
                                          : 'bg-white border-[#E6D7D4] text-[#6E5258]'
                                      }`}
                                    >
                                      {resOp}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="pt-1 border-t border-[#E6D7D4]/80 space-y-2">
                    <OrganicToggle
                      id="marcajeOreja"
                      checked={marcajeOreja}
                      onChange={setMarcajeOreja}
                      label="Marcaje en oreja (Ear-tipping)"
                      description="Corte identificativo de colonia CER"
                    />
                    <OrganicToggle
                      id="microchipToggle"
                      checked={microchip}
                      onChange={setMicrochip}
                      label="Implantación de Microchip"
                      description="Registro identificativo oficial"
                    />
                    {microchip && (
                      <div className="pt-1">
                        <label
                          htmlFor="microchipNumero"
                          className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                        >
                          Número de microchip
                        </label>
                        <input
                          id="microchipNumero"
                          type="text"
                          value={microchipNumero}
                          onChange={(e) => setMicrochipNumero(e.target.value)}
                          placeholder="Ej. 941000024819203"
                          className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                </section>

                {/* BLOQUE 5: ESTANCIA Y SEGUIMIENTO */}
                <section className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 shadow-[0_8px_24px_rgba(35,39,36,0.04)] space-y-3.5">
                  <h2 className="text-[16px] font-semibold text-[#332024]">
                    5. Estancia y seguimiento
                  </h2>

                  <OrganicToggle
                    id="sigueIngresadoToggle"
                    checked={sigueIngresado}
                    onChange={handleToggleIngresado}
                    label="Sigue ingresado en clínica"
                    description="Deshabilita la fecha de alta y marca estado En clínica"
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="fechaEntrada"
                        className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                      >
                        Fecha de entrada
                      </label>
                      <input
                        id="fechaEntrada"
                        type="date"
                        value={fechaEntrada}
                        onChange={(e) => setFechaEntrada(e.target.value)}
                        className="w-full h-[46px] px-3 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[14px] text-[#332024] focus:outline-none transition-colors tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="fechaSalida"
                        className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                      >
                        Fecha de salida
                      </label>
                      <input
                        id="fechaSalida"
                        type="date"
                        disabled={sigueIngresado}
                        value={sigueIngresado ? '' : fechaSalida}
                        onChange={(e) => setFechaSalida(e.target.value)}
                        className="w-full h-[46px] px-3 bg-[#F5ECEA] disabled:opacity-50 disabled:cursor-not-allowed border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[14px] text-[#332024] focus:outline-none transition-colors tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-[13px] font-semibold text-[#6E5258] mb-2">
                      Estado actual
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          {
                            val: 'En clínica',
                            activeClass: 'bg-[#FDF0EA] border-[#E68057] text-[#B84D23]',
                          },
                          {
                            val: 'Listo para suelta',
                            activeClass: 'bg-[#E6F0EA] border-[#26543C] text-[#26543C]',
                          },
                          {
                            val: 'En acogida',
                            activeClass: 'bg-[#FCE8EC] border-[#A2344D] text-[#A2344D]',
                          },
                        ] as const
                      ).map((st) => {
                        const active = estadoActual === st.val;
                        return (
                          <button
                            key={st.val}
                            type="button"
                            onClick={() => handleSelectEstado(st.val)}
                            className={`min-h-[44px] px-2 py-1.5 rounded-[14px] text-[12px] font-semibold border transition-colors cursor-pointer leading-tight text-center ${
                              active
                                ? st.activeClass
                                : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                            }`}
                          >
                            {st.val}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="medicacionInput"
                      className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                    >
                      Medicación / Pauta postoperatoria
                    </label>
                    <input
                      id="medicacionInput"
                      type="text"
                      value={medicacion}
                      onChange={(e) => setMedicacion(e.target.value)}
                      placeholder="Ej. Analgesia 3 días, antibiótico cada 12h..."
                      className="w-full h-[46px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="observacionesInput"
                      className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                    >
                      Observaciones clínicas o de comportamiento
                    </label>
                    <textarea
                      id="observacionesInput"
                      rows={3}
                      value={observaciones}
                      onChange={(e) => setObservaciones(e.target.value)}
                      placeholder="Anotaciones de captura, evolución en clínica o punto exacto de retorno..."
                      className="w-full p-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[15px] text-[#332024] placeholder:text-[#6E5258]/70 focus:outline-none transition-colors resize-y"
                    />
                  </div>
                </section>

                {/* ACCIÓN FINAL */}
                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full h-[52px] rounded-full bg-[#993A8B] hover:bg-[#7D2D71] active:scale-[0.99] disabled:opacity-60 text-white text-[15px] font-semibold transition-all shadow-[0_8px_24px_rgba(153,58,139,0.24)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  <span>{isSaving ? 'Guardando...' : 'Guardar Ficha Veterinaria'}</span>
                </button>
              </form>
            )}

            {/* ============================================================
                PESTAÑA 3: COLONIAS & SYNC (RESUMEN Y CONEXIÓN SUPABASE)
                ============================================================ */}
            {activeTab === 'colonias' && (
              <div className="space-y-[16px] pb-4">
                <div>
                  <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#332024] leading-tight">
                    Colonias & Sync
                  </h1>
                  <p className="text-[13px] text-[#6E5258] mt-0.5">
                    Resumen sanitario CER y respaldo en la nube
                  </p>
                </div>

                {/* Tarjetas resumen por colonia */}
                <div className="space-y-[12px]">
                  {coloniasStats.map((col) => (
                    <button
                      key={col.nombre}
                      type="button"
                      onClick={() => {
                        setColoniaFiltro(col.nombre);
                        setEstadoFiltro('Todos');
                        switchTab('fichas');
                      }}
                      className="w-full text-left bg-white border border-[#E6D7D4] rounded-[20px] p-4 shadow-[0_8px_24px_rgba(35,39,36,0.04)] hover:border-[#BF7587] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#F8EAF4] flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4 text-[#993A8B]" strokeWidth={1.75} />
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-[16px] font-semibold text-[#332024] truncate">
                              {col.nombre}
                            </h2>
                            <span className="text-[12px] text-[#6E5258] tabular-nums">
                              {col.total} {col.total === 1 ? 'ficha registrada' : 'fichas registradas'}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#6E5258] shrink-0" strokeWidth={1.75} />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-[#E6F0EA] rounded-[12px] px-2.5 py-2">
                          <span className="block text-[18px] font-bold text-[#26543C] tabular-nums leading-tight">
                            {col.esterilizados}
                          </span>
                          <span className="block text-[11px] font-semibold text-[#26543C] mt-0.5">
                            Esterilizados
                          </span>
                        </div>
                        <div className="bg-[#FDF0EA] rounded-[12px] px-2.5 py-2">
                          <span className="block text-[18px] font-bold text-[#C25934] tabular-nums leading-tight">
                            {col.ingresados}
                          </span>
                          <span className="block text-[11px] font-semibold text-[#C25934] mt-0.5">
                            Ingresados
                          </span>
                        </div>
                        <div className="bg-[#FCE8EC] rounded-[12px] px-2.5 py-2">
                          <span className="block text-[18px] font-bold text-[#A2344D] tabular-nums leading-tight">
                            {col.positivos}
                          </span>
                          <span className="block text-[11px] font-semibold text-[#A2344D] mt-0.5">
                            Positivos
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Sección desplegable minimalista: Configuración Cloud (Supabase) */}
                <section className="bg-white border border-[#E6D7D4] rounded-[20px] shadow-[0_8px_24px_rgba(35,39,36,0.04)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSupabasePanelOpen((v) => !v)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FBF7F5]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-semibold text-[#332024]">
                        Configuración Cloud (Supabase)
                      </h2>
                      <div className="flex items-center gap-1.5 mt-1">
                        {isCloudSynced ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#26543C]">
                            <Cloud className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Sincronizado con Supabase</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#6E5258]">
                            <CloudOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Modo Local Activo</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#6E5258] shrink-0 transition-transform duration-200 ${
                        supabasePanelOpen ? 'rotate-180' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>

                  {supabasePanelOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-[#E6D7D4] space-y-3.5">
                      <p className="text-[12px] text-[#6E5258] leading-relaxed">
                        Conecta tu proyecto de Supabase mediante REST API para respaldar las fichas
                        en la nube. Sin credenciales, todo se guarda localmente en este navegador.
                      </p>

                      <div>
                        <label
                          htmlFor="sbUrl"
                          className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                        >
                          SUPABASE_URL
                        </label>
                        <input
                          id="sbUrl"
                          type="url"
                          value={sbUrlInput}
                          onChange={(e) => setSbUrlInput(e.target.value)}
                          placeholder="https://tu-proyecto.supabase.co"
                          className="w-full h-[44px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[14px] text-[#332024] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="sbKey"
                          className="block text-[13px] font-semibold text-[#6E5258] mb-1.5"
                        >
                          SUPABASE_ANON_KEY
                        </label>
                        <input
                          id="sbKey"
                          type="password"
                          value={sbKeyInput}
                          onChange={(e) => setSbKeyInput(e.target.value)}
                          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                          className="w-full h-[44px] px-3.5 bg-[#F5ECEA] border border-transparent focus:border-[#993A8B] focus:bg-white rounded-[14px] text-[14px] text-[#332024] focus:outline-none"
                        />
                      </div>

                      {sbStatusFeedback && (
                        <div
                          className={`px-3.5 py-2.5 rounded-[12px] text-[12px] font-medium ${
                            sbStatusFeedback.type === 'success'
                              ? 'bg-[#E6F0EA] text-[#26543C]'
                              : sbStatusFeedback.type === 'error'
                              ? 'bg-[#FCE8EC] text-[#A2344D]'
                              : 'bg-[#F5ECEA] text-[#6E5258]'
                          }`}
                        >
                          {sbStatusFeedback.text}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleSaveAndTestSupabase}
                          disabled={isTestingSb}
                          className="h-[44px] px-3 rounded-full bg-[#993A8B] hover:bg-[#7D2D71] disabled:opacity-60 text-white text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isTestingSb ? 'Probando...' : 'Guardar y Probar'}
                        </button>
                        <button
                          type="button"
                          onClick={handleManualSyncSupabase}
                          disabled={isSyncingSb || !sbUrlInput || !sbKeyInput}
                          className="h-[44px] px-3 rounded-full bg-[#F5ECEA] hover:bg-[#E6D7D4] disabled:opacity-50 text-[#332024] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${isSyncingSb ? 'animate-spin' : ''}`}
                            strokeWidth={1.75}
                          />
                          <span>Sincronizar</span>
                        </button>
                      </div>

                      <div className="pt-2 border-t border-[#E6D7D4]/80 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-semibold text-[#6E5258]">
                            Tabla SQL: fichas_veterinarias
                          </span>
                          <button
                            type="button"
                            onClick={handleCopySql}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8EAF4] hover:bg-[#F0DCEC] text-[#993A8B] text-[12px] font-semibold transition-colors cursor-pointer"
                          >
                            {sqlCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5" strokeWidth={2} />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>Copiar Script SQL</span>
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="p-3 bg-[#F5ECEA] rounded-[12px] text-[11px] text-[#332024] overflow-x-auto leading-relaxed font-mono">
                          {SUPABASE_SQL_SCRIPT}
                        </pre>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}
          </main>

          {/* BARRA DE NAVEGACIÓN INFERIOR MINIMALISTA (64px) */}
          <nav
            aria-label="Navegación principal"
            className="h-[64px] shrink-0 bg-white/95 backdrop-blur-md border-t border-[#E6D7D4] grid grid-cols-3 items-center px-2 z-20"
          >
            {(
              [
                { id: 'fichas', label: 'Fichas', icon: ClipboardList },
                { id: 'nueva', label: 'Nueva Ficha', icon: PlusCircle },
                { id: 'colonias', label: 'Colonias & Sync', icon: MapPin },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[48px] rounded-[14px] transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#A2574F] bg-[#F8EAF4]'
                      : 'text-[#6E5258] hover:text-[#332024]'
                  }`}
                >
                  <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.1 : 1.75} />
                  <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* ================================================================
              MODAL / VISTA DETALLE DE FICHA CLÍNICA
              ================================================================ */}
          {selectedFicha && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Detalle de ficha ${selectedFicha.gatoNombreId}`}
              className="absolute inset-0 z-40 bg-[#FBF7F5] flex flex-col overflow-hidden"
            >
              {/* Barra superior del modal */}
              <div className="h-[54px] shrink-0 px-[20px] bg-white border-b border-[#E6D7D4] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFicha(null);
                    setConfirmDeleteId(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#332024] min-h-[44px] pr-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                  <span>Volver</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#A2574F] hover:bg-[#85443D] text-white text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Imprimir / Guardar PDF</span>
                </button>
              </div>

              {/* Contenido del detalle */}
              <div className="flex-1 overflow-y-auto organic-scroll px-[20px] py-[16px] space-y-[16px]">
                {/* Foto en grande */}
                <div className="rounded-[20px] overflow-hidden border border-[#E6D7D4] bg-white shadow-[0_8px_24px_rgba(35,39,36,0.04)]">
                  <CatPhoto
                    src={selectedFicha.fotoUrl}
                    alt={selectedFicha.gatoNombreId}
                    className="w-full h-[220px]"
                  />
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[12px] font-semibold text-[#6E5258] tabular-nums">
                          {selectedFicha.id} · {formatDateES(selectedFicha.fechaRegistro)}
                        </span>
                        <h2 className="text-[20px] font-bold text-[#332024] tracking-[-0.02em] mt-0.5">
                          {selectedFicha.gatoNombreId}
                        </h2>
                      </div>
                      {(() => {
                        const st = getEstadoBadgeStyle(selectedFicha.estadoActual);
                        const Icon = st.icon;
                        return (
                          <span
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[12px] font-semibold shrink-0 ${st.bg} ${st.text}`}
                          >
                            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                            <span>{selectedFicha.estadoActual}</span>
                          </span>
                        );
                      })()}
                    </div>

                    <p className="text-[14px] text-[#6E5258]">
                      {selectedFicha.sexo} · {selectedFicha.edad}
                      {selectedFicha.pesoKg ? ` · ${selectedFicha.pesoKg} kg` : ''}
                    </p>
                    {selectedFicha.capa && (
                      <p className="text-[14px] text-[#332024]">{selectedFicha.capa}</p>
                    )}
                  </div>
                </div>

                {/* Cambio rápido de estado */}
                <div className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 space-y-2.5">
                  <span className="block text-[13px] font-semibold text-[#6E5258]">
                    Actualizar seguimiento
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['En clínica', 'Listo para suelta', 'En acogida'] as const).map((est) => {
                      const active = selectedFicha.estadoActual === est;
                      return (
                        <button
                          key={est}
                          type="button"
                          onClick={() => handleUpdateEstadoFromModal(selectedFicha, est)}
                          className={`min-h-[40px] px-2 rounded-[12px] text-[12px] font-semibold border transition-colors cursor-pointer leading-tight ${
                            active
                              ? 'bg-[#993A8B] border-[#993A8B] text-white'
                              : 'bg-[#FBF7F5] border-[#E6D7D4] text-[#6E5258] hover:text-[#332024]'
                          }`}
                        >
                          {est}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Logística */}
                <div className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 space-y-2.5">
                  <h3 className="text-[15px] font-semibold text-[#332024]">
                    Identificación y logística
                  </h3>
                  <dl className="grid grid-cols-1 gap-2 text-[14px]">
                    <div className="flex justify-between gap-3 py-1 border-b border-[#E6D7D4]/60">
                      <dt className="text-[#6E5258]">Colonia</dt>
                      <dd className="font-semibold text-[#332024] text-right">
                        {selectedFicha.colonia}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-1 border-b border-[#E6D7D4]/60">
                      <dt className="text-[#6E5258]">Voluntario/a</dt>
                      <dd className="font-medium text-[#332024] text-right">
                        {selectedFicha.voluntario || '—'}
                        {selectedFicha.telefonoVoluntario
                          ? ` (${selectedFicha.telefonoVoluntario})`
                          : ''}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-1 border-b border-[#E6D7D4]/60">
                      <dt className="text-[#6E5258]">Clínica / Vet</dt>
                      <dd className="font-medium text-[#332024] text-right">
                        {selectedFicha.clinicaVeterinario || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-1">
                      <dt className="text-[#6E5258]">Estancia</dt>
                      <dd className="font-medium text-[#332024] text-right tabular-nums">
                        {formatDateES(selectedFicha.fechaEntrada)} →{' '}
                        {selectedFicha.sigueIngresado
                          ? 'Ingresado actualmente'
                          : formatDateES(selectedFicha.fechaSalida)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Datos clínicos */}
                <div className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 space-y-3">
                  <h3 className="text-[15px] font-semibold text-[#332024]">
                    Intervención clínica
                  </h3>

                  <div className="flex flex-wrap gap-1.5">
                    {selectedFicha.intervenciones.map((item) => (
                      <span
                        key={item}
                        className="px-3 py-1 rounded-full bg-[#F8EAF4] text-[#993A8B] text-[12px] font-semibold"
                      >
                        {item}
                      </span>
                    ))}
                  </div>

                  {selectedFicha.intervencionDetalle && (
                    <p className="text-[14px] text-[#332024] leading-relaxed">
                      {selectedFicha.intervencionDetalle}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#E6D7D4]/70 text-[14px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#6E5258]">Test FeLV / FIV</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${getTestBadgeStyle(
                          selectedFicha.testFelvFiv
                        )}`}
                      >
                        {selectedFicha.testFelvFiv}
                      </span>
                    </div>
                    {(selectedFicha.testsAdicionales || []).map((test) => (
                      <div key={test.nombre} className="flex items-center justify-between gap-2">
                        <span className="text-[#6E5258] truncate pr-2">{test.nombre}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold shrink-0 ${getGeneralTestBadgeStyle(
                            test.resultado
                          )}`}
                        >
                          {test.resultado}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#6E5258]">Marcaje en oreja</span>
                      <span className="font-medium text-[#332024]">
                        {selectedFicha.marcajeOreja ? 'Sí (CER)' : 'No'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#6E5258]">Microchip</span>
                      <span className="font-medium text-[#332024] tabular-nums">
                        {selectedFicha.microchip
                          ? selectedFicha.microchipNumero || 'Sí (sin número)'
                          : 'No'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Medicación y Observaciones */}
                {(selectedFicha.medicacion || selectedFicha.observaciones) && (
                  <div className="bg-white border border-[#E6D7D4] rounded-[20px] p-4 space-y-3">
                    {selectedFicha.medicacion && (
                      <div>
                        <span className="block text-[13px] font-semibold text-[#6E5258] mb-1">
                          Medicación / Pauta postoperatoria
                        </span>
                        <p className="text-[14px] text-[#332024] leading-relaxed">
                          {selectedFicha.medicacion}
                        </p>
                      </div>
                    )}
                    {selectedFicha.observaciones && (
                      <div>
                        <span className="block text-[13px] font-semibold text-[#6E5258] mb-1">
                          Observaciones
                        </span>
                        <p className="text-[14px] text-[#332024] leading-relaxed">
                          {selectedFicha.observaciones}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Eliminar ficha con confirmación inline */}
                <div className="pt-2 pb-6">
                  {confirmDeleteId === selectedFicha.id ? (
                    <div className="bg-[#FCE8EC] border border-[#A2344D]/30 rounded-[16px] p-3.5 flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#A2344D]">
                        ¿Eliminar esta ficha?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 rounded-full bg-white text-[#332024] text-[12px] font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFicha(selectedFicha.id)}
                          className="px-3 py-1.5 rounded-full bg-[#A2344D] text-white text-[12px] font-semibold cursor-pointer"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedFicha.id)}
                      className="w-full h-[44px] rounded-full border border-[#E6D7D4] bg-white hover:bg-[#FCE8EC] text-[#A2344D] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      <span>Eliminar ficha</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ====================================================================
          HOJA CLÍNICA OFICIAL PARA IMPRESIÓN / PDF (@media print)
          ==================================================================== */}
      {selectedFicha && (
        <div className="hidden print-only-sheet text-[#332024] font-sans">
          <div className="border-b-2 border-[#993A8B] pb-4 mb-6 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-6 h-6 text-[#993A8B]" strokeWidth={1.75} />
                <h1 className="text-[22px] font-bold tracking-tight text-[#332024]">
                  Control Veterinario Colonias Felinas · Hoja Clínica
                </h1>
              </div>
              <p className="text-[13px] text-[#6E5258] mt-1">
                Registro oficial de intervención en colonia felina · Control sanitario TNR
              </p>
            </div>
            <div className="text-right text-[13px] tabular-nums">
              <div className="font-bold text-[#332024]">Ficha {selectedFicha.id}</div>
              <div className="text-[#6E5258]">
                Fecha: {formatDateES(selectedFicha.fechaRegistro)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[220px_1fr] gap-6 mb-6">
            <div className="rounded-[16px] overflow-hidden border border-[#E6D7D4]">
              <CatPhoto
                src={selectedFicha.fotoUrl}
                alt={selectedFicha.gatoNombreId}
                className="w-full h-[180px]"
              />
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[12px] font-semibold text-[#6E5258]">
                  Identificación del animal
                </span>
                <h2 className="text-[20px] font-bold text-[#332024]">
                  {selectedFicha.gatoNombreId}
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[13px] border-t border-[#E6D7D4] pt-3">
                <div>
                  <span className="block text-[#6E5258]">Colonia Felina</span>
                  <span className="font-semibold">{selectedFicha.colonia}</span>
                </div>
                <div>
                  <span className="block text-[#6E5258]">Estado actual</span>
                  <span className="font-semibold">{selectedFicha.estadoActual}</span>
                </div>
                <div>
                  <span className="block text-[#6E5258]">Sexo / Edad / Peso</span>
                  <span className="font-semibold tabular-nums">
                    {selectedFicha.sexo} · {selectedFicha.edad}
                    {selectedFicha.pesoKg ? ` · ${selectedFicha.pesoKg} kg` : ''}
                  </span>
                </div>
                <div>
                  <span className="block text-[#6E5258]">Capa / Descripción</span>
                  <span className="font-semibold">{selectedFicha.capa || '—'}</span>
                </div>
                <div>
                  <span className="block text-[#6E5258]">Voluntario/a responsable</span>
                  <span className="font-semibold">
                    {selectedFicha.voluntario || '—'}{' '}
                    {selectedFicha.telefonoVoluntario
                      ? `(${selectedFicha.telefonoVoluntario})`
                      : ''}
                  </span>
                </div>
                <div>
                  <span className="block text-[#6E5258]">Clínica / Veterinario</span>
                  <span className="font-semibold">
                    {selectedFicha.clinicaVeterinario || '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="border border-[#E6D7D4] rounded-[16px] p-4 mb-5 space-y-3">
            <h3 className="text-[15px] font-bold text-[#993A8B] border-b border-[#E6D7D4] pb-2">
              Datos Clínicos e Intervención
            </h3>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <span className="block text-[#6E5258]">Intervenciones realizadas</span>
                <span className="font-semibold">
                  {selectedFicha.intervenciones.join(', ') || '—'}
                </span>
              </div>
              <div>
                <span className="block text-[#6E5258]">Test FeLV / FIV</span>
                <span className="font-semibold">{selectedFicha.testFelvFiv}</span>
              </div>
              <div>
                <span className="block text-[#6E5258]">Marcaje en oreja (Ear-tipping)</span>
                <span className="font-semibold">
                  {selectedFicha.marcajeOreja ? 'Sí realizado' : 'No'}
                </span>
              </div>
              <div>
                <span className="block text-[#6E5258]">Microchip</span>
                <span className="font-semibold tabular-nums">
                  {selectedFicha.microchip
                    ? selectedFicha.microchipNumero || 'Sí implantado'
                    : 'No'}
                </span>
              </div>
              <div>
                <span className="block text-[#6E5258]">Fecha de ingreso</span>
                <span className="font-semibold tabular-nums">
                  {formatDateES(selectedFicha.fechaEntrada)}
                </span>
              </div>
              <div>
                <span className="block text-[#6E5258]">Fecha de salida / alta</span>
                <span className="font-semibold tabular-nums">
                  {selectedFicha.sigueIngresado
                    ? 'Permanece ingresado en clínica'
                    : formatDateES(selectedFicha.fechaSalida)}
                </span>
              </div>
            </div>

            {(selectedFicha.testsAdicionales || []).length > 0 && (
              <div className="pt-2 border-t border-[#E6D7D4] text-[13px]">
                <span className="block text-[#6E5258] mb-1">
                  Otros tests y analíticas realizadas
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(selectedFicha.testsAdicionales || []).map((t) => (
                    <div key={t.nombre}>
                      <span className="text-[#6E5258]">{t.nombre}: </span>
                      <span className="font-semibold">{t.resultado}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedFicha.intervencionDetalle && (
              <div className="pt-2 border-t border-[#E6D7D4] text-[13px]">
                <span className="block text-[#6E5258] mb-0.5">Descripción de intervención</span>
                <p>{selectedFicha.intervencionDetalle}</p>
              </div>
            )}
          </div>

          <div className="border border-[#E6D7D4] rounded-[16px] p-4 space-y-3 text-[13px]">
            <div>
              <span className="block font-semibold text-[#6E5258] mb-0.5">
                Medicación / Pauta postoperatoria
              </span>
              <p>{selectedFicha.medicacion || 'Sin pauta registrada.'}</p>
            </div>
            <div className="pt-2 border-t border-[#E6D7D4]">
              <span className="block font-semibold text-[#6E5258] mb-0.5">
                Observaciones clínicas y seguimiento
              </span>
              <p>{selectedFicha.observaciones || 'Sin observaciones adicionales.'}</p>
            </div>
          </div>

          <div className="mt-10 pt-4 border-t border-[#E6D7D4] flex justify-between text-[11px] text-[#6E5258]">
            <span>Documento generado con Control Veterinario Colonias Felinas · Programa CER/TNR</span>
            <span>Firma Veterinario / Responsable: __________________________</span>
          </div>
        </div>
      )}
    </>
  );
}
