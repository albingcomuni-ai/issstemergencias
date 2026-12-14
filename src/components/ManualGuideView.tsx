import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FilePlus2,
  MapPin,
  Play,
  Printer,
  Sparkles,
} from 'lucide-react';
import { IsssteInstitutionalMark, IssstemergenciasEmblem } from './InstitutionalMarks';

interface ManualGuideViewProps {
  onOpenExampleInEditor: () => void;
  onOpenExamplePrint: () => void;
}

interface VideoChapter {
  id: string;
  label: string;
  timeSec: number;
  timeDisplay: string;
}

const VIDEO_CHAPTERS: VideoChapter[] = [
  { id: 'intro', label: 'Portada y resumen', timeSec: 0, timeDisplay: '00:00' },
  { id: 'registro', label: '1. Registro y filtros', timeSec: 4.5, timeDisplay: '00:04' },
  { id: 'sec01', label: '2. Paciente y UMF', timeSec: 10.0, timeDisplay: '00:10' },
  { id: 'sec02', label: '3. SEPOMEX y Mapa', timeSec: 16.5, timeDisplay: '00:16' },
  { id: 'sec03', label: '4. Reporte Clínico', timeSec: 23.8, timeDisplay: '00:24' },
  { id: 'sec04', label: '5. Personal y O₂', timeSec: 30.2, timeDisplay: '00:30' },
  { id: 'reporte', label: '6. Impresión y Sankey', timeSec: 35.6, timeDisplay: '00:36' },
];

interface ManualSectionDoc {
  id: string;
  number: string;
  title: string;
  summary: string;
  steps: string[];
  tip: string;
}

const MANUAL_SECTIONS: ManualSectionDoc[] = [
  {
    id: 'acceso-registro',
    number: '01',
    title: 'Inicio de sesión, roles y Tablero de Registro',
    summary:
      'Acceso seguro mediante cuenta autorizada de Google y gestión centralizada de todas las Hojas de Servicio capturadas.',
    steps: [
      'Inicia sesión con el botón "Iniciar sesión con Google". El sistema valida tu correo institucional/autorizado y carga tus registros de la nube.',
      'En el Tablero de Registro puedes buscar por Folio, Nombre del Paciente, Probable Diagnóstico, Ambulancia o Base, y filtrar por estado (Todos, Borrador, Completado, Cancelado).',
      'Usa "Nueva Hoja" para iniciar un registro en blanco con folio sugerido automático (formato Issstemergencias-fecha-0001-base de ambulancias, consecutivo por fecha).',
      'Las hojas en estado Borrador pueden editarse o eliminarse. Una vez marcadas como Completado o Cancelado quedan protegidas contra edición; si necesitas reutilizar sus datos, pulsa "Duplicar".',
      'Pulsa "Exportar CSV" en el tablero para descargar el historial filtrado en hoja de cálculo compatible con Excel.',
    ],
    tip: 'Si necesitas corregir un dato en una hoja ya finalizada y no cuentas con perfil de administrador, usa "Duplicar" para generar una nueva versión en borrador.',
  },
  {
    id: 'seccion-paciente',
    number: '02',
    title: 'Sección 01 · Servicio, Paciente y UMF ISSSTE',
    summary:
      'Identificación del folio, clasificación del tipo de atención, datos demográficos del derechohabiente y unidad médica de adscripción.',
    steps: [
      'Verifica Fecha, Hora (botón "Ahora" para actualizar al instante) y Folio oficial.',
      'Marca uno o varios Tipos de Servicio: Urgencia, Valoración, Traslado, Evento u Otro.',
      'Captura Nombre completo del paciente, Edad, Sexo, Tel_Casa y Tel_Cel.',
      'En "Unidad de Medicina Familiar (ISSSTE)" selecciona la clínica desde el catálogo precargado con 97 clínicas ISSSTE (CDMX, Estado de México y delegaciones estatales) o escribe manualmente si es una unidad externa.',
      'Ingresa el número económico de Ambulancia (ej. AMB-042) para habilitar las estadísticas de flotilla.',
    ],
    tip: 'El campo de Folio y al menos un Tipo de Servicio son obligatorios antes de finalizar la hoja.',
  },
  {
    id: 'seccion-domicilio',
    number: '03',
    title: 'Sección 02 · Domicilio SEPOMEX, Geolocalización y Rutas',
    summary:
      'Autocompletado postal oficial SEPOMEX, geolocalización automática al elegir C.P., Calle y Número, y cálculo de ruta hospitalaria.',
    steps: [
      'Escribe los 5 dígitos del Código Postal en "Código postal (SEPOMEX)". El sistema consulta automáticamente SEPOMEX y rellena Colonia (con selector si hay múltiples asentamientos), Delegación/Municipio, Ciudad y Estado.',
      'Escribe la Calle y el Número (Ext. / Int.). Puedes seleccionar una sugerencia del autocompletado de Google Maps (priorizado alrededor del C.P.) o teclearlos directamente.',
      'Al completar C.P., Calle y Número, la plataforma geolocaliza automáticamente el domicilio, centra el mapa y coloca un pin rojo ("P") con las coordenadas exactas.',
      'Si el acceso o entrada está en otro punto de la cuadra, arrastra el pin rojo directamente sobre el mapa para ajustar la ubicación manualmente.',
      'Pulsa "Buscar hospitales y trazar traslado" para localizar el Hospital General y Hospital Regional más cercanos desde ese punto, o cambia al modo "Ambulancia -> Domicilio" para estimar el tiempo de llegada desde tu base o GPS actual.',
    ],
    tip: 'Puedes aplicar con un clic la distancia estimada a "Km recorridos", la hora estimada a "Escena" o "Hospital" y el hospital destino al Reporte Clínico.',
  },
  {
    id: 'seccion-reporte',
    number: '04',
    title: 'Sección 03 · Reporte Clínico y Destino del Traslado',
    summary:
      'Documentación clínica inicial, signos vitales, soporte vital, autorizaciones médicas y asignación del hospital receptor.',
    steps: [
      'Captura quién solicita el servicio, parentesco o puesto, hospital de origen, cargo y teléfono.',
      'Registra el "Probable Dx" (diagnóstico presuntivo) y selecciona los códigos oficiales CIE-10 (diagnóstico) y CIE-9 (procedimiento/atención) desde los buscadores integrados, ya que alimentan las estadísticas clínicas del Reporte Ejecutivo.',
      'Completa los signos vitales iniciales: T/A, F/C, T°C, F/R, Glucosa y SpO2, además de las casillas Intubado y Aminas.',
      'Registra Médico que autoriza, Cargo, Médico que recibe, Área, N° de responsiva médica y marca si tiene liberación del MP cuando aplique.',
      'En "Destino del traslado", selecciona entre los 58 Hospitales Regionales, Centros Médicos Nacionales y Hospitales Generales del ISSSTE (junto con hospitales cercanos detectados en el mapa) o escribe un destino específico.',
    ],
    tip: 'Mantén una redacción estandarizada en "Probable Dx" (ej. "Síndrome coronario agudo") para agrupar con mayor precisión las estadísticas clínicas.',
  },
  {
    id: 'seccion-personal-unidad',
    number: '05',
    title: 'Sección 04 · Personal, Kilometraje, Horarios y Oxígeno',
    summary:
      'Control operativo de la tripulación, odómetro de la unidad, bitácora horaria y niveles de combustible y oxígeno.',
    steps: [
      'Registra Operador, Médico, Paramédico, Enfermero, Base que atiende, Turno (Matutino, Vespertino, Nocturno, Fin de Semana) y Radio operador.',
      'Ingresa "Km de salida" y "Km de llegada": la plataforma calcula automáticamente "Km recorridos" (también puedes ajustarlo manualmente si es necesario).',
      'Captura la bitácora horaria completa: Llamada a la base, Cubriendo, Escena, Traslado, Hospital, Disponibilidad y Llegada a la base.',
      'Selecciona el Nivel de combustible y registra la presión y el termómetro de nivel de los tanques de O2 Fijo y O2 Portátil (Vacío, 25%, 50%, 75%, 100%).',
      'Describe las condiciones mecánicas y de equipamiento de la unidad al concluir el servicio.',
    ],
    tip: 'Los campos Médico, Base que atiende, Turno y Ambulancia se reflejan directamente en las gráficas del Reporte Ejecutivo.',
  },
  {
    id: 'seccion-cierre-valoracion',
    number: '06',
    title: 'Sección 05 · Cierre y Valoración Clínica (Página 2)',
    summary:
      'Registro de novedades al cierre, seguimiento de signos vitales durante el traslado, escala de Glasgow y criterios de valoración.',
    steps: [
      'Si el servicio fue cancelado, indica quién lo canceló en "Cancelado por"; marca "Se quedó camilla" si aplica y redacta las Observaciones de cierre.',
      'Completa el bloque de "Valoración del servicio" (Página 2 del formato oficial): Personal que valora, f/c, f/r, t/a, Escala de Glasgow, Glucosa y marca los criterios 1, 2, 3 y 4 según corresponda.',
      'Agrega las observaciones clínicas de evolución durante el traslado.',
      'Pulsa "Guardar Borrador" para continuar después o "Finalizar Servicio" cuando la hoja esté completa.',
    ],
    tip: 'El botón "Marcar Cancelado" registra el servicio sin perder el folio ni los datos capturados, manteniéndolo trazable en el Reporte Ejecutivo.',
  },
  {
    id: 'impresion-reporte',
    number: '07',
    title: 'Vista Oficial (2 Páginas) y Reporte Ejecutivo',
    summary:
      'Emisión del formato oficial impreso y análisis estadístico operativo con diagrama de flujo origen–destino.',
    steps: [
      'En "Vista Oficial / Imprimir", visualiza exactamente las 2 páginas tamaño Carta con el escudo de ISSSTEMERGENCIAS y las casillas oficiales. Pulsa "Guardar PDF" para descargar el archivo PDF en 1 clic o "Imprimir" para enviarlo a impresora.',
      'En "Reporte Ejecutivo", filtra los servicios por rango de fechas, Base, Turno y Estado.',
      'Consulta los KPIs totales y el desglose estadístico por Colonia, Delegación/Municipio, Padecimiento, Base, Turno, Médico y Ambulancia.',
      'Analiza el Diagrama Sankey Origen -> Destino para identificar las rutas de traslado con mayor demanda hospitalaria y exporta el resumen ejecutivo con "Guardar PDF" o CSV.',
    ],
    tip: 'En el diálogo de impresión del navegador selecciona tamaño Carta (Letter) y orientación Vertical para que ambas páginas ajusten sin cortes.',
  },
];

const EXAMPLE_WALKTHROUGH_ROWS: {
  seccion: string;
  campo: string;
  valor: string;
  nota: string;
}[] = [
  {
    seccion: '01 · Servicio y Paciente',
    campo: 'Folio / Tipo de Servicio',
    valor: 'Issstemergencias-2026-12-09-0001-Base Norte · Traslado, Otro',
    nota: 'Folio consecutivo con estructura Issstemergencias-fecha-0001-base y clasificación múltiple.',
  },
  {
    seccion: '01 · Servicio y Paciente',
    campo: 'Paciente y UMF',
    valor: 'Martínez López Carlos · 54 años · M · UMF CUAUTITLAN',
    nota: 'Clínica seleccionada desde el catálogo oficial ISSSTE.',
  },
  {
    seccion: '02 · Domicilio y Mapa',
    campo: 'C.P. / Colonia / Municipio',
    valor: '54700 · Centro Urbano · Cuautitlán Izcalli, Edo. de Méx.',
    nota: 'Al capturar los 5 dígitos del C.P., SEPOMEX completa colonia y municipio.',
  },
  {
    seccion: '02 · Domicilio y Mapa',
    campo: 'Calle / Número / Pin Mapa',
    valor: 'Av. 16 de Septiembre · #214 (19.6531, -99.2104)',
    nota: 'El pin rojo se posiciona automáticamente al elegir C.P., calle y número.',
  },
  {
    seccion: '03 · Reporte Clínico',
    campo: 'Probable Dx / CIE-10 / CIE-9',
    valor: 'Síndrome coronario agudo · CIE-10: I20.0 · CIE-9: 93.96 · T/A 120/80 · SpO2 96%',
    nota: 'Clasificación médica estandarizada para estadísticas clínicas y procedimientos.',
  },
  {
    seccion: '03 · Reporte Clínico',
    campo: 'Destino del traslado',
    valor: 'Hospital Regional 1° de Octubre ISSSTE',
    nota: 'Seleccionado del catálogo oficial de Hospitales Regionales y Generales.',
  },
  {
    seccion: '04 · Personal y Unidad',
    campo: 'Base / Turno / Unidad',
    valor: 'Base Norte · Matutino · AMB-042 · Dr. Alejandro Vega',
    nota: 'Se contabiliza por base, turno, médico y ambulancia.',
  },
  {
    seccion: '04 · Personal y Unidad',
    campo: 'Odómetro y O₂',
    valor: '48210 -> 48238 (28 km recorridos) · O₂ Fijo 75% · Portátil 75%',
    nota: 'Los kilómetros recorridos se calculan automáticamente.',
  },
  {
    seccion: '05 · Valoración (Pág. 2)',
    campo: 'Glasgow y Criterios',
    valor: 'Glasgow 15 · Criterios 1, 2, 3 y 4 marcados',
    nota: 'Completa la segunda página del formato oficial imprimible.',
  },
];

export const ManualGuideView: React.FC<ManualGuideViewProps> = ({
  onOpenExampleInEditor,
  onOpenExamplePrint,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>('intro');

  const handleJumpToChapter = (chapter: VideoChapter) => {
    setActiveChapterId(chapter.id);
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = chapter.timeSec;
    void el.play().catch(() => {
      // Ignorar si el navegador requiere interacción adicional
    });
  };

  return (
    <div className="space-y-6">
      {/* Encabezado principal del Manual */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <IssstemergenciasEmblem className="h-14 w-14" />
            <div>
              <div className="text-xs font-medium text-teal-900 mb-0.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Documentación Operativa · Guía Paso a Paso</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Manual Detallado, Ejemplo Práctico y Video Tutorial
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Instructivo completo para la captura de la Hoja de Servicio, geolocalización de domicilios, impresión oficial y Reporte Ejecutivo.
              </p>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenExampleInEditor}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Abrir ejemplo en el editor</span>
            </button>
            <button
              type="button"
              onClick={onOpenExamplePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Ver formato oficial del ejemplo</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir manual</span>
            </button>
          </div>
        </div>

        {/* Encabezado solo visible al imprimir */}
        <div className="hidden print:flex items-center justify-between border-t border-slate-200 mt-4 pt-4">
          <IsssteInstitutionalMark />
          <span className="text-xs text-slate-600 font-mono">
            Manual Operativo ISSSTEMERGENCIAS
          </span>
        </div>
      </div>

      {/* Video Tutorial */}
      <section className="no-print bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Video Tutorial · Flujo completo con ejemplo real
            </h2>
            <p className="text-xs text-slate-500">
              Recorrido guiado de 41 segundos por los 6 pasos clave del sistema usando el ejemplo de traslado desde Base Norte.
            </p>
          </div>

          <a
            href="/assets/manual_issstemergencias.mp4"
            download="Manual_ISSSTEMERGENCIAS.mp4"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-900 border border-teal-800/30 bg-teal-50/70 rounded-md hover:bg-teal-100/70 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar Video (MP4)</span>
          </a>
        </div>

        <div className="rounded-lg overflow-hidden border border-slate-300 bg-slate-950">
          <video
            ref={videoRef}
            controls
            preload="metadata"
            playsInline
            src="/assets/manual_issstemergencias.mp4"
            className="w-full max-h-[540px] aspect-video mx-auto block"
          >
            Tu navegador no soporta la reproducción directa de video HTML5. Descárgalo usando el botón superior.
          </video>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-600">
            Saltar a un capítulo del video:
          </div>
          <div className="flex flex-wrap gap-2">
            {VIDEO_CHAPTERS.map((chap) => (
              <button
                key={chap.id}
                type="button"
                onClick={() => handleJumpToChapter(chap)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  activeChapterId === chap.id
                    ? 'bg-teal-900 text-white border-teal-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Play className="w-3 h-3" />
                <span className="font-mono">{chap.timeDisplay}</span>
                <span>{chap.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Índice rápido del Manual */}
      <section className="no-print bg-white border border-slate-200 rounded-lg p-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Índice rápido del manual
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MANUAL_SECTIONS.map((sec) => (
            <a
              key={sec.id}
              href={`#manual-${sec.id}`}
              className="flex items-start gap-2.5 p-2.5 rounded-md border border-slate-200 hover:border-teal-800/40 hover:bg-teal-50/40 transition-colors"
            >
              <span className="font-mono text-xs font-bold text-teal-900 bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5 shrink-0">
                {sec.number}
              </span>
              <span className="text-xs font-medium text-slate-800 leading-snug">
                {sec.title}
              </span>
            </a>
          ))}
          <a
            href="#manual-ejemplo-completo"
            className="flex items-start gap-2.5 p-2.5 rounded-md border border-amber-200 bg-amber-50/60 hover:bg-amber-100/60 transition-colors"
          >
            <span className="font-mono text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 rounded px-1.5 py-0.5 shrink-0">
              EJ
            </span>
            <span className="text-xs font-semibold text-amber-950 leading-snug">
              Ejemplo Completo Paso a Paso
            </span>
          </a>
        </div>
      </section>

      {/* Manual detallado por módulos */}
      <div className="space-y-4">
        {MANUAL_SECTIONS.map((sec) => (
          <section
            key={sec.id}
            id={`manual-${sec.id}`}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-3"
          >
            <div className="flex flex-wrap items-baseline gap-2.5 border-b border-slate-100 pb-3">
              <span className="font-mono text-xs font-bold text-white bg-teal-900 rounded px-2 py-0.5">
                MÓDULO {sec.number}
              </span>
              <h2 className="text-base font-bold text-slate-900">{sec.title}</h2>
            </div>

            <p className="text-sm text-slate-600">{sec.summary}</p>

            <ol className="space-y-2 pl-1">
              {sec.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-800">
                  <span className="font-mono text-xs font-semibold text-teal-900 bg-slate-100 border border-slate-200 rounded-full w-5 h-5 inline-flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 text-xs text-slate-700">
              <strong className="text-slate-900">Recomendación operativa: </strong>
              {sec.tip}
            </div>
          </section>
        ))}
      </div>

      {/* Ejemplo práctico completo */}
      <section
        id="manual-ejemplo-completo"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <div className="text-xs font-semibold text-amber-800 mb-0.5">
              CASO PRÁCTICO RESUELTO · FOLIO Issstemergencias-2026-12-09-0001-Base Norte
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Ejemplo completo: Traslado por Síndrome Coronario Agudo
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Referencia campo por campo de cómo debe llenarse una Hoja de Servicio desde la recepción hasta el cierre e impresión.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenExampleInEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Cargar este ejemplo en Editor</span>
            </button>
            <button
              type="button"
              onClick={onOpenExamplePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir ejemplo</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50 text-slate-700">
                <th className="py-2.5 px-3 font-semibold">Sección</th>
                <th className="py-2.5 px-3 font-semibold">Campo</th>
                <th className="py-2.5 px-3 font-semibold">Dato capturado en el ejemplo</th>
                <th className="py-2.5 px-3 font-semibold">Comportamiento del sistema</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {EXAMPLE_WALKTHROUGH_ROWS.map((row, i) => (
                <tr key={i} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-medium text-teal-900 whitespace-nowrap">
                    {row.seccion}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                    {row.campo}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-900">{row.valor}</td>
                  <td className="py-2.5 px-3 text-slate-600">{row.nota}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-start gap-2.5 bg-teal-50/60 border border-teal-200 rounded-md p-3.5 text-xs text-slate-800">
          <MapPin className="w-4 h-4 text-teal-900 shrink-0 mt-0.5" />
          <div>
            <strong>Prueba en vivo de geolocalización:</strong> Al abrir este ejemplo en el editor y posicionarte en la{' '}
            <strong>Sección 02 (Domicilio)</strong>, el Código Postal <span className="font-mono">54700</span>, Calle{' '}
            <span className="font-mono">Av. 16 de Septiembre</span> y Número <span className="font-mono">214</span>{' '}
            geolocalizan automáticamente el marcador rojo en Cuautitlán Izcalli, listo para trazar la ruta hacia el{' '}
            <strong>Hospital Regional 1° de Octubre ISSSTE</strong>.
          </div>
        </div>
      </section>
    </div>
  );
};
