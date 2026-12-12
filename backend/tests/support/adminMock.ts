import { AdminRepository } from '../../src/services/adminService';
export function mockAdminRepository(): jest.Mocked<AdminRepository> {
  return {saveService:jest.fn(),listStaff:jest.fn(),saveStaff:jest.fn(),listSlots:jest.fn(),saveSlot:jest.fn(),deleteSlot:jest.fn()};
}
