export interface IsssteClinicGroup {
  group: string;
  clinics: string[];
}

export interface IsssteHospitalItem {
  id: string;
  name: string;
  category: 'regional' | 'general';
  state: string;
}

/**
 * Catálogo de Clínicas y Unidades de Medicina Familiar (CMF / UMF / CE) del ISSSTE.
 * Todas las entradas respetan el límite de 120 caracteres (FIELD_LIMITS.umf).
 */
export const ISSSTE_CLINICAS_UMF: IsssteClinicGroup[] = [
  {
    group: 'CDMX — Zona Norte',
    clinics: [
      'CMF Aragón (Gustavo A. Madero)',
      'CMF Ceylán (Azcapotzalco)',
      'CMF Guadalupe (Cuauhtémoc)',
      'CMF Guerrero (Cuauhtémoc)',
      'CMF Gustavo A. Madero',
      'CMF Lindavista (Gustavo A. Madero)',
      'CE Indianilla (Cuauhtémoc)',
    ],
  },
  {
    group: 'CDMX — Zona Sur',
    clinics: [
      'CMF Coyoacán',
      'CMF Del Valle (Benito Juárez)',
      'CMF División del Norte (Coyoacán)',
      'CMF Dr. Darío Fernández Fierro (Benito Juárez)',
      'CMF Fuentes Brotantes (Tlalpan)',
      'CMF Milpa Alta',
      'CMF Narvarte (Benito Juárez)',
      'CMF Revolución (Benito Juárez)',
      'CMF Tlalpan',
      'CMF Villa Álvaro Obregón',
      'CMF Xochimilco',
      'CE Churubusco (Coyoacán)',
    ],
  },
  {
    group: 'CDMX — Zona Oriente',
    clinics: [
      'CMF Balbuena (Venustiano Carranza)',
      'CMF Dr. José Luis Gómez Pimienta (Iztapalapa)',
      'CMF Ermita Zaragoza (Iztapalapa)',
      'CMF Iztacalco',
      'CMF Iztapalapa I',
      'CMF Iztapalapa II',
      'CMF Oriente (Iztapalapa)',
      'CMF Tláhuac',
      'CE Leonardo Bravo (Cuauhtémoc)',
    ],
  },
  {
    group: 'CDMX — Zona Poniente',
    clinics: [
      'CAF Cuajimalpa',
      'CMF Azcapotzalco',
      'CMF Cuitláhuac (Azcapotzalco)',
      'CMF Legaria (Miguel Hidalgo)',
      'CMF Marina Nacional (Miguel Hidalgo)',
      'CMF Observatorio (Miguel Hidalgo)',
      'CMF Perú (Cuauhtémoc)',
      'CMF Santa María (Cuauhtémoc)',
      'CE Dr. Alberto Pisanty Ovadía (Tacubaya)',
    ],
  },
  {
    group: 'Estado de México',
    clinics: [
      'CMF Atizapán de Zaragoza',
      'CMF Coacalco',
      'CMF Cuautitlán Izcalli',
      'CMF Ecatepec de Morelos',
      'CMFEQ Héroes Tecámac',
      'CMFEQ Juana Belén Gutiérrez Chávez (Tecámac)',
      'CMFEQ Xalostoc (Ecatepec)',
      'CMF Los Reyes La Paz',
      'CMF Naucalpan de Juárez',
      'CMF Nueva Oxtotitlán (Toluca)',
      'CMF Pantitlán (Nezahualcóyotl)',
      'CMF Texcoco de Mora',
      'CMF Tlalnepantla de Baz',
      'CMF Valle de Aragón (Nezahualcóyotl)',
      'UMF Chalco',
      'UMF Chimalhuacán',
      'UMF Ixtapaluca',
      'UMF Metepec',
      'UMF Zumpango',
    ],
  },
  {
    group: 'República Mexicana — CMF / UMF',
    clinics: [
      'CMF Aguascalientes (Ags.)',
      'CMF Campeche (Camp.)',
      'CMF Cancún (Q. Roo)',
      'CMF Chetumal (Q. Roo)',
      'CMF Chihuahua (Chih.)',
      'CMF Ciudad Juárez (Chih.)',
      'CMF Ciudad Victoria (Tamps.)',
      'CMF Colima (Col.)',
      'CMF Córdoba (Ver.)',
      'CMF Cuernavaca (Mor.)',
      'CMF Culiacán (Sin.)',
      'CMF Durango (Dgo.)',
      'CMF Escobedo (N.L.)',
      'CMF Guadalajara N° 2 (Jal.)',
      'CMF Guadalajara N° 3 (Jal.)',
      'CMF Guanajuato (Gto.)',
      'CMF Hermosillo (Son.)',
      'CMF La Paz (B.C.S.)',
      'CMF León (Gto.)',
      'CMF Mazatlán (Sin.)',
      'CMF Mérida (Yuc.)',
      'CMF Mexicali (B.C.)',
      'CMF Monterrey (N.L.)',
      'CMF Morelia (Mich.)',
      'CMF Oaxaca (Oax.)',
      'CMF Pachuca (Hgo.)',
      'CMF Puebla (Pue.)',
      'CMF Querétaro (Qro.)',
      'CMF Saltillo (Coah.)',
      'CMF San Luis Potosí (S.L.P.)',
      'CMF San Martín Texmelucan (Pue.)',
      'CMF Tampico (Tamps.)',
      'CMF Tepic (Nay.)',
      'CMF Tijuana (B.C.)',
      'CMF Tlaxcala (Tlax.)',
      'CMF Torreón (Coah.)',
      'CMF Tuxtla Gutiérrez (Chis.)',
      'CMF Veracruz (Ver.)',
      'CMF Villahermosa (Tab.)',
      'CMF Xalapa (Ver.)',
      'CMF Zacatecas (Zac.)',
    ],
  },
];

export const ALL_ISSSTE_CLINICAS_FLAT: string[] = ISSSTE_CLINICAS_UMF.flatMap(
  (g) => g.clinics,
);

/**
 * Hospitales Regionales y de Alta Especialidad del ISSSTE (Tercer Nivel).
 * Todas las entradas respetan el límite de 140/160 caracteres.
 */
export const ISSSTE_HOSPITALES_REGIONALES: IsssteHospitalItem[] = [
  {
    id: 'hr-20-noviembre',
    name: 'Centro Médico Nacional 20 de Noviembre ISSSTE (CDMX)',
    category: 'regional',
    state: 'CDMX',
  },
  {
    id: 'hr-1-octubre',
    name: 'Hospital Regional 1° de Octubre ISSSTE (CDMX)',
    category: 'regional',
    state: 'CDMX',
  },
  {
    id: 'hr-ignacio-zaragoza',
    name: 'Hospital Regional Gral. Ignacio Zaragoza ISSSTE (CDMX)',
    category: 'regional',
    state: 'CDMX',
  },
  {
    id: 'hr-lopez-mateos',
    name: 'Hospital Regional Lic. Adolfo López Mateos ISSSTE (CDMX)',
    category: 'regional',
    state: 'CDMX',
  },
  {
    id: 'hr-bicentenario-tultitlan',
    name: 'H.R.A.E. Bicentenario de la Independencia ISSSTE (Tultitlán, EdoMéx)',
    category: 'regional',
    state: 'Estado de México',
  },
  {
    id: 'hr-acapulco',
    name: 'Hospital Regional de Alta Especialidad de Acapulco ISSSTE (Gro.)',
    category: 'regional',
    state: 'Guerrero',
  },
  {
    id: 'hr-culiacan',
    name: 'Hospital Regional Dr. Manuel Cárdenas de la Vega ISSSTE (Culiacán, Sin.)',
    category: 'regional',
    state: 'Sinaloa',
  },
  {
    id: 'hr-valentin-gomez-farias',
    name: 'Hospital Regional Dr. Valentín Gómez Farías ISSSTE (Zapopan, Jal.)',
    category: 'regional',
    state: 'Jalisco',
  },
  {
    id: 'hr-tlajomulco',
    name: 'Hospital Regional de Alta Especialidad de Tlajomulco ISSSTE (Jal.)',
    category: 'regional',
    state: 'Jalisco',
  },
  {
    id: 'hr-leon',
    name: 'Hospital Regional de León ISSSTE (Gto.)',
    category: 'regional',
    state: 'Guanajuato',
  },
  {
    id: 'hr-merida',
    name: 'Hospital Regional de Mérida ISSSTE (Yuc.)',
    category: 'regional',
    state: 'Yucatán',
  },
  {
    id: 'hr-monterrey',
    name: 'Hospital Regional de Monterrey ISSSTE (N.L.)',
    category: 'regional',
    state: 'Nuevo León',
  },
  {
    id: 'hr-morelia',
    name: 'Hospital Regional de Alta Especialidad de Morelia ISSSTE (Mich.)',
    category: 'regional',
    state: 'Michoacán',
  },
  {
    id: 'hr-oaxaca',
    name: 'Hospital Regional Presidente Benito Juárez ISSSTE (Oaxaca, Oax.)',
    category: 'regional',
    state: 'Oaxaca',
  },
  {
    id: 'hr-puebla',
    name: 'Hospital Regional de Puebla ISSSTE (Pue.)',
    category: 'regional',
    state: 'Puebla',
  },
  {
    id: 'hr-torreon',
    name: 'Hospital Regional de Alta Especialidad de Torreón ISSSTE (Coah.)',
    category: 'regional',
    state: 'Coahuila',
  },
  {
    id: 'hr-veracruz',
    name: 'Hospital Regional de Veracruz ISSSTE (Ver.)',
    category: 'regional',
    state: 'Veracruz',
  },
  {
    id: 'hr-villahermosa',
    name: 'Hospital Regional de Alta Especialidad de Villahermosa ISSSTE (Tab.)',
    category: 'regional',
    state: 'Tabasco',
  },
];

/**
 * Hospitales Generales del ISSSTE (Segundo Nivel).
 */
export const ISSSTE_HOSPITALES_GENERALES: IsssteHospitalItem[] = [
  {
    id: 'hg-dario-fernandez',
    name: 'Hospital General Dr. Darío Fernández Fierro ISSSTE (CDMX)',
    category: 'general',
    state: 'CDMX',
  },
  {
    id: 'hg-fernando-quiroz',
    name: 'Hospital General Dr. Fernando Quiroz Gutiérrez ISSSTE (CDMX)',
    category: 'general',
    state: 'CDMX',
  },
  {
    id: 'hg-gonzalo-castaneda',
    name: 'Hospital General Gonzalo Castañeda ISSSTE (CDMX)',
    category: 'general',
    state: 'CDMX',
  },
  {
    id: 'hg-morelos-pavon',
    name: 'Hospital General José María Morelos y Pavón ISSSTE (CDMX)',
    category: 'general',
    state: 'CDMX',
  },
  {
    id: 'hg-tacuba',
    name: 'Hospital General Tacuba ISSSTE (CDMX)',
    category: 'general',
    state: 'CDMX',
  },
  {
    id: 'hg-tlahuac',
    name: 'Hospital General Tláhuac ISSSTE (CDMX)',
    category: 'general',
    state: 'CDMX',
  },
  {
    id: 'hg-toluca',
    name: 'Hospital General Toluca ISSSTE (Metepec, EdoMéx)',
    category: 'general',
    state: 'Estado de México',
  },
  {
    id: 'hg-cuautitlan',
    name: 'H.G.Z. / U.M.F. Cuautitlán ISSSTE (EdoMéx)',
    category: 'general',
    state: 'Estado de México',
  },
  {
    id: 'hg-aguascalientes',
    name: 'Hospital General de Aguascalientes ISSSTE (Ags.)',
    category: 'general',
    state: 'Aguascalientes',
  },
  {
    id: 'hg-mexicali',
    name: 'Hospital General 5 de Diciembre ISSSTE (Mexicali, B.C.)',
    category: 'general',
    state: 'Baja California',
  },
  {
    id: 'hg-tijuana',
    name: 'Hospital General Fray Junípero Serra ISSSTE (Tijuana, B.C.)',
    category: 'general',
    state: 'Baja California',
  },
  {
    id: 'hg-la-paz',
    name: 'Hospital General Dr. Carlos Estrada Ruibal ISSSTE (La Paz, B.C.S.)',
    category: 'general',
    state: 'Baja California Sur',
  },
  {
    id: 'hg-campeche',
    name: 'Hospital General Dr. Patricio Trueba Regil ISSSTE (Campeche, Camp.)',
    category: 'general',
    state: 'Campeche',
  },
  {
    id: 'hg-torreon',
    name: 'Hospital General Dr. Francisco Galindo Chávez ISSSTE (Torreón, Coah.)',
    category: 'general',
    state: 'Coahuila',
  },
  {
    id: 'hg-saltillo',
    name: 'Hospital General de Saltillo ISSSTE (Coah.)',
    category: 'general',
    state: 'Coahuila',
  },
  {
    id: 'hg-tuxtla',
    name: 'Hospital General Dr. Belisario Domínguez ISSSTE (Tuxtla Gutiérrez, Chis.)',
    category: 'general',
    state: 'Chiapas',
  },
  {
    id: 'hg-ciudad-juarez',
    name: 'Hospital General de Ciudad Juárez ISSSTE (Chih.)',
    category: 'general',
    state: 'Chihuahua',
  },
  {
    id: 'hg-chihuahua',
    name: 'Hospital General Presidente Lázaro Cárdenas ISSSTE (Chihuahua, Chih.)',
    category: 'general',
    state: 'Chihuahua',
  },
  {
    id: 'hg-durango',
    name: 'Hospital General Dr. Santiago Ramón y Cajal ISSSTE (Durango, Dgo.)',
    category: 'general',
    state: 'Durango',
  },
  {
    id: 'hg-acapulco',
    name: 'Hospital General de Acapulco ISSSTE (Gro.)',
    category: 'general',
    state: 'Guerrero',
  },
  {
    id: 'hg-pachuca',
    name: 'Hospital General Dra. Columba Rivera Osorio ISSSTE (Pachuca, Hgo.)',
    category: 'general',
    state: 'Hidalgo',
  },
  {
    id: 'hg-morelia',
    name: 'Hospital General Vasco de Quiroga ISSSTE (Morelia, Mich.)',
    category: 'general',
    state: 'Michoacán',
  },
  {
    id: 'hg-cuernavaca',
    name: 'Hospital General Dr. Carlos Calero Elorduy ISSSTE (Cuernavaca, Mor.)',
    category: 'general',
    state: 'Morelos',
  },
  {
    id: 'hg-tepic',
    name: 'Hospital General de Tepic ISSSTE (Nay.)',
    category: 'general',
    state: 'Nayarit',
  },
  {
    id: 'hg-queretaro',
    name: 'Hospital General de Querétaro ISSSTE (Qro.)',
    category: 'general',
    state: 'Querétaro',
  },
  {
    id: 'hg-cancun',
    name: 'Hospital General de Cancún ISSSTE (Q. Roo)',
    category: 'general',
    state: 'Quintana Roo',
  },
  {
    id: 'hg-chetumal',
    name: 'Hospital General de Chetumal ISSSTE (Q. Roo)',
    category: 'general',
    state: 'Quintana Roo',
  },
  {
    id: 'hg-slp',
    name: 'Hospital General de San Luis Potosí ISSSTE (S.L.P.)',
    category: 'general',
    state: 'San Luis Potosí',
  },
  {
    id: 'hg-culiacan',
    name: 'Hospital General de Culiacán ISSSTE (Sin.)',
    category: 'general',
    state: 'Sinaloa',
  },
  {
    id: 'hg-mazatlan',
    name: 'Hospital General de Mazatlán ISSSTE (Sin.)',
    category: 'general',
    state: 'Sinaloa',
  },
  {
    id: 'hg-hermosillo',
    name: 'Hospital General Dr. Fernando Ocaranza ISSSTE (Hermosillo, Son.)',
    category: 'general',
    state: 'Sonora',
  },
  {
    id: 'hg-ciudad-obregon',
    name: 'Hospital General de Ciudad Obregón ISSSTE (Son.)',
    category: 'general',
    state: 'Sonora',
  },
  {
    id: 'hg-villahermosa',
    name: 'Hospital General de Villahermosa ISSSTE (Tab.)',
    category: 'general',
    state: 'Tabasco',
  },
  {
    id: 'hg-tampico',
    name: 'Hospital General de Tampico ISSSTE (Tamps.)',
    category: 'general',
    state: 'Tamaulipas',
  },
  {
    id: 'hg-victoria',
    name: 'Hospital General de Ciudad Victoria ISSSTE (Tamps.)',
    category: 'general',
    state: 'Tamaulipas',
  },
  {
    id: 'hg-tlaxcala',
    name: 'Hospital General de Tlaxcala ISSSTE (Tlax.)',
    category: 'general',
    state: 'Tlaxcala',
  },
  {
    id: 'hg-orizaba',
    name: 'Hospital General de Orizaba ISSSTE (Ver.)',
    category: 'general',
    state: 'Veracruz',
  },
  {
    id: 'hg-poza-rica',
    name: 'Hospital General de Poza Rica ISSSTE (Ver.)',
    category: 'general',
    state: 'Veracruz',
  },
  {
    id: 'hg-veracruz',
    name: 'Hospital General de Veracruz ISSSTE (Ver.)',
    category: 'general',
    state: 'Veracruz',
  },
  {
    id: 'hg-zacatecas',
    name: 'Hospital General de Zacatecas ISSSTE (Zac.)',
    category: 'general',
    state: 'Zacatecas',
  },
];

export const ALL_ISSSTE_DESTINO_HOSPITALS: IsssteHospitalItem[] = [
  ...ISSSTE_HOSPITALES_REGIONALES,
  ...ISSSTE_HOSPITALES_GENERALES,
];
