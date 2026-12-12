import { Booking, Service, Session, Slot, StaffAccount, ManagedSlot, ServiceInput, StaffInput, SlotInput } from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** One place that knows how to call the backend: adds the token and unwraps the standard error shape. */
async function request<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, data.message ?? 'The request failed.');
  }
  return data as T;
}

export const api = {
  login: (email: string, password: string) => request<Session>('POST', '/auth/login', undefined, { email, password }),

  listServices: (token: string) =>
    request<{ services: Service[] }>('GET', '/services', token).then((data) => data.services),

  listFreeSlots: (token: string, serviceId: number) =>
    request<{ slots: Slot[] }>('GET', `/services/${serviceId}/slots`, token).then((data) => data.slots),

  setServiceActive: (token: string, serviceId: number, active: boolean) =>
    request<Service>('PATCH', `/services/${serviceId}`, token, { active }),

  listBookings: (token: string, range?: { from: string; to: string }) =>
    request<{ bookings: Booking[] }>('GET', '/bookings' + (range ? '?' + new URLSearchParams(range).toString() : ''), token).then((data) => data.bookings),

  saveService: (token: string, id: number | null, data: ServiceInput) =>
    request<Service>(id === null ? 'POST' : 'PUT', '/admin/services' + (id === null ? '' : `/${id}`), token, data),
  listStaff: (token: string) => request<{staff: StaffAccount[]}>('GET','/admin/staff',token).then(d => d.staff),
  saveStaff: (token: string, id: number | null, data: StaffInput) =>
    request<StaffAccount>(id === null ? 'POST' : 'PUT','/admin/staff' + (id === null ? '' : `/${id}`),token,data),
  listManagedSlots: (token: string) => request<{slots: ManagedSlot[]}>('GET','/admin/slots',token).then(d => d.slots),
  saveSlot: (token: string,id: number | null,data: SlotInput) =>
    request<ManagedSlot>(id === null ? 'POST' : 'PUT','/admin/slots' + (id === null ? '' : `/${id}`),token,data),
  deleteSlot: (token: string,id: number) => request<void>('DELETE',`/admin/slots/${id}`,token),

  createBooking: (token: string, serviceId: number, slotId: number) =>
    request<Booking>('POST', '/bookings', token, { serviceId, slotId }),

  cancelBooking: (token: string, bookingId: number) => request<Booking>('PATCH', `/bookings/${bookingId}/cancel`, token),

  confirmBooking: (token: string, bookingId: number) =>
    request<Booking>('PATCH', `/bookings/${bookingId}/confirm`, token),

  completeBooking: (token: string, bookingId: number) =>
    request<Booking>('PATCH', `/bookings/${bookingId}/complete`, token),
};
