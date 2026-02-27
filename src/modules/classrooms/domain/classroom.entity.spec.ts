import { Classroom } from './classroom.entity';

function makeClassroom(
  overrides: Partial<{
    id: number;
    classCode: string;
    name: string;
    description?: string;
  }> = {},
): Classroom {
  return Classroom.rehydrate({
    id: 1,
    classCode: 'ABCD-1234',
    name: 'Flutter 101',
    description: 'Intro Flutter',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe('Classroom entity', () => {
  // ─── Classroom.create ────────────────────────────────────────────────────────
  describe('Classroom.create', () => {
    it('TC-CE-01: creates a classroom with id null and all provided props', () => {
      const c = Classroom.create({
        classCode: 'AAAA-BBBB',
        name: 'My Class',
        description: 'A great class',
      });

      expect(c.id).toBeNull();
      expect(c.classCode).toBe('AAAA-BBBB');
      expect(c.name).toBe('My Class');
      expect(c.description).toBe('A great class');
    });

    it('TC-CE-02: creates a classroom without optional description', () => {
      const c = Classroom.create({
        classCode: 'ZZZZ-9999',
        name: 'No Desc Class',
      });

      expect(c.description).toBeUndefined();
    });

    it('TC-CE-03: throws when name is shorter than 2 characters', () => {
      expect(() =>
        Classroom.create({ classCode: 'ABCD-1234', name: 'X' }),
      ).toThrow('Name too short');
    });

    it('TC-CE-04: throws when name is empty string', () => {
      expect(() =>
        Classroom.create({ classCode: 'ABCD-1234', name: '' }),
      ).toThrow('Name too short');
    });

    it('TC-CE-05: throws when name is only whitespace', () => {
      expect(() =>
        Classroom.create({ classCode: 'ABCD-1234', name: '  ' }),
      ).toThrow('Name too short');
    });

    it('TC-CE-06: sets createdAt and updatedAt on creation', () => {
      const before = Date.now();
      const c = Classroom.create({ classCode: 'AAAA-1111', name: 'Timed' });
      const after = Date.now();

      expect(c.createdAt!.getTime()).toBeGreaterThanOrEqual(before);
      expect(c.createdAt!.getTime()).toBeLessThanOrEqual(after);
      expect(c.updatedAt!.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  // ─── Classroom.rehydrate ─────────────────────────────────────────────────────
  describe('Classroom.rehydrate', () => {
    it('TC-CE-07: rehydrates a classroom preserving all properties', () => {
      const now = new Date();
      const c = Classroom.rehydrate({
        id: 42,
        classCode: 'CODE-5678',
        name: 'Rehydrated',
        description: 'From DB',
        createdAt: now,
        updatedAt: now,
      });

      expect(c.id).toBe(42);
      expect(c.classCode).toBe('CODE-5678');
      expect(c.name).toBe('Rehydrated');
      expect(c.description).toBe('From DB');
    });
  });

  // ─── rename() ───────────────────────────────────────────────────────────────
  describe('rename()', () => {
    it('TC-CE-08: renames the classroom with a valid new name', () => {
      const c = makeClassroom({ name: 'Old Name' });
      c.rename('New Name');

      expect(c.name).toBe('New Name');
    });

    it('TC-CE-09: updates updatedAt when renaming', () => {
      const c = makeClassroom();
      const before = Date.now();
      c.rename('New Name');
      const after = Date.now();

      expect(c.updatedAt!.getTime()).toBeGreaterThanOrEqual(before);
      expect(c.updatedAt!.getTime()).toBeLessThanOrEqual(after);
    });

    it('TC-CE-10: throws when new name is shorter than 2 characters', () => {
      const c = makeClassroom();

      expect(() => c.rename('X')).toThrow('Name too short');
    });

    it('TC-CE-11: throws when new name is only whitespace', () => {
      const c = makeClassroom();

      expect(() => c.rename('  ')).toThrow('Name too short');
    });
  });

  // ─── updateDescription() ────────────────────────────────────────────────────
  describe('updateDescription()', () => {
    it('TC-CE-12: updates description to a new string', () => {
      const c = makeClassroom({ description: 'Old' });
      c.updateDescription('New description');

      expect(c.description).toBe('New description');
    });

    it('TC-CE-13: sets description to undefined when called with no argument', () => {
      const c = makeClassroom({ description: 'Existing' });
      c.updateDescription(undefined);

      expect(c.description).toBeUndefined();
    });

    it('TC-CE-14: updates updatedAt when description changes', () => {
      const c = makeClassroom();
      const before = Date.now();
      c.updateDescription('Changed');
      const after = Date.now();

      expect(c.updatedAt!.getTime()).toBeGreaterThanOrEqual(before);
      expect(c.updatedAt!.getTime()).toBeLessThanOrEqual(after);
    });
  });
});
