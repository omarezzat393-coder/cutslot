import { NotFoundError } from '../domain/errors';
import { AuthUser, Service, Slot } from '../domain/types';
import { ServiceRepository, SlotRepository } from '../repositories/interfaces';

/** Services on offer and their free slots (FR1), plus admin activation (part of FR4). */
export class CatalogService {
  constructor(
    private readonly services: ServiceRepository,
    private readonly slots: SlotRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Admins see every service so they can re-activate one; everyone else sees active ones only. */
  listServices(user: AuthUser): Promise<Service[]> {
    return user.role === 'ADMIN' ? this.services.findAll() : this.services.findAllActive();
  }

  async listFreeSlots(serviceId: number): Promise<{ service: Service; slots: Slot[] }> {
    const service = await this.services.findById(serviceId);
    if (!service || !service.active) {
      throw new NotFoundError('Service not found.');
    }
    const slots = await this.slots.findFreeByService(serviceId, this.now());
    return { service, slots };
  }

  async setServiceActive(serviceId: number, active: boolean): Promise<Service> {
    const service = await this.services.setActive(serviceId, active);
    if (!service) {
      throw new NotFoundError('Service not found.');
    }
    return service;
  }
}
