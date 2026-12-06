import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  RECORD_CHANGED,
  type RecordChanged,
} from '../common/events/record-changed.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectAccessService } from '../projects/project-access.service.js';
import { type Rule, RULES } from './rules.js';

// Turns committed changes into notifications. The change has already happened,
// so a failure here is logged and never reaches the person who made it
@Injectable()
export class NotificationsListener {
  private readonly logger = new Logger(NotificationsListener.name);

  constructor(
    private prisma: PrismaService,
    private access: ProjectAccessService,
  ) {}

  @OnEvent(RECORD_CHANGED, { async: true })
  async handle(event: RecordChanged) {
    const key = `${event.entity}.${event.action}`;
    const rule = RULES[key];

    if (!rule || (rule.when && !rule.when(event))) {
      return;
    }

    try {
      await this.deliver(key, rule, event);
    } catch (error) {
      this.logger.error(`Could not send notifications for ${key}`, error);
    }
  }

  private async deliver(key: string, rule: Rule, event: RecordChanged) {
    const projectId = await this.projectOf(event);
    const project = projectId
      ? await this.prisma.projects.findUnique({
          where: { id: projectId },
          select: { id: true, project_code: true, title: true },
        })
      : null;

    if (!project) {
      return;
    }

    const recipients = await this.recipients(rule, event, project.id);

    if (recipients.length === 0) {
      return;
    }

    await this.prisma.notifications.createMany({
      data: recipients.map((userId) => ({
        user_id: userId,
        title: rule.title,
        // Names the project only: remarks and personal details stay on the record
        message: `${project.project_code}: ${project.title}`,
        notification_type: key.toUpperCase().replace('.', '_').slice(0, 50),
        related_entity_type: 'projects',
        related_entity_id: project.id,
      })),
    });
  }

  // Nobody is notified of their own action
  private async recipients(
    rule: Rule,
    event: RecordChanged,
    projectId: string,
  ) {
    if (rule.permission) {
      const users = await this.access.usersWithAccess(
        projectId,
        rule.permission,
      );

      return users.filter((id) => id !== event.actorId);
    }

    const userId = event.record[rule.to!] ?? event.before?.[rule.to!];

    if (typeof userId !== 'string' || userId === event.actorId) {
      return [];
    }

    // Someone who has since lost access to the project is not told about it
    try {
      await this.access.ensureAccess(userId, projectId);
    } catch {
      return [];
    }

    return [userId];
  }

  private async projectOf({ record }: RecordChanged) {
    if (typeof record.project_id === 'string') {
      return record.project_id;
    }

    if (typeof record.milestone_id === 'string') {
      const milestone = await this.prisma.milestones.findUnique({
        where: { id: record.milestone_id },
        select: { project_id: true },
      });

      return milestone?.project_id;
    }

    return undefined;
  }
}
