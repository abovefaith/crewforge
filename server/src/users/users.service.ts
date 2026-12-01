import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { hashPassword } from '../auth/password.js';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto, UpdateUserDto, User } from './user.dto.js';

const select = { id: true, email: true, name: true, role: true, createdAt: true } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<User[]> {
    return this.prisma.user.findMany({ select, orderBy: { id: 'asc' } });
  }

  findOne(id: number): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({ where: { id }, select });
  }

  async create({ password, ...fields }: CreateUserDto): Promise<User> {
    return this.prisma.user.create({
      data: { ...fields, passwordHash: await hashPassword(password) },
      select,
    });
  }

  async update(id: number, { password, ...fields }: UpdateUserDto): Promise<User> {
    const passwordHash = password === undefined ? undefined : await hashPassword(password);
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id } });
      if (user.role === Role.ADMIN && fields.role && fields.role !== Role.ADMIN) {
        await this.assertAnotherAdmin(tx, id);
      }
      return tx.user.update({
        where: { id },
        data: {
          ...fields,
          ...(passwordHash && { passwordHash, tokenVersion: { increment: 1 } }),
        },
        select,
      });
    });
  }

  async remove(id: number, currentUserId: number): Promise<void> {
    if (id === currentUserId) {
      throw new BadRequestException('You cannot delete your own account.');
    }
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id } });
      if (user.role === Role.ADMIN) await this.assertAnotherAdmin(tx, id);
      await tx.user.delete({ where: { id } });
    });
  }

  /** Nobody may remove or demote the last admin, or user management would be locked. */
  private async assertAnotherAdmin(
    tx: Pick<PrismaService, 'user'>,
    exceptId: number,
  ): Promise<void> {
    const others = await tx.user.count({ where: { role: Role.ADMIN, id: { not: exceptId } } });
    if (others === 0) throw new ConflictException('There must be at least one admin.');
  }
}
