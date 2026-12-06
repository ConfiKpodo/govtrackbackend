import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { FindNotificationsDto } from './dto/find-notifications.dto.js';

// Every query is limited to the signed-in user's own notifications
@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  // GET MY NOTIFICATIONS
  async findAll(userId: string, query: FindNotificationsDto) {
    const where = {
      user_id: userId,
      is_read: query.unread_only ? false : undefined,
    };

    const [data, total, unread] = await Promise.all([
      this.prisma.notifications.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.notifications.count({ where }),
      this.prisma.notifications.count({
        where: { user_id: userId, is_read: false },
      }),
    ]);

    return { data, total, unread, page: query.page, limit: query.limit };
  }

  // MARK ONE AS READ (the first reading time is kept)
  async markRead(userId: string, id: string) {
    await this.prisma.notifications.updateMany({
      where: { id, user_id: userId, is_read: false },
      data: { is_read: true, read_at: new Date() },
    });

    return this.findOwn(userId, id);
  }

  // MARK ALL AS READ
  async markAllRead(userId: string) {
    const { count } = await this.prisma.notifications.updateMany({
      where: { user_id: userId, is_read: false },
      data: { is_read: true, read_at: new Date() },
    });

    return { updated: count };
  }

  // DELETE ONE OF MY NOTIFICATIONS
  async remove(userId: string, id: string) {
    const notification = await this.findOwn(userId, id);

    await this.prisma.notifications.deleteMany({
      where: { id, user_id: userId },
    });

    return notification;
  }

  private async findOwn(userId: string, id: string) {
    const notification = await this.prisma.notifications.findFirst({
      where: { id, user_id: userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return notification;
  }
}
