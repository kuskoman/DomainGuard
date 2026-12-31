import { Injectable } from '@nestjs/common';
import { DbService } from '@src/lib/db/db.service';

@Injectable()
export class EmailsRepository {
  constructor(private readonly db: DbService) {}

  public async findUserWithPendingNotifications(userId: string) {
    return await this.db.user.findUnique({
      where: { id: userId },
      include: { notifications: { where: { isEmailPending: true }, orderBy: { createdAt: 'asc' } } },
    });
  }

  public async markNotificationsAsSent(ids: string[]) {
    return await this.db.notification.updateMany({
      where: { id: { in: ids } },
      data: { isEmailPending: false },
    });
  }
}
