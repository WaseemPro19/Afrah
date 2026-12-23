// PreferencesService — قراءة وحفظ تفضيلات كل مستخدم (مثل الثيم) في MongoDB.
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { UserPreference } from './schemas.js';
import type { UpdatePreferencesDto } from './mongo.dto.js';

@Injectable()
export class PreferencesService {
  constructor(@InjectModel(UserPreference.name) private readonly model: Model<UserPreference>) {}
  async get(userId: number) {
    return this.model.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true }).lean();
  }
  async update(userId: number, dto: UpdatePreferencesDto) {
    return this.model.findOneAndUpdate({ userId }, { $set: dto, $setOnInsert: { userId } }, { upsert: true, new: true }).lean();
  }
}
