import { Assignment } from './assignment.entity';

describe('Assignment Entity', () => {
  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago

  describe('Assignment.create()', () => {
    it('should create an assignment with isPublished = false', () => {
      const assignment = Assignment.create({
        sectionId: 1,
        title: 'Test Assignment',
        description: 'A description',
        dueAt: futureDate,
        position: 1,
      });

      expect(assignment.id).toBeNull();
      expect(assignment.sectionId).toBe(1);
      expect(assignment.title).toBe('Test Assignment');
      expect(assignment.description).toBe('A description');
      expect(assignment.dueAt).toBe(futureDate);
      expect(assignment.position).toBe(1);
      expect(assignment.isPublished).toBe(false);
    });
  });

  describe('Assignment.rehydrate()', () => {
    it('should rehydrate an assignment with all provided fields', () => {
      const assignment = Assignment.rehydrate({
        id: 42,
        sectionId: 2,
        title: 'Rehydrated',
        description: 'desc',
        dueAt: futureDate,
        position: 3,
        isPublished: true,
      });

      expect(assignment.id).toBe(42);
      expect(assignment.sectionId).toBe(2);
      expect(assignment.title).toBe('Rehydrated');
      expect(assignment.isPublished).toBe(true);
      expect(assignment.position).toBe(3);
    });
  });

  describe('publish()', () => {
    it('should set isPublished to true when conditions are met', () => {
      const assignment = Assignment.create({
        sectionId: 1,
        title: 'Publish Me',
        description: '',
        dueAt: futureDate,
        position: 1,
      });

      assignment.publish();

      expect(assignment.isPublished).toBe(true);
    });

    it('should throw if the assignment is already published', () => {
      const assignment = Assignment.rehydrate({
        id: 1,
        sectionId: 1,
        title: 'Already Published',
        description: '',
        dueAt: futureDate,
        position: 1,
        isPublished: true,
      });

      expect(() => assignment.publish()).toThrow(
        'The assignment is already published',
      );
    });

    it('should throw if the due date is in the past', () => {
      const assignment = Assignment.rehydrate({
        id: 1,
        sectionId: 1,
        title: 'Past Due',
        description: '',
        dueAt: pastDate,
        position: 1,
        isPublished: false,
      });

      expect(() => assignment.publish()).toThrow(
        'Cannot publish an assignment past its due date',
      );
    });
  });

  describe('update()', () => {
    let assignment: Assignment;

    beforeEach(() => {
      assignment = Assignment.rehydrate({
        id: 1,
        sectionId: 1,
        title: 'Original Title',
        description: 'Original Description',
        dueAt: futureDate,
        position: 1,
        isPublished: false,
      });
    });

    it('should update the title when a valid title is provided', () => {
      assignment.update({ title: 'New Title' });
      expect(assignment.title).toBe('New Title');
    });

    it('should throw when title is less than 2 characters', () => {
      expect(() => assignment.update({ title: 'X' })).toThrow(
        'Assignment title must be at least 2 characters long',
      );
    });

    it('should throw when title is only whitespace (< 2 effective chars)', () => {
      expect(() => assignment.update({ title: ' ' })).toThrow(
        'Assignment title must be at least 2 characters long',
      );
    });

    it('should update the description', () => {
      assignment.update({ description: 'New Description' });
      expect(assignment.description).toBe('New Description');
    });

    it('should update dueAt when a future date is provided', () => {
      const newFutureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      assignment.update({ dueAt: newFutureDate });
      expect(assignment.dueAt).toBe(newFutureDate);
    });

    it('should throw when dueAt is in the past', () => {
      expect(() => assignment.update({ dueAt: pastDate })).toThrow(
        'Cannot move due date to the past',
      );
    });

    it('should not change any field when no props are passed', () => {
      const originalTitle = assignment.title;
      const originalDesc = assignment.description;
      const originalDueAt = assignment.dueAt;

      assignment.update({});

      expect(assignment.title).toBe(originalTitle);
      expect(assignment.description).toBe(originalDesc);
      expect(assignment.dueAt).toBe(originalDueAt);
    });

    it('should update multiple fields at once', () => {
      const newDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
      assignment.update({
        title: 'Multi Update',
        description: 'Updated Desc',
        dueAt: newDate,
      });

      expect(assignment.title).toBe('Multi Update');
      expect(assignment.description).toBe('Updated Desc');
      expect(assignment.dueAt).toBe(newDate);
    });
  });
});
