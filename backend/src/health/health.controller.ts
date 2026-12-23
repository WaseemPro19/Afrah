// HealthController — GET /api/health لفحص أن الـ API شغّال وهل MongoDB متصل.
import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import type { Connection } from 'mongoose';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly mongo: Connection) {}

  @Get()
  check() {
    // 1 تعني أن الاتصال شغّال
    return { status: 'ok', mongo: this.mongo.readyState === 1 ? 'up' : 'down' };
  }
}
