// AllExceptionsFilter — يلتقط كل الأخطاء ويرجع رداً موحّداً بالعربي.
// لا يكشف تفاصيل داخلية عند الأخطاء غير المعروفة، ويرجع 503 إذا MongoDB غير متاح.
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      return res.status(exception.getStatus()).json(exception.getResponse());
    }
    const name = (exception as Error)?.name ?? '';
    const mongoDown = /^Mongo|Mongoose/.test(name) || /buffering timed out|not connected/i.test((exception as Error)?.message ?? '');
    this.log.error(`${name}: ${(exception as Error)?.message}`);
    const status = mongoDown ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.INTERNAL_SERVER_ERROR;
    return res.status(status).json({ statusCode: status, message: mongoDown ? 'قاعدة بيانات MongoDB غير متاحة حالياً' : 'حدث خطأ غير متوقع في الخادم' });
  }
}
