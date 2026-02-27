import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ClassroomService } from './classroom.service';
import { FakeClassroomRepository } from '../infrastructure/classroom.fake.repository';
import { FakeClassroomMemberRepository } from '../infrastructure/classroom-member.fake.repository';
import { Role } from '../domain/role.enum';

// userId 1 is treated as admin by FakeClassroomMemberRepository.isAdmin()
const ADMIN_ID = 1;
const STUDENT_ID = 2;
const OTHER_ID = 3;

function makeService() {
  const repo = new FakeClassroomRepository();
  const memberRepo = new FakeClassroomMemberRepository();
  const service = new ClassroomService(repo as any, memberRepo as any);
  return { service, repo, memberRepo };
}

async function seedClassroom(service: ClassroomService, adminId = ADMIN_ID) {
  return service.create({ name: 'Flutter 101', description: 'Intro' }, adminId);
}

describe('ClassroomService', () => {
  // ─── create ──────────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('TC-CS-01: creates a classroom with a generated classCode', async () => {
      const { service } = makeService();
      const c = await seedClassroom(service);

      expect(c.id).toBeDefined();
      expect(c.classCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    });

    it('TC-CS-02: stores the correct name and description', async () => {
      const { service } = makeService();
      const c = await service.create(
        { name: 'My Class', description: 'Cool desc' },
        ADMIN_ID,
      );

      expect(c.name).toBe('My Class');
      expect(c.description).toBe('Cool desc');
    });

    it('TC-CS-03: each classroom gets a unique id', async () => {
      const { service } = makeService();
      const c1 = await seedClassroom(service);
      const c2 = await seedClassroom(service);

      expect(c1.id).not.toBe(c2.id);
    });
  });

  // ─── findOne ─────────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('TC-CS-04: returns the classroom when it exists', async () => {
      const { service } = makeService();
      const created = await seedClassroom(service);
      const found = await service.findOne(created.id!);

      expect(found.id).toBe(created.id);
    });

    it('TC-CS-05: throws NotFoundException when classroom does not exist', async () => {
      const { service } = makeService();

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findByClassCode ─────────────────────────────────────────────────────────
  describe('findByClassCode()', () => {
    it('TC-CS-06: returns the classroom matching the class code', async () => {
      const { service } = makeService();
      const created = await seedClassroom(service);
      const found = await service.findByClassCode(created.classCode);

      expect(found.id).toBe(created.id);
    });

    it('TC-CS-07: throws NotFoundException for an unknown class code', async () => {
      const { service } = makeService();

      await expect(service.findByClassCode('XXXX-XXXX')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── findAll ─────────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('TC-CS-08: returns all classrooms for a user', async () => {
      const { service } = makeService();
      await seedClassroom(service);
      await seedClassroom(service);

      const all = await service.findAll(ADMIN_ID);
      expect(all.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ─── update ──────────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('TC-CS-09: updates the classroom name', async () => {
      const { service } = makeService();
      const created = await seedClassroom(service);
      const updated = await service.update(created.id!, {
        name: 'Advanced Flutter',
      });

      expect(updated.name).toBe('Advanced Flutter');
    });

    it('TC-CS-10: updates the classroom description', async () => {
      const { service } = makeService();
      const created = await seedClassroom(service);
      const updated = await service.update(created.id!, {
        description: 'New desc',
      });

      expect(updated.description).toBe('New desc');
    });

    it('TC-CS-11: throws NotFoundException when updating a non-existent classroom', async () => {
      const { service } = makeService();

      await expect(
        service.update(999, { name: 'X Classroom' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── delete ──────────────────────────────────────────────────────────────────
  describe('delete()', () => {
    it('TC-CS-12: deletes an existing classroom without error', async () => {
      const { service } = makeService();
      const created = await seedClassroom(service);
      await expect(service.delete(created.id!)).resolves.toBeUndefined();
    });

    it('TC-CS-13: throws NotFoundException when deleting a non-existent classroom', async () => {
      const { service } = makeService();

      await expect(service.delete(999)).rejects.toThrow(NotFoundException);
    });

    it('TC-CS-14: classroom is no longer findable after deletion', async () => {
      const { service } = makeService();
      const created = await seedClassroom(service);
      await service.delete(created.id!);

      await expect(service.findOne(created.id!)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── addMember ───────────────────────────────────────────────────────────────
  describe('addMember()', () => {
    it('TC-CS-15: admin adds a student member successfully', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      const member = await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      expect(member.userId).toBe(STUDENT_ID);
      expect(member.role).toBe(Role.STUDENT);
    });

    it('TC-CS-16: throws ForbiddenException when non-admin attempts to add a member', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      await expect(
        service.addMember(
          classroom.id!,
          STUDENT_ID, // not admin
          { userId: OTHER_ID, role: Role.STUDENT },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('TC-CS-17: throws ConflictException when user is already a member', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.addMember(classroom.id!, ADMIN_ID, {
          userId: STUDENT_ID,
          role: Role.STUDENT,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('TC-CS-18: throws NotFoundException when classroom does not exist', async () => {
      const { service } = makeService();

      await expect(
        service.addMember(999, ADMIN_ID, {
          userId: STUDENT_ID,
          role: Role.STUDENT,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── removeMember ────────────────────────────────────────────────────────────
  describe('removeMember()', () => {
    it('TC-CS-19: admin removes an existing member successfully', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.removeMember(classroom.id!, ADMIN_ID, STUDENT_ID),
      ).resolves.toBeUndefined();
    });

    it('TC-CS-20: throws ForbiddenException when non-admin tries to remove a member', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.removeMember(classroom.id!, STUDENT_ID, OTHER_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('TC-CS-21: throws ConflictException when admin tries to remove themselves', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      await expect(
        service.removeMember(classroom.id!, ADMIN_ID, ADMIN_ID),
      ).rejects.toThrow(ConflictException);
    });

    it('TC-CS-22: throws NotFoundException when the member to remove does not exist', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      await expect(
        service.removeMember(classroom.id!, ADMIN_ID, 999),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── changeMemberRole ────────────────────────────────────────────────────────
  describe('changeMemberRole()', () => {
    it('TC-CS-23: admin changes a member role successfully', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      const updated = await service.changeMemberRole(
        classroom.id!,
        ADMIN_ID,
        STUDENT_ID,
        Role.ADMIN,
      );

      expect(updated.role).toBe(Role.ADMIN);
    });

    it('TC-CS-24: throws ForbiddenException when non-admin tries to change role', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.changeMemberRole(
          classroom.id!,
          STUDENT_ID,
          OTHER_ID,
          Role.ADMIN,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('TC-CS-25: throws NotFoundException when the target member does not exist', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      await expect(
        service.changeMemberRole(classroom.id!, ADMIN_ID, 999, Role.STUDENT),
      ).rejects.toThrow(NotFoundException);
    });

    it('TC-CS-26: throws ConflictException when the member already has the requested role', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.changeMemberRole(
          classroom.id!,
          ADMIN_ID,
          STUDENT_ID,
          Role.STUDENT,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── listMembers ─────────────────────────────────────────────────────────────
  describe('listMembers()', () => {
    it('TC-CS-27: returns all members in a classroom', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: OTHER_ID,
        role: Role.ADMIN,
      });

      const members = await service.listMembers(classroom.id!);
      expect(members).toHaveLength(2);
    });

    it('TC-CS-28: returns empty array when classroom has no members', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      const members = await service.listMembers(classroom.id!);
      expect(members).toEqual([]);
    });

    it('TC-CS-29: throws NotFoundException when classroom does not exist', async () => {
      const { service } = makeService();

      await expect(service.listMembers(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── getMember ───────────────────────────────────────────────────────────────
  describe('getMember()', () => {
    it('TC-CS-30: returns the correct member by userId', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);
      await service.addMember(classroom.id!, ADMIN_ID, {
        userId: STUDENT_ID,
        role: Role.STUDENT,
      });

      const member = await service.getMember(classroom.id!, STUDENT_ID);
      expect(member.userId).toBe(STUDENT_ID);
    });

    it('TC-CS-31: throws NotFoundException when member does not exist in classroom', async () => {
      const { service } = makeService();
      const classroom = await seedClassroom(service);

      await expect(service.getMember(classroom.id!, 999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
