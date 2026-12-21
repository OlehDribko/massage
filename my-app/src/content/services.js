/*
 * Editorial layer of the catalogue — NOT a second catalogue. Names, prices,
 * durations, availability and the client-facing texts (`description`,
 * `features`, one per duration) always come from the API (GET
 * /api/services); this file only says which API services are durations of
 * the same prestation (by their stable ids, Massage-backend docs/booking.md,
 * «Початковий каталог»), how they are grouped and which are featured.
 *
 * - `serviceIds`: the durations of one prestation. Ids missing from the API
 *   (archived) are skipped; API services not listed here get their own card.
 * - `featured`: shown in « Massages populaires » on the home page and
 *   marked « Populaire » in the booking catalogue.
 * - `category`: one of CATEGORIES (filters of /reserver), after the
 *   sections of the studio's Planity page (checked 2026-11-12). « Relax
 *   massages » hides exactly 3 more services (ayurvédique 1 h, tête aux
 *   pieds 1 h 30 / 2 h), so the services Planity hides elsewhere —
 *   premium-femmes, drainage-lymphatique, prénatal, postnatal, myofascial,
 *   tissus profonds — are in « Speciality massages » (spécifiques).
 */

import { msg } from '../i18n/translate.js';

/**
 * Catalogue categories, in display order (labels: French keys): the
 * filters and sections of /reserver. `intro`: optional text under the
 * section title (designer mock-up « Choix du soin »).
 */
export const CATEGORIES = [
  { key: 'chinois', label: msg('Massages chinois') },
  { key: 'detente', label: msg('Massages relaxants') },
  { key: 'specifiques', label: msg('Massages spécifiques') },
  { key: 'express', label: msg('Soins express 30 min') },
  {
    key: 'endospheres',
    label: msg('Endosphères'),
    intro: msg(
      'La thérapie Endosphères est une technologie de massage esthétique par micro-vibrations et compression. Elle aide à réduire la cellulite et les gonflements, améliore la tonicité de la peau et redessine les contours du corps, sans douleur.'
    ),
  },
  { key: 'maderotherapie', label: msg('Madérothérapie') },
];
export const SERVICE_GROUPS = [
  {
    key: 'tuina-huiles-chaudes',
    category: 'chinois',
    serviceIds: [
      '8768f0f0-3e76-4ed6-a273-5dd431a305e5',
      '039b509e-baff-4748-bb5e-094ed66a2198',
      'a0f4141c-2f1a-49b4-9ee6-09d15b0853af',
    ],
    featured: true,
  },
  {
    key: 'tuina-sans-huile',
    category: 'chinois',
    serviceIds: [
      '69465693-b812-4dab-a100-f1f880b7c1b7',
      'fe0523ef-4b29-4c4e-96fa-e8bdbd3f899e',
      '81f49f12-7b74-43b2-9dc5-ad1e18c92b59',
    ],
  },
  {
    // No longer offered (owner, 2026-12-21): archived in the API
    // (Massage-backend PR #80), so it is not in the catalogue any more.
    // Kept for the name of past bookings.
    key: 'premium-femmes',
    category: 'specifiques',
    serviceIds: ['0a879540-15e2-4e5a-8b8a-ab3ce30cc25e'],
  },
  {
    key: 'pierres-chaudes',
    category: 'detente',
    serviceIds: [
      '3d21cb0f-5905-4b76-af1c-a0268602ad88',
      '7cbaae05-e433-4087-b64e-fed91195ad2e',
      '1abe839a-35e1-4322-aec3-c03b3fcd6864',
    ],
  },
  {
    key: 'ayurvedique',
    category: 'detente',
    serviceIds: [
      'cf4fb0b1-7b35-455b-8367-e4b422639610',
      '40c8f682-6222-4cd0-b6aa-d3bcfb2a80d3',
    ],
    // « Massage relaxant » of the home page (owner's choice 2026-12-11).
    featured: true,
  },
  {
    key: 'tete-aux-pieds',
    category: 'detente',
    serviceIds: [
      '2703c0d8-c30a-49d7-bd41-bc51179dd22f',
      'c438d102-95ae-4c7d-9dda-87cf966d3efd',
      'b84f23ba-773d-4ff2-b128-10a1ee22a4cf',
    ],
  },
  {
    key: 'sportif',
    category: 'specifiques',
    serviceIds: [
      '11a5f7a9-4e3a-4fe1-bfcb-ad85073b7ec4',
      'dea5ef63-6ab1-4338-aa05-2fab089ee070',
      'e416e435-88a8-458c-8737-3f9b5b9b5e6f',
    ],
    featured: true,
  },
  {
    key: 'enfant',
    category: 'express',
    serviceIds: ['570a1b88-f7e4-43e7-9e25-23455764aa74'],
  },
  {
    key: 'reflexologie-plantaire',
    category: 'express',
    serviceIds: ['e0a4be32-524f-49e3-b525-1051092007d3'],
  },
  {
    key: 'dos',
    category: 'express',
    serviceIds: ['696afe81-79e4-4114-961c-af875229a2b1'],
  },
  {
    key: 'tete-cou-trapezes',
    category: 'express',
    serviceIds: ['353c5f3d-62d3-43e1-a9f4-65181e356e6b'],
  },
  {
    key: 'endospheres',
    category: 'endospheres',
    serviceIds: ['57f78078-f65b-4723-b20b-aad89495c898'],
    featured: true,
  },
  {
    key: 'maderotherapie',
    category: 'maderotherapie',
    serviceIds: [
      '97b3295d-8d7e-4c7f-a8a8-bbe1df1af633',
      '0eb52a15-863f-4981-8354-e1a4ab84c088',
    ],

    featured: true,
  },
  {
    key: 'drainage-lymphatique',
    category: 'specifiques',
    serviceIds: [
      'ca2c3570-e81f-4410-b447-7fc90618da8f',
      '713d9d2a-c90e-42e3-a224-99390862f856',
      'c513a89e-712f-4462-83d0-3b1a08df1f92',
    ],
    featured: true,
  },
  {
    key: 'prenatal',
    category: 'specifiques',
    serviceIds: ['9b081644-29e6-496a-9303-6e07a12966d4'],
  },
  {
    key: 'postnatal',
    category: 'specifiques',
    serviceIds: [
      '3dd3ebdd-da7b-4ca2-9f13-3a46d96be6f4',
      '2bdfa0e1-5556-46a7-869a-ef48114dc07c',
    ],
  },
  {
    key: 'myofascial',
    category: 'specifiques',
    serviceIds: [
      'e8714bef-1897-4dd9-9ee9-c0c31d58f293',
      'f85a106b-7f20-4ef1-88f7-670cacee7747',
    ],
  },
  {
    key: 'tissus-profonds',
    category: 'specifiques',
    serviceIds: [
      'a587db53-7b29-4b32-adc3-15d68289cfa8',
      '018a645a-7ff7-48fd-a730-894ef3b62aa5',
    ],
  },
];

/** Endosphères — the "soin signature" banner of the home page books it. */
/**
 * « Nos soins populaires » on the home page (Figma 704:1296): the featured
 * prestations in this order, each under the short title of the mock-up
 * (French keys, translated at render). Prices, durations, descriptions and
 * the booking link stay those of the API prestation. A featured prestation
 * missing here comes after these, under its API name.
 */
export const POPULAR_CARDS = [
  { key: 'ayurvedique', title: msg('Massage relaxant') },
  { key: 'tuina-huiles-chaudes', title: msg('Massage Tuina') },
  { key: 'sportif', title: msg('Massage sportif') },
  { key: 'endospheres', title: msg('Endospheres therapy') },
  { key: 'drainage-lymphatique', title: msg('Massage lymphatique') },
  { key: 'maderotherapie', title: msg('Massage anti-cellulite') },
];

export const ENDOSPHERES_SERVICE_ID = '57f78078-f65b-4723-b20b-aad89495c898';
