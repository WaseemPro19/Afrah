// MongoConnector — يتصل بـ MongoDB في الخلفية ويعيد المحاولة كل 5 ثوانٍ إذا فشل.
// لذلك تعطّل Mongo لا يوقف الـ API (تتعطل الإشعارات والتفضيلات فقط).
import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

@Injectable()
export class MongoConnector implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(MongoConnector.name);
  private timer?: NodeJS.Timeout;
  private stopped = false;
  constructor(@InjectConnection() private readonly conn: Connection, private readonly config: ConfigService) {}

  onApplicationBootstrap() {
    this.conn.on('error', (e: Error) => this.log.warn(`MongoDB error: ${e.message}`));
    void this.connect();
  }
  onModuleDestroy() { this.stopped = true; clearTimeout(this.timer); void this.conn.close(); }

  private async connect() {
    if (this.stopped) return;
    try {
      await this.conn.openUri(this.config.getOrThrow<string>('MONGO_URL'), { serverSelectionTimeoutMS: 3000, bufferCommands: false });
      this.log.log('MongoDB connected');
    } catch (e) {
      this.log.warn(`MongoDB unavailable (${(e as Error).message}); retry in 5s`);
      this.timer = setTimeout(() => void this.connect(), 5000);
    }
  }
}
