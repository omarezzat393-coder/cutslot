import bcrypt from 'bcryptjs';
import { AdminRepository, AdminService, ManagedSlot, ServiceInput, StaffInput } from '../../src/services/adminService';
import { ConflictError, NotFoundError, ValidationError } from '../../src/domain/errors';

const service:ServiceInput={name:'Haircut',durationMinutes:30,basePrice:25,active:true};
const staff:StaffInput={name:'Barber',email:'BARBER@test.local',password:'password123',active:true};
const slot={serviceId:1,assignedStaffId:2,startsAt:new Date('2027-01-02T10:00:00Z'),active:true};
const managed:ManagedSlot={...slot,id:1,staffName:'Barber',serviceName:'Haircut',hasBookings:false};
import { mockAdminRepository } from '../support/adminMock';
function world() { const repo=mockAdminRepository();return {repo,admin:new AdminService(repo,()=>new Date('2027-01-01T10:00:00Z'))}; }
describe('AdminService',()=>{
  it('creates/edits a service and handles missing service',async()=>{const {repo,admin}=world();repo.saveService.mockResolvedValueOnce({...service,id:1}).mockResolvedValueOnce(null);expect(await admin.saveService(null,service)).toEqual({...service,id:1});await expect(admin.saveService(999,service)).rejects.toBeInstanceOf(NotFoundError);});
  it('hashes staff passwords and normalizes email',async()=>{const {repo,admin}=world();repo.saveStaff.mockResolvedValue({id:1,name:staff.name,email:staff.email.toLowerCase(),active:true});const result=await admin.saveStaff(null,staff);const written=repo.saveStaff.mock.calls[0][1];expect(written.email).toBe(staff.email.toLowerCase());expect(written).not.toHaveProperty('password');expect(await bcrypt.compare(staff.password!,written.passwordHash!)).toBe(true);expect(result).not.toHaveProperty('passwordHash');});
  it('requires a new password on creation and respects bcrypt byte limit',async()=>{const {admin}=world();await expect(admin.saveStaff(null,{...staff,password:undefined})).rejects.toBeInstanceOf(ValidationError);await expect(admin.saveStaff(null,{...staff,password:'é'.repeat(40)})).rejects.toBeInstanceOf(ValidationError);});
  it('edits staff without resetting password and returns 404 if missing',async()=>{const {repo,admin}=world();const result={id:1,name:staff.name,email:staff.email.toLowerCase(),active:false};repo.saveStaff.mockResolvedValueOnce(result).mockResolvedValueOnce(null);expect(await admin.saveStaff(1,{...staff,password:undefined,active:false})).toEqual(result);expect(repo.saveStaff.mock.calls[0][1]).not.toHaveProperty('passwordHash');await expect(admin.saveStaff(999,{...staff,password:undefined})).rejects.toBeInstanceOf(NotFoundError);});
  it('lists staff and slots',async()=>{const {repo,admin}=world();repo.listStaff.mockResolvedValue([]);repo.listSlots.mockResolvedValue([managed]);expect(await admin.listStaff()).toEqual([]);expect(await admin.listSlots()).toEqual([managed]);});
  it('saves future slots and rejects invalid, past or unknown slots',async()=>{const {repo,admin}=world();repo.saveSlot.mockResolvedValueOnce(managed).mockResolvedValueOnce(null);expect(await admin.saveSlot(null,slot)).toEqual(managed);await expect(admin.saveSlot(99,slot)).rejects.toBeInstanceOf(NotFoundError);await expect(admin.saveSlot(null,{...slot,startsAt:new Date('bad')})).rejects.toBeInstanceOf(ValidationError);await expect(admin.saveSlot(null,{...slot,startsAt:new Date('2026-01-01')})).rejects.toBeInstanceOf(ConflictError);});
  it('deletes unused slots and rejects missing slots',async()=>{const {repo,admin}=world();repo.deleteSlot.mockResolvedValueOnce(true).mockResolvedValueOnce(false);await expect(admin.deleteSlot(1)).resolves.toBeUndefined();await expect(admin.deleteSlot(9)).rejects.toBeInstanceOf(NotFoundError);});
});
