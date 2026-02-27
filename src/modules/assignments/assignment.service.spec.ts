import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AssignmentService } from './assignment.service';
import { FakeAssignmentRepository } from './repositories/assignment.fake.repository';
import { Assignment } from './assignment.entity';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

const FUTURE = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
const PAST = new Date(Date.now() - 1000 * 60 * 60 * 24);

function makeService() {
  const repo = new FakeAssignmentRepository();
  const service = new AssignmentService(repo as any);
  return { service, repo };
}

function validCreateDto(
  overrides: Partial<CreateAssignmentDto> = {},
): CreateAssignmentDto {
  return {
    sectionId: 1,
    title: 'Homework 1',
    description: 'Do exercises',
    dueAt: FUTURE,
    position: 0,
    ...overrides,
  } as CreateAssignmentDto;
}

describe('AssignmentService', () => {
  // ─── create ──────────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('TC-AS-01: creates and returns an assignment with an assigned id', async () => {
      const { service } = makeService();
      const result = await service.create(validCreateDto());

      expect(result.id).toBeDefined();
      expect(result.id).not.toBeNull();
      expect(result.title).toBe('Homework 1');
      expect(result.isPublished).toBe(false);
    });

    it('TC-AS-02: stores consecutive ids for multiple created assignments', async () => {
      const { service } = makeService();
      const a1 = await service.create(validCreateDto({ title: 'HW1' }));
      const a2 = await service.create(validCreateDto({ title: 'HW2' }));

      expect(a1.id).toBe(1);
      expect(a2.id).toBe(2);
    });

    it('TC-AS-03: throws BadRequestException when entity creation fails', async () => {
      const { service } = makeService();
      const dto = validCreateDto();
      // Replace static method, restore in finally
      const original = Assignment.create;
      Assignment.create = () => {
        throw new Error('Simulated entity error');
      };

      let caught: unknown;
      try {
        await service.create(dto);
      } catch (e) {
        caught = e;
      } finally {
        Assignment.create = original;
      }

      expect(caught).toBeInstanceOf(BadRequestException);
    });
  });

  // ─── findOne ─────────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('TC-AS-04: returns the assignment when it exists', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());
      const found = await service.findOne(created.id!);

      expect(found.id).toBe(created.id);
      expect(found.title).toBe(created.title);
    });

    it('TC-AS-05: throws NotFoundException when assignment does not exist', async () => {
      const { service } = makeService();

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findAllBySection ────────────────────────────────────────────────────────
  describe('findAllBySection()', () => {
    it('TC-AS-06: returns all assignments belonging to a section', async () => {
      const { service } = makeService();
      await service.create(
        validCreateDto({ sectionId: 1, title: 'HW1', position: 0 }),
      );
      await service.create(
        validCreateDto({ sectionId: 1, title: 'HW2', position: 1 }),
      );
      await service.create(
        validCreateDto({ sectionId: 2, title: 'Other', position: 0 }),
      );

      const results = await service.findAllBySection(1);
      expect(results).toHaveLength(2);
    });

    it('TC-AS-07: returns empty array when no assignments exist for section', async () => {
      const { service } = makeService();
      const results = await service.findAllBySection(99);

      expect(results).toEqual([]);
    });

    it('TC-AS-08: returns assignments sorted by position ascending', async () => {
      const { service } = makeService();
      await service.create(
        validCreateDto({ sectionId: 1, title: 'HW2', position: 2 }),
      );
      await service.create(
        validCreateDto({ sectionId: 1, title: 'HW0', position: 0 }),
      );
      await service.create(
        validCreateDto({ sectionId: 1, title: 'HW1', position: 1 }),
      );

      const results = await service.findAllBySection(1);
      expect(results.map((a) => a.position)).toEqual([0, 1, 2]);
    });
  });

  // ─── update ──────────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('TC-AS-09: updates title and returns the updated assignment', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto({ title: 'Old' }));
      const updated = await service.update(created.id!, {
        title: 'New',
      } as UpdateAssignmentDto);

      expect(updated.title).toBe('New');
    });

    it('TC-AS-10: updates description independently', async () => {
      const { service } = makeService();
      const created = await service.create(
        validCreateDto({ description: 'Old desc' }),
      );
      const updated = await service.update(created.id!, {
        description: 'New desc',
      } as UpdateAssignmentDto);

      expect(updated.description).toBe('New desc');
    });

    it('TC-AS-11: throws NotFoundException when updating a non-existent assignment', async () => {
      const { service } = makeService();

      await expect(
        service.update(999, { title: 'X' } as UpdateAssignmentDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('TC-AS-12: throws an error when new title is too short', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());

      await expect(
        service.update(created.id!, { title: 'X' } as UpdateAssignmentDto),
      ).rejects.toThrow('Assignment title must be at least 2 characters long');
    });

    it('TC-AS-13: throws an error when new dueAt is in the past', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());

      await expect(
        service.update(created.id!, { dueAt: PAST } as UpdateAssignmentDto),
      ).rejects.toThrow('Cannot move due date to the past');
    });
  });

  // ─── publish ─────────────────────────────────────────────────────────────────
  describe('publish()', () => {
    it('TC-AS-14: publishes an unpublished assignment with future due date', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());
      const published = await service.publish(created.id!);

      expect(published.isPublished).toBe(true);
    });

    it('TC-AS-15: throws NotFoundException when publishing non-existent assignment', async () => {
      const { service } = makeService();

      await expect(service.publish(999)).rejects.toThrow(NotFoundException);
    });

    it('TC-AS-16: throws an error when assignment is already published', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());
      await service.publish(created.id!);

      await expect(service.publish(created.id!)).rejects.toThrow(
        'The assignment is already published',
      );
    });

    it('TC-AS-17: throws an error when due date has passed', async () => {
      const { service, repo } = makeService();
      // Directly insert an assignment with a past due date through the repo
      const assignment = Assignment.rehydrate({
        id: 1,
        sectionId: 1,
        title: 'Past Assignment',
        description: '',
        dueAt: PAST,
        position: 0,
        isPublished: false,
      });
      await (repo as any).items.push(assignment);

      await expect(service.publish(1)).rejects.toThrow(
        'Cannot publish an assignment past its due date',
      );
    });
  });

  // ─── delete ──────────────────────────────────────────────────────────────────
  describe('delete()', () => {
    it('TC-AS-18: deletes an existing assignment without error', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());
      await expect(service.delete(created.id!)).resolves.toBeUndefined();
    });

    it('TC-AS-19: throws NotFoundException when deleting a non-existent assignment', async () => {
      const { service } = makeService();

      await expect(service.delete(999)).rejects.toThrow(NotFoundException);
    });

    it('TC-AS-20: assignment is no longer findable after deletion', async () => {
      const { service } = makeService();
      const created = await service.create(validCreateDto());
      await service.delete(created.id!);

      await expect(service.findOne(created.id!)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
