import type { RobotHazard } from '../api'
import { dune, routes, type Coordinate } from './mission'

export const scoutHazards = [
  {
    id: 'soft-sand',
    title: 'Sable meuble',
    position: dune,
    detail: 'CH2019 signale une zone de sable meuble sur l’approche de la dune.',
  },
  {
    id: 'rockfall',
    title: 'Chute de pierres',
    position: routes['gravel-track'].points[7],
    detail: 'CH2019 signale des pierres sur la piste près du canyon.',
  },
  {
    id: 'scorpion-traces',
    title: 'Indices de scorpions',
    position: [-24.4902, 15.7933] as Coordinate,
    detail: 'CH2019 a enregistré des traces près de la piste. Présence de scorpions à vérifier.',
  },
  {
    id: 'steep-ground',
    title: 'Descente rocailleuse',
    position: [-24.5085, 15.815] as Coordinate,
    detail: 'CH2019 signale une pente avec des pierres meubles dans le scénario.',
  },
  {
    id: 'flood-wash',
    title: 'Passage en lit de rivière',
    position: [-24.5135, 15.7725] as Coordinate,
    detail: 'CH2019 signale un lit de rivière à vérifier si un orage est prévu en amont.',
  },
  {
    id: 'oryx',
    title: 'Oryx possible',
    position: [-24.4801, 15.7875] as Coordinate,
    detail: 'CH2019 signale une silhouette près de la dune.',
  },
  {
    id: 'ostrich',
    title: 'Autruche possible',
    position: [-24.4892, 15.7981] as Coordinate,
    detail: 'CH2019 a relevé un mouvement sur le bord de la piste.',
  },
  {
    id: 'jackal',
    title: 'Chacal possible',
    position: [-24.5127, 15.7914] as Coordinate,
    detail: 'CH2019 signale un animal près du lit de la rivière.',
  },
  {
    id: 'agama',
    title: 'Agame possible',
    position: [-24.4971, 15.7932] as Coordinate,
    detail: 'CH2019 signale un petit lézard sur les rochers près de la piste.',
  },
  {
    id: 'sandstorm',
    title: 'Tempête de sable possible',
    position: [-24.5016, 15.7851] as Coordinate,
    detail: 'Le scénario signale un mur de poussière et une baisse de visibilité.',
  },
] as const

export type ScoutHazardId = typeof scoutHazards[number]['id']

export const hazardLabels: Record<RobotHazard, string> = {
  snake: 'Serpent possible',
  scorpion: 'Scorpion possible',
  oryx: 'Oryx possible',
  ostrich: 'Autruche possible',
  jackal: 'Chacal possible',
  agama: 'Agame possible',
  sandstorm: 'Tempête de sable possible',
  rockfall: 'Chute de pierres possible',
  flood: 'Crue possible',
  'soft-sand': 'Sable meuble',
}

export const wildlifePhotos = [
  { image: 'oryx', label: 'Oryx à Etosha', author: 'Hans Hillewaert', commons: 'Etosha_pan_with_Gemsbok.jpg' },
  { image: 'oryx-herd', label: 'Troupeau d’oryx dans le Namib', author: 'Rui Ornelas', commons: '5_gemsbok_in_Namib_Rand_Reserve,_Namibia_(13-07-2006).jpg' },
  { image: 'autruche', label: 'Autruche australe', author: 'Giles Laurent', commons: '104_Juvenile_South_African_ostrich_in_the_Kalahari_Desert_of_Namibia_Photo_by_Giles_Laurent.jpg' },
  { image: 'agama', label: 'Agame du Namib', author: 'Olga Ernst', commons: 'Namib_rock_agama,_Namibia.jpg' },
  { image: 'chacal', label: 'Chacal à chabraque', author: 'Giles Laurent', commons: '135_Black-backed_jackal_hunting_for_food_at_Cape_cross_Photo_by_Giles_Laurent.jpg' },
] as const
