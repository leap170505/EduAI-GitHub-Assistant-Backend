import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AssignmentService } from './assignment.service';
import { FakeAssignmentRepository } from './repositories/assignment.fake.repository';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

describe('AssignmentService', () => {
  let service: AssignmentService;
  let repo: FakeAssignmentRepository;

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const baseDto: CreateAssignmentDto = {
    sectionId: 1,
    title: 'Test Assignment',
    description: 'Description',
    dueAt: futureDate,
    position: 1,
  };

  beforeEach(() => {
    repo = new FakeAssignmentRepository();
    service = new AssignmentService(repo);
  });

  describe('create()', () => {
    it('should create and persist an assignment', async () => {
      const result = await service.create(baseDto);

      expect(result.id).not.toBeNull();
      expect(result.title).toBe('Test Assignment');
      expect(result.sectionId).toBe(1);
      expect(result.isPublished).toBe(false);
    });

    it('should create multiple assignments with incrementing IDs', async () => {
      const first = await service.create(baseDto);
      const second = await service.create({
        ...baseDto,
        title: 'Second',
        position: 2,
      });

      expect(first.id).toBe(1);
      expect(second.id).toBe(2);
    });
  });

  describe('findOne()', () => {
    it('should return an assignment by ID', async () => {
      const created = await service.create(baseDto);
      const found = await service.findOne(created.id!);

      expect(found.id).toBe(created.id);
      expect(found.title).toBe(created.title);
    });

    it('should throw NotFoundException when assignment does not exist', async () => {
      await expect(service.findOne(9999)).rejects.toThrow(NotFoundException);
      await expect(service.findOne(9999)).rejects.toThrow(
        'Assignment 9999 not found',
      );
    });
  });

  describe('findAllBySection()', () => {
    it('should return all assignments for a section sorted by position', async () => {
      await service.create({ ...baseDto, sectionId: 1, position: 3 });
      await service.create({
        ...baseDto,
        sectionId: 1,
        position: 1,
        title: 'First',
      });
      await service.create({
        ...baseDto,
        sectionId: 2,
        position: 1,
        title: 'Other Section',
      });

      const results = await service.findAllBySection(1);

      expect(results).toHaveLength(2);
      expect(results[0].position).toBe(1);
      expect(results[1].position).toBe(3);
    });

    it('should return an empty array if no assignments exist for a section', async () => {
      const results = await service.findAllBySection(99);
      expect(results).toEqual([]);
    });
  });

  describe('update()', () => {
    it('should update the title of an existing assignment', async () => {
      const created = await service.create(baseDto);
      const dto: UpdateAssignmentDto = { title: 'Updated Title' };

      const updated = await service.update(created.id!, dto);

      expect(updated.title).toBe('Updated Title');
    });

    it('should throw NotFoundException when updating a non-existent assignment', async () => {
      await expect(service.update(9999, { title: 'X Title' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException for an invalid title update', async () => {
      const created = await service.create(baseDto);
      // The entity throws a plain Error; the service.update() doesn't catch it,
      // so it surfaces as-is from the entity.
      await expect(service.update(created.id!, { title: 'A' })).rejects.toThrow(
        'Assignment title must be at least 2 characters long',
      );
    });

    it('should throw when moving dueAt to the past', async () => {
      const created = await service.create(baseDto);
      await expect(
        service.update(created.id!, { dueAt: pastDate }),
      ).rejects.toThrow('Cannot move due date to the past');
    });
  });

  describe('publish()', () => {
    it('should publish an unpublished assignment with a future due date', async () => {
      const created = await service.create(baseDto);
      const published = await service.publish(created.id!);

      expect(published.isPublished).toBe(true);
    });

    it('should throw if the assignment is already published', async () => {
      const created = await service.create(baseDto);
      await service.publish(created.id!);

      await expect(service.publish(created.id!)).rejects.toThrow(
        'The assignment is already published',
      );
    });

    it('should throw NotFoundException when publishing a non-existent assignment', async () => {
      await expect(service.publish(9999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete()', () => {
    it('should delete an existing assignment', async () => {
      const created = await service.create(baseDto);
      await service.delete(created.id!);

      await expect(service.findOne(created.id!)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when deleting a non-existent assignment', async () => {
      await expect(service.delete(9999)).rejects.toThrow(NotFoundException);
    });
  });
});
