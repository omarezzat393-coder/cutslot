import bcrypt from 'bcryptjs';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors';
import { Service, Slot } from '../domain/types';

export type ServiceInput = Omit<Service, 'id'>;
export interface StaffAccount { id: number; name: string; email: string; active: boolean }
export interface StaffInput { name: string; email: string; password?: string; active: boolean }
export interface StaffWrite extends Omit<StaffInput, 'password'> { passwordHash?: string }
export interface SlotInput { serviceId: number; assignedStaffId: number; startsAt: Date; active: boolean }
export interface ManagedSlot extends Slot { active: boolean; serviceName: string; hasBookings: boolean }
export interface AdminRepository {
  saveService(id: number | null, input: ServiceInput): Promise<Service | null>;
  listStaff(): Promise<StaffAccount[]>;
  saveStaff(id: number | null, input: StaffWrite): Promise<StaffAccount | null>;
  listSlots(): Promise<ManagedSlot[]>;
  saveSlot(id: number | null, input: SlotInput): Promise<ManagedSlot | null>;
  deleteSlot(id: number): Promise<boolean>;
}

export class AdminService {
  constructor(private readonly repo: AdminRepository, private readonly now = () => new Date()) {}
  async saveService(id: number | null, input: ServiceInput) {
    const result = await this.repo.saveService(id, input);
    if (!result) throw new NotFoundError('Service not found.');
    return result;
  }
  listStaff() { return this.repo.listStaff(); }
  async saveStaff(id: number | null, input: StaffInput) {
    if (id === null && !input.password) throw new ValidationError('A password is required for a new barber.');
    if (input.password && Buffer.byteLength(input.password, 'utf8') > 72) throw new ValidationError('Password exceeds bcrypt’s 72-byte limit.');
    const { password, ...details } = input;
    const result = await this.repo.saveStaff(id, { ...details, email: details.email.toLowerCase(), ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) });
    if (!result) throw new NotFoundError('Barber not found.');
    return result;
  }
  listSlots() { return this.repo.listSlots(); }
  async saveSlot(id: number | null, input: SlotInput) {
    if (!Number.isFinite(input.startsAt.getTime())) throw new ValidationError('Invalid appointment time.');
    if (input.startsAt <= this.now()) throw new ConflictError('Slots must be in the future.');
    const result = await this.repo.saveSlot(id, input);
    if (!result) throw new NotFoundError('Slot not found.');
    return result;
  }
  async deleteSlot(id: number) {
    if (!await this.repo.deleteSlot(id)) throw new NotFoundError('Slot not found.');
  }
}
