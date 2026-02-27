import { IsFutureDate } from './is-future-date.validator';

describe('IsFutureDate validator', () => {
  let validator: IsFutureDate;

  beforeEach(() => {
    validator = new IsFutureDate();
  });

  // ─── validate() ─────────────────────────────────────────────────────────────
  describe('validate()', () => {
    it('TC-FD-01: returns true for a date 1 week in the future', () => {
      const future = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
      expect(validator.validate(future)).toBe(true);
    });

    it('TC-FD-02: returns true for a future ISO date string', () => {
      const future = new Date(Date.now() + 1000 * 60 * 60).toISOString();
      expect(validator.validate(future)).toBe(true);
    });

    it('TC-FD-03: returns false for a date 1 day in the past', () => {
      const past = new Date(Date.now() - 1000 * 60 * 60 * 24);
      expect(validator.validate(past)).toBe(false);
    });

    it('TC-FD-04: returns false for a past ISO date string', () => {
      const past = new Date(Date.now() - 1000 * 60 * 60).toISOString();
      expect(validator.validate(past)).toBe(false);
    });

    it('TC-FD-05: returns false for an invalid date string', () => {
      // new Date('invalid') produces NaN which is not > anything
      expect(validator.validate('not-a-date')).toBe(false);
    });

    it('TC-FD-06: returns false for null', () => {
      expect(validator.validate(null)).toBe(false);
    });

    it('TC-FD-07: returns false for undefined', () => {
      expect(validator.validate(undefined)).toBe(false);
    });
  });

  // ─── defaultMessage() ───────────────────────────────────────────────────────
  describe('defaultMessage()', () => {
    it('TC-FD-08: returns the expected error message string', () => {
      expect(validator.defaultMessage()).toBe('Date must be in the future');
    });
  });
});
