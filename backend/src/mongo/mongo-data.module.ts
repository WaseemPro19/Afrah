// MongoDataModule — يسجّل مخططات MongoDB وخدماتها (الإشعارات والتفضيلات) ويصدّرها لباقي الموديولات.
import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Notification, NotificationSchema,
  ReportSnapshot, ReportSnapshotSchema, UserPreference, UserPreferenceSchema,
} from './schemas.js';
import { NotificationsService } from './notifications.service.js';
import { PreferencesService } from './preferences.service.js';
import { MongoController } from './mongo.controller.js';
import { EventsGateway } from './events.gateway.js';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
      { name: UserPreference.name, schema: UserPreferenceSchema },
      { name: ReportSnapshot.name, schema: ReportSnapshotSchema },
    ]),
  ],
  controllers: [MongoController],
  providers: [NotificationsService, PreferencesService, EventsGateway],
  exports: [MongooseModule, NotificationsService, PreferencesService, EventsGateway],
})
export class MongoDataModule {}
