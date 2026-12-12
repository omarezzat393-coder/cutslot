import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../middleware/auth';
import { parse, parseId } from '../middleware/validation';
import { AdminService } from '../services/adminService';

const service = z.object({ name: z.string().trim().min(1).max(120), durationMinutes: z.number().int().min(1).max(480), basePrice: z.number().min(0).max(99999999.99) .refine(v => Math.abs(v*100-Math.round(v*100)) < 0.00001, "Use at most two decimal places"), active: z.boolean() }).strict();
const staff = z.object({ name: z.string().trim().min(1).max(120), email: z.string().trim().email().max(254), password: z.string().min(8).max(72).optional(), active: z.boolean() }).strict();
const slot = z.object({ serviceId: z.number().int().positive(), assignedStaffId: z.number().int().positive(), startsAt: z.string().datetime({offset:true}), active: z.boolean() }).strict();
const slotInput = (body: unknown) => { const v = parse(slot,body); return {...v, startsAt: new Date(v.startsAt)}; };
export function adminController(admin: AdminService): Router {
  const r = Router();
  r.use(requireRole('ADMIN'));
  r.post('/services', async (req,res) => { res.status(201).json(await admin.saveService(null, parse(service,req.body))); });
  r.put('/services/:id', async (req,res) => { res.json(await admin.saveService(parseId(req.params.id),parse(service,req.body))); });
  r.get('/staff', async (_req,res) => { res.json({staff:await admin.listStaff()}); });
  r.post('/staff', async (req,res) => { res.status(201).json(await admin.saveStaff(null,parse(staff,req.body))); });
  r.put('/staff/:id', async (req,res) => { res.json(await admin.saveStaff(parseId(req.params.id),parse(staff,req.body))); });
  r.get('/slots', async (_req,res) => { res.json({slots:await admin.listSlots()}); });
  r.post('/slots', async (req,res) => { res.status(201).json(await admin.saveSlot(null,slotInput(req.body))); });
  r.put('/slots/:id', async (req,res) => { res.json(await admin.saveSlot(parseId(req.params.id),slotInput(req.body))); });
  r.delete('/slots/:id', async (req,res) => { await admin.deleteSlot(parseId(req.params.id)); res.status(204).end(); });
  return r;
}
