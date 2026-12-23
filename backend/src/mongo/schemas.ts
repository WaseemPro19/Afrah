// مخططات MongoDB (Mongoose): الإشعارات Notification، وتفضيلات المستخدم UserPreference، ولقطات التقارير ReportSnapshot.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Notification {
  @Prop({ required: true }) title!: string;
  @Prop({ required: true }) body!: string;
  @Prop({ default: 'info' }) type!: string;
  @Prop() bookingId?: number;
  @Prop({ default: false }) read!: boolean;
}
export type NotificationDoc = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ read: 1, createdAt: -1 });

@Schema({ timestamps: true })
export class UserPreference {
  @Prop({ required: true, unique: true }) userId!: number;
  @Prop({ default: 'ar', enum: ['ar', 'en'] }) language!: string;
  @Prop({ default: 'light', enum: ['light', 'dark'] }) theme!: string;
  @Prop({ default: true }) inAppNotifications!: boolean;
}
export const UserPreferenceSchema = SchemaFactory.createForClass(UserPreference);

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class ReportSnapshot {
  @Prop({ required: true }) year!: number;
  @Prop({ type: Object, required: true }) data!: Record<string, unknown>;
  @Prop() createdBy?: number;
}
export const ReportSnapshotSchema = SchemaFactory.createForClass(ReportSnapshot);
ReportSnapshotSchema.index({ year: 1, createdAt: -1 });
