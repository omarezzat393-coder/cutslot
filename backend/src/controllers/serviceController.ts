import { Router } from 'express';
import { currentUser, requireRole } from '../middleware/auth';
import { parse, parseId, setServiceActiveSchema } from '../middleware/validation';
import { CatalogService } from '../services/catalogService';

export function serviceController(catalog: CatalogService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json({ services: await catalog.listServices(currentUser(req)) });
  });

  router.get('/:id/slots', async (req, res) => {
    const { service, slots } = await catalog.listFreeSlots(parseId(req.params.id));
    res.json({
      serviceId: service.id,
      slots: slots.map((slot) => ({ id: slot.id, startsAt: slot.startsAt, staffName: slot.staffName })),
    });
  });

  router.patch('/:id', requireRole('ADMIN'), async (req, res) => {
    const { active } = parse(setServiceActiveSchema, req.body);
    res.json(await catalog.setServiceActive(parseId(req.params.id), active));
  });

  return router;
}
