import { describe, expect, it } from 'vitest';
import { calculateEstimatedRegistrationRevenue, REGISTRATION_FEE } from '@/lib/my-city-rozgar';

describe('My City Rozgar registration estimate', () => {
  it('estimates ₹100 for each submitted application', () => {
    expect(REGISTRATION_FEE).toBe(100);
    expect(calculateEstimatedRegistrationRevenue(3)).toBe(300);
  });

  it('returns zero when there are no applications', () => {
    expect(calculateEstimatedRegistrationRevenue(0)).toBe(0);
  });
});