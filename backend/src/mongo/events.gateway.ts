// EventsGateway — Socket.IO: يرسل أحداثاً لحظية للواجهة (booking:changed وnotification وavailability:changed)
// لتتحدّث البيانات بدون إعادة تحميل الصفحة.
import { Injectable } from '@nestjs/common';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';

@Injectable()
@WebSocketGateway({ cors: { origin: true } })
export class EventsGateway {
  @WebSocketServer() server?: Server;
  emit(event: string, payload: unknown = {}) { this.server?.emit(event, payload); }
}
