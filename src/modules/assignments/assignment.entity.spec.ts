import { Assignment } from './assignment.entity';

const FUTURE = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 1 week ahead
const PAST = new Date(Date.now() - 1000 * 60 * 60 * 24); // 1 day ago

function makeAssignment(
  overrides: Partial<{
    id: number;
    sectionId: number;
    title: string;
    description: string;
    dueAt: Date;
    position: number;
    isPublished: boolean;
  }> = {},
): Assignment {
  return Assignment.rehydrate({
    id: 1,
    sectionId: 1,
    title: 'Test Assignment',
    description: 'A description',
    dueAt: FUTURE,
    position: 0,
    isPublished: false,
    ...overrides,
  });
}

describe('Assignment entity', () => {
  // ─── Assignment.create ───────────────────────────────────────────────────────
  describe('Assignment.create', () => {
    it('TC-AE-01: creates a new assignment with id null and isPublished false', () => {
      const a = Assignment.create({
        sectionId: 2,
        title: 'HW1',
        description: 'desc',
        dueAt: FUTURE,
        position: 0,
      });

      expect(a.id).toBeNull();
      expect(a.isPublished).toBe(false);
      expect(a.title).toBe('HW1');
      expect(a.sectionId).toBe(2);
    });
  });

  // ─── Assignment.rehydrate ────────────────────────────────────────────────────
  describe('Assignment.rehydrate', () => {
    it('TC-AE-02: rehydrates an assignment from persistence props', () => {
      const a = makeAssignment({ id: 99, isPublished: true });

      expect(a.id).toBe(99);
      expect(a.isPublished).toBe(true);
    });
  });

  // ─── publish() ───────────────────────────────────────────────────────────────
  describe('publish()', () => {
    it('TC-AE-03: publishes an unpublished assignment with a future due date', () => {
      const a = makeAssignment();
      a.publish();

      expect(a.isPublished).toBe(true);
    });

    it('TC-AE-04: throws if assignment is already published', () => {
      const a = makeAssignment({ isPublished: true });

      expect(() => a.publish()).toThrow('The assignment is already published');
    });

    it('TC-AE-05: throws if due date is in the past', () => {
      const a = makeAssignment({ dueAt: PAST });

      expect(() => a.publish()).toThrow(
        'Cannot publish an assignment past its due date',
      );
    });
  });

  // ─── update() ────────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('TC-AE-06: updates only the title when only title is supplied', () => {
      const a = makeAssignment({ title: 'Old Title' });
      a.update({ title: 'New Title' });

      expect(a.title).toBe('New Title');
    });

    it('TC-AE-07: throws when new title is shorter than 2 characters', () => {
      const a = makeAssignment();

      expect(() => a.update({ title: 'X' })).toThrow(
        'Assignment title must be at least 2 characters long',
      );
    });

    it('TC-AE-08: throws when new title is blank (only whitespace)', () => {
      const a = makeAssignment();

      expect(() => a.update({ title: ' ' })).toThrow(
        'Assignment title must be at least 2 characters long',
      );
    });

    it('TC-AE-09: updates description when supplied', () => {
      const a = makeAssignment({ description: 'Old' });
      a.update({ description: 'New description' });

      expect(a.description).toBe('New description');
    });

    it('TC-AE-10: updates dueAt when new date is in the future', () => {
      const newDue = new Date(Date.now() + 1000 * 60 * 60 * 48);
      const a = makeAssignment();
      a.update({ dueAt: newDue });

      expect(a.dueAt).toEqual(newDue);
    });

    it('TC-AE-11: throws when new dueAt is in the past', () => {
      const a = makeAssignment();

      expect(() => a.update({ dueAt: PAST })).toThrow(
        'Cannot move due date to the past',
      );
    });

    it('TC-AE-12: leaves unchanged fields untouched when only one field is supplied', () => {
      const a = makeAssignment({
        title: 'Same',
        description: 'Keep me',
        dueAt: FUTURE,
      });
      a.update({ description: 'Changed' });

      expect(a.title).toBe('Same');
      expect(a.dueAt).toEqual(FUTURE);
    });

    it('TC-AE-13: no-op when empty props object is supplied', () => {
      const a = makeAssignment({
        title: 'Stay',
        description: 'Same',
        dueAt: FUTURE,
      });
      a.update({});

      expect(a.title).toBe('Stay');
      expect(a.description).toBe('Same');
    });
  });
});
