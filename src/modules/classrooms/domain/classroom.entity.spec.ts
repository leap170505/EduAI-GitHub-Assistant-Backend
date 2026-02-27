import { Classroom } from './classroom.entity';

describe('Classroom Entity', () => {
  describe('Classroom.create()', () => {
    it('should create a classroom with the provided properties', () => {
      const classroom = Classroom.create({
        classCode: 'ABCD-1234',
        name: 'Mathematics',
        description: 'Math class',
      });

      expect(classroom.id).toBeNull();
      expect(classroom.classCode).toBe('ABCD-1234');
      expect(classroom.name).toBe('Mathematics');
      expect(classroom.description).toBe('Math class');
      expect(classroom.createdAt).toBeInstanceOf(Date);
      expect(classroom.updatedAt).toBeInstanceOf(Date);
    });

    it('should create a classroom without a description', () => {
      const classroom = Classroom.create({
        classCode: 'WXYZ-5678',
        name: 'Science',
      });

      expect(classroom.description).toBeUndefined();
    });

    it('should throw when the name is less than 2 characters', () => {
      expect(() =>
        Classroom.create({ classCode: 'ABCD-1234', name: 'A' }),
      ).toThrow('Name too short');
    });

    it('should throw when the name is only whitespace', () => {
      expect(() =>
        Classroom.create({ classCode: 'ABCD-1234', name: ' ' }),
      ).toThrow('Name too short');
    });

    it('should accept a name with exactly 2 characters', () => {
      const classroom = Classroom.create({
        classCode: 'ABCD-1234',
        name: 'CS',
      });
      expect(classroom.name).toBe('CS');
    });
  });

  describe('Classroom.rehydrate()', () => {
    it('should rehydrate a classroom with all provided fields', () => {
      const createdAt = new Date('2024-01-01');
      const updatedAt = new Date('2024-06-01');

      const classroom = Classroom.rehydrate({
        id: 10,
        classCode: 'RRHH-1111',
        name: 'History',
        description: 'History class',
        createdAt,
        updatedAt,
      });

      expect(classroom.id).toBe(10);
      expect(classroom.classCode).toBe('RRHH-1111');
      expect(classroom.name).toBe('History');
      expect(classroom.description).toBe('History class');
      expect(classroom.createdAt).toBe(createdAt);
      expect(classroom.updatedAt).toBe(updatedAt);
    });

    it('should rehydrate without a description', () => {
      const classroom = Classroom.rehydrate({
        id: 1,
        classCode: 'AAAA-BBBB',
        name: 'Physics',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      expect(classroom.description).toBeUndefined();
    });
  });

  describe('rename()', () => {
    let classroom: Classroom;

    beforeEach(() => {
      classroom = Classroom.rehydrate({
        id: 1,
        classCode: 'ABCD-1234',
        name: 'Old Name',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    it('should update the name to a valid new name', () => {
      classroom.rename('New Name');
      expect(classroom.name).toBe('New Name');
    });

    it('should update updatedAt when renamed', () => {
      const before = classroom.updatedAt!.getTime();
      classroom.rename('Another Name');
      expect(classroom.updatedAt!.getTime()).toBeGreaterThanOrEqual(before);
    });

    it('should throw when new name is too short', () => {
      expect(() => classroom.rename('X')).toThrow('Name too short');
    });

    it('should throw when new name is only whitespace', () => {
      expect(() => classroom.rename('  ')).toThrow('Name too short');
    });
  });

  describe('updateDescription()', () => {
    let classroom: Classroom;

    beforeEach(() => {
      classroom = Classroom.rehydrate({
        id: 1,
        classCode: 'ABCD-1234',
        name: 'Test Class',
        description: 'Old description',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    it('should update the description', () => {
      classroom.updateDescription('New description');
      expect(classroom.description).toBe('New description');
    });

    it('should allow clearing the description by setting undefined', () => {
      classroom.updateDescription(undefined);
      expect(classroom.description).toBeUndefined();
    });

    it('should update updatedAt when description is changed', () => {
      const before = classroom.updatedAt!.getTime();
      classroom.updateDescription('Updated');
      expect(classroom.updatedAt!.getTime()).toBeGreaterThanOrEqual(before);
    });
  });
});
