import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ClassroomService } from './classroom.service';
import { FakeClassroomRepository } from '../infrastructure/classroom.fake.repository';
import { FakeClassroomMemberRepository } from '../infrastructure/classroom-member.fake.repository';
import { Role } from '../domain/role.enum';

describe('ClassroomService', () => {
  let service: ClassroomService;
  let repo: FakeClassroomRepository;
  let memberRepo: FakeClassroomMemberRepository;

  // userId=1 is treated as admin by the FakeClassroomMemberRepository
  const ADMIN_USER_ID = 1;
  const STUDENT_USER_ID = 2;
  const ANOTHER_USER_ID = 3;

  beforeEach(() => {
    repo = new FakeClassroomRepository();
    memberRepo = new FakeClassroomMemberRepository();
    service = new ClassroomService(repo, memberRepo);
  });

  // ──────────────────────────────────────────────────────────────
  // create()
  // ──────────────────────────────────────────────────────────────
  describe('create()', () => {
    it('should create a classroom and return it with an assigned ID', async () => {
      const classroom = await service.create(
        { name: 'Math 101' },
        ADMIN_USER_ID,
      );

      expect(classroom.id).not.toBeNull();
      expect(classroom.name).toBe('Math 101');
      expect(classroom.classCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    });

    it('should generate a class code in XXXX-XXXX format', async () => {
      const classroom = await service.create(
        { name: 'Science' },
        ADMIN_USER_ID,
      );
      expect(classroom.classCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    });

    it('should create a classroom with a description', async () => {
      const classroom = await service.create(
        { name: 'History', description: 'World history course' },
        ADMIN_USER_ID,
      );

      expect(classroom.description).toBe('World history course');
    });
  });

  // ──────────────────────────────────────────────────────────────
  // findOne()
  // ──────────────────────────────────────────────────────────────
  describe('findOne()', () => {
    it('should return a classroom by ID', async () => {
      const created = await service.create({ name: 'English' }, ADMIN_USER_ID);
      const found = await service.findOne(created.id!);

      expect(found.id).toBe(created.id);
      expect(found.name).toBe('English');
    });

    it('should throw NotFoundException for a non-existent classroom', async () => {
      await expect(service.findOne(9999)).rejects.toThrow(NotFoundException);
      await expect(service.findOne(9999)).rejects.toThrow(
        'Classroom not found',
      );
    });
  });

  // ──────────────────────────────────────────────────────────────
  // findByClassCode()
  // ──────────────────────────────────────────────────────────────
  describe('findByClassCode()', () => {
    it('should return a classroom by class code', async () => {
      const created = await service.create({ name: 'Art' }, ADMIN_USER_ID);
      const found = await service.findByClassCode(created.classCode);

      expect(found.id).toBe(created.id);
      expect(found.classCode).toBe(created.classCode);
    });

    it('should throw NotFoundException for an unknown class code', async () => {
      await expect(service.findByClassCode('ZZZZ-ZZZZ')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────
  // findAll()
  // ──────────────────────────────────────────────────────────────
  describe('findAll()', () => {
    it('should return all classrooms for a user', async () => {
      await service.create({ name: 'Math' }, ADMIN_USER_ID);
      await service.create({ name: 'Science' }, ADMIN_USER_ID);

      const results = await service.findAll(ADMIN_USER_ID);

      expect(results).toHaveLength(2);
    });

    it('should return an empty array when no classrooms exist', async () => {
      const results = await service.findAll(ADMIN_USER_ID);
      expect(results).toEqual([]);
    });
  });

  // ──────────────────────────────────────────────────────────────
  // update()
  // ──────────────────────────────────────────────────────────────
  describe('update()', () => {
    it('should update the classroom name', async () => {
      const created = await service.create({ name: 'Old Name' }, ADMIN_USER_ID);
      const updated = await service.update(created.id!, { name: 'New Name' });

      expect(updated.name).toBe('New Name');
    });

    it('should update the classroom description', async () => {
      const created = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      const updated = await service.update(created.id!, {
        description: 'Updated desc',
      });

      expect(updated.description).toBe('Updated desc');
    });

    it('should throw NotFoundException when updating a non-existent classroom', async () => {
      await expect(service.update(9999, { name: 'Whatever' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────
  // delete()
  // ──────────────────────────────────────────────────────────────
  describe('delete()', () => {
    it('should delete an existing classroom', async () => {
      const created = await service.create(
        { name: 'To Delete' },
        ADMIN_USER_ID,
      );
      await service.delete(created.id!);

      await expect(service.findOne(created.id!)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when deleting a non-existent classroom', async () => {
      await expect(service.delete(9999)).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────
  // addMember()
  // ──────────────────────────────────────────────────────────────
  describe('addMember()', () => {
    it('should add a member as admin of the classroom', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );

      const member = await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      expect(member.userId).toBe(STUDENT_USER_ID);
      expect(member.role).toBe(Role.STUDENT);
    });

    it('should throw ForbiddenException when a non-admin tries to add a member', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );

      await expect(
        service.addMember(
          classroom.id!,
          STUDENT_USER_ID, // not admin (userId !== 1 and no ADMIN role in memberRepo)
          { userId: ANOTHER_USER_ID, role: Role.STUDENT },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when user is already a member', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.addMember(classroom.id!, ADMIN_USER_ID, {
          userId: STUDENT_USER_ID,
          role: Role.STUDENT,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException when classroom does not exist', async () => {
      await expect(
        service.addMember(9999, ADMIN_USER_ID, {
          userId: STUDENT_USER_ID,
          role: Role.STUDENT,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────
  // removeMember()
  // ──────────────────────────────────────────────────────────────
  describe('removeMember()', () => {
    it('should remove a member from the classroom', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      await service.removeMember(classroom.id!, ADMIN_USER_ID, STUDENT_USER_ID);

      await expect(
        service.getMember(classroom.id!, STUDENT_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when a non-admin tries to remove a member', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.removeMember(classroom.id!, STUDENT_USER_ID, ANOTHER_USER_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when admin tries to remove themselves', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );

      await expect(
        service.removeMember(classroom.id!, ADMIN_USER_ID, ADMIN_USER_ID),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException when target member does not exist', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );

      await expect(
        service.removeMember(classroom.id!, ADMIN_USER_ID, STUDENT_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────
  // changeMemberRole()
  // ──────────────────────────────────────────────────────────────
  describe('changeMemberRole()', () => {
    it('should change a member role', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      const updated = await service.changeMemberRole(
        classroom.id!,
        ADMIN_USER_ID,
        STUDENT_USER_ID,
        Role.ADMIN,
      );

      expect(updated.role).toBe(Role.ADMIN);
    });

    it('should throw ForbiddenException when a non-admin requests a role change', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.changeMemberRole(
          classroom.id!,
          STUDENT_USER_ID,
          ANOTHER_USER_ID,
          Role.ADMIN,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when the member already has the target role', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      await expect(
        service.changeMemberRole(
          classroom.id!,
          ADMIN_USER_ID,
          STUDENT_USER_ID,
          Role.STUDENT, // same role
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException when member does not exist', async () => {
      const classroom = await service.create(
        { name: 'Classroom' },
        ADMIN_USER_ID,
      );

      await expect(
        service.changeMemberRole(
          classroom.id!,
          ADMIN_USER_ID,
          9999,
          Role.STUDENT,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────
  // listMembers()
  // ──────────────────────────────────────────────────────────────
  describe('listMembers()', () => {
    it('should return an empty list for a classroom with no explicit members', async () => {
      const classroom = await service.create(
        { name: 'Empty Class' },
        ADMIN_USER_ID,
      );
      const members = await service.listMembers(classroom.id!);

      expect(members).toEqual([]);
    });

    it('should return all members of a classroom', async () => {
      const classroom = await service.create({ name: 'Class' }, ADMIN_USER_ID);
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: ANOTHER_USER_ID,
        role: Role.STUDENT,
      });

      const members = await service.listMembers(classroom.id!);

      expect(members).toHaveLength(2);
    });

    it('should throw NotFoundException for a non-existent classroom', async () => {
      await expect(service.listMembers(9999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────
  // getMember()
  // ──────────────────────────────────────────────────────────────
  describe('getMember()', () => {
    it('should return a specific member', async () => {
      const classroom = await service.create({ name: 'Class' }, ADMIN_USER_ID);
      await service.addMember(classroom.id!, ADMIN_USER_ID, {
        userId: STUDENT_USER_ID,
        role: Role.STUDENT,
      });

      const member = await service.getMember(classroom.id!, STUDENT_USER_ID);

      expect(member.userId).toBe(STUDENT_USER_ID);
      expect(member.role).toBe(Role.STUDENT);
    });

    it('should throw NotFoundException when member is not in the classroom', async () => {
      const classroom = await service.create({ name: 'Class' }, ADMIN_USER_ID);

      await expect(service.getMember(classroom.id!, 9999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
