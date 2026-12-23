// إعدادات Prisma: مكان المخطط والمايغريشن ورابط قاعدة البيانات من DATABASE_URL.
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Prisma 7 لا يقرأ .env تلقائياً، فنحمّله بأنفسنا (من backend ثم من جذر المشروع)
config({ path: ['.env', '../.env'], quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
