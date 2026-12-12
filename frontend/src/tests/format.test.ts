import { formatCurrency } from '../utils/format';

describe('formatCurrency', () => {
  it('formats amounts in Indian Rupees (INR)', () => {
    expect(formatCurrency(500)).toBe('₹500.00');
    expect(formatCurrency(100000)).toBe('₹1,00,000.00');
  });
});
