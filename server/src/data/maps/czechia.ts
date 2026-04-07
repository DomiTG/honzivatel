export interface MapTerritory {
  id: string;
  name: string;
  centroid: { x: number; y: number };
  points: string;
  neighbors: string[];
  type: 'regular' | 'capital' | 'fortress' | 'resource';
  bonusType?: 'shield' | 'scout' | 'double_attack' | 'heal' | null;
}

export interface MapData {
  id: string;
  name: string;
  slug: string;
  viewBox: string;
  territories: MapTerritory[];
  adjacency: Record<string, string[]>;
}

export const CZECHIA_MAP: MapData = {
  id: 'czechia',
  name: 'Česká republika',
  slug: 'czechia',
  viewBox: '0 0 800 500',
  territories: [
    {
      id: 'Praha',
      name: 'Praha',
      centroid: { x: 290, y: 210 },
      points: '270,195 310,195 315,220 285,225 265,215',
      type: 'capital',
      neighbors: ['Bohemia_West', 'Bohemia_Central', 'Bohemia_South'],
    },
    {
      id: 'Bohemia_West',
      name: 'Západní Čechy',
      centroid: { x: 175, y: 220 },
      points: '100,160 240,155 245,200 275,215 255,270 180,275 105,250',
      type: 'regular',
      neighbors: ['Praha', 'Bohemia_Central', 'Bohemia_South', 'Bohemia_North'],
    },
    {
      id: 'Bohemia_Central',
      name: 'Střední Čechy',
      centroid: { x: 300, y: 175 },
      points: '240,155 370,150 375,195 315,220 310,195 245,200',
      type: 'regular',
      neighbors: ['Praha', 'Bohemia_West', 'Bohemia_North', 'Bohemia_East'],
    },
    {
      id: 'Bohemia_North',
      name: 'Severní Čechy',
      centroid: { x: 260, y: 130 },
      points: '175,100 390,100 370,150 240,155 225,145',
      type: 'regular',
      neighbors: ['Bohemia_West', 'Bohemia_Central', 'Bohemia_East'],
    },
    {
      id: 'Bohemia_East',
      name: 'Východní Čechy',
      centroid: { x: 400, y: 185 },
      points: '370,150 480,145 490,200 430,225 375,195',
      type: 'regular',
      neighbors: ['Bohemia_Central', 'Bohemia_North', 'Moravia_West', 'Bohemia_South'],
    },
    {
      id: 'Bohemia_South',
      name: 'Jižní Čechy',
      centroid: { x: 270, y: 310 },
      points: '180,275 255,270 285,225 375,195 390,270 380,360 230,370 170,310',
      type: 'regular',
      neighbors: ['Praha', 'Bohemia_West', 'Bohemia_East', 'Moravia_West'],
    },
    {
      id: 'Moravia_West',
      name: 'Jihomoravský kraj',
      centroid: { x: 490, y: 290 },
      points: '390,270 490,260 540,300 530,370 420,380 380,360',
      type: 'regular',
      neighbors: ['Bohemia_East', 'Bohemia_South', 'Moravia_East', 'Silesia'],
    },
    {
      id: 'Moravia_East',
      name: 'Zlínský kraj',
      centroid: { x: 570, y: 240 },
      points: '490,200 610,195 620,275 540,300 490,260 490,200',
      type: 'regular',
      neighbors: ['Bohemia_East', 'Moravia_West', 'Silesia'],
    },
    {
      id: 'Silesia',
      name: 'Slezsko',
      centroid: { x: 580, y: 165 },
      points: '480,145 650,135 660,200 610,195 490,200',
      type: 'fortress',
      bonusType: 'shield',
      neighbors: ['Bohemia_East', 'Moravia_East', 'Moravia_West'],
    },
  ],
  adjacency: {
    Praha: ['Bohemia_West', 'Bohemia_Central', 'Bohemia_South'],
    Bohemia_West: ['Praha', 'Bohemia_Central', 'Bohemia_South', 'Bohemia_North'],
    Bohemia_Central: ['Praha', 'Bohemia_West', 'Bohemia_North', 'Bohemia_East'],
    Bohemia_North: ['Bohemia_West', 'Bohemia_Central', 'Bohemia_East'],
    Bohemia_East: ['Bohemia_Central', 'Bohemia_North', 'Moravia_West', 'Bohemia_South'],
    Bohemia_South: ['Praha', 'Bohemia_West', 'Bohemia_East', 'Moravia_West'],
    Moravia_West: ['Bohemia_East', 'Bohemia_South', 'Moravia_East', 'Silesia'],
    Moravia_East: ['Bohemia_East', 'Moravia_West', 'Silesia'],
    Silesia: ['Bohemia_East', 'Moravia_East', 'Moravia_West'],
  },
};
