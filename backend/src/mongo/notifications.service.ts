// NotificationsService — يحفظ الإشعارات الداخلية في MongoDB ويبثّها لحظياً، مع عدّاد غير المقروء وتعليم المقروء.
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Notification } from './schemas.js';
import { EventsGateway } from './events.gateway.js';

@Injectable()
export class NotificationsService {
  private readonly log = new Logger(NotificationsService.name);
  constructor(@InjectModel(Notification.name) private readonly model: Model<Notification>, private readonly events: EventsGateway) {}

  async push(title: string, body: string, type = 'info', bookingId?: number) {
    try {
      const n = await this.model.create({ title, body, type, bookingId });
      this.events.emit('notification', n.toObject());
    } catch (e) {
      this.log.warn(`notification failed: ${(e as Error).message}`);
    }
  }
  list(limit = 50) { return this.model.find().sort({ createdAt: -1 }).limit(limit).lean(); }
  unreadCount() { return this.model.countDocuments({ read: false }); }
  async markAllRead() { await this.model.updateMany({ read: false }, { read: true }); return { ok: true }; }
  async markRead(id: string) { await this.model.updateOne({ _id: id }, { read: true }); return { ok: true }; }
}
