import { Router } from 'express';
import { prisma } from '../index';
import type { Request, Response } from 'express';
import { CZECHIA_MAP } from '../data/maps/czechia';
import type { MapDefinition, Territory } from '@honzivatel/shared';

const router = Router();

function czechiaToMapDef(): MapDefinition {
  return {
    id: CZECHIA_MAP.id,
    name: CZECHIA_MAP.name,
    slug: CZECHIA_MAP.slug,
    territories: CZECHIA_MAP.territories.map((t) => ({
      id: t.id,
      name: t.name,
      displayName: t.name,
      coords: t.centroid,
      svgPath: `M ${t.points.split(' ').join(' L ')} Z`,
    } as Territory)),
    adjacency: CZECHIA_MAP.adjacency,
    isDefault: true,
    createdAt: new Date().toISOString(),
  };
}

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  const dbMaps = await prisma.mapDefinition.findMany();
  const maps: MapDefinition[] = [
    czechiaToMapDef(),
    ...dbMaps
      .filter((m) => m.slug !== 'czechia')
      .map((m) => ({
        id: m.id,
        name: m.name,
        slug: m.slug,
        territories: JSON.parse(m.territories) as Territory[],
        adjacency: JSON.parse(m.adjacency) as Record<string, string[]>,
        isDefault: m.isDefault,
        createdAt: m.createdAt.toISOString(),
      })),
  ];
  res.json(maps);
});

router.get('/:slug', async (req: Request, res: Response): Promise<void> => {
  const { slug } = req.params;
  if (slug === 'czechia') {
    res.json(czechiaToMapDef());
    return;
  }
  const m = await prisma.mapDefinition.findUnique({ where: { slug } });
  if (!m) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({
    id: m.id, name: m.name, slug: m.slug,
    territories: JSON.parse(m.territories) as Territory[],
    adjacency: JSON.parse(m.adjacency) as Record<string, string[]>,
    isDefault: m.isDefault,
    createdAt: m.createdAt.toISOString(),
  } as MapDefinition);
});

export default router;
