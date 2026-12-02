import { canTransition, isFinal } from '../../src/domain/bookingStatus';
import { BookingStatus } from '../../src/domain/types';

describe('BR3 - booking status transitions', () => {
  const allowed: [BookingStatus, BookingStatus][] = [
    ['PENDING', 'CONFIRMED'],
    ['PENDING', 'CANCELLED'],
    ['CONFIRMED', 'COMPLETED'],
    ['CONFIRMED', 'CANCELLED'],
  ];

  const forbidden: [BookingStatus, BookingStatus][] = [
    ['PENDING', 'COMPLETED'],
    ['CONFIRMED', 'PENDING'],
    ['CANCELLED', 'CONFIRMED'],
    ['CANCELLED', 'PENDING'],
    ['COMPLETED', 'CANCELLED'],
    ['COMPLETED', 'CONFIRMED'],
  ];

  it.each(allowed)('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each(forbidden)('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('treats COMPLETED and CANCELLED as final states', () => {
    expect(isFinal('COMPLETED')).toBe(true);
    expect(isFinal('CANCELLED')).toBe(true);
    expect(isFinal('PENDING')).toBe(false);
    expect(isFinal('CONFIRMED')).toBe(false);
  });
});
