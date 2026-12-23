// seed — البيانات الأولية: الأدوار وأنواع المناسبات وإعدادات القاعة
// حساب الأدمن يُنشأ من ADMIN_EMAIL وADMIN_PASSWORD في .env (لا توجد كلمات مرور داخل الكود).
import { config } from 'dotenv';
config({ path: ['.env', '../.env'], quiet: true });
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  for (const name of ['ADMIN', 'HALL_MANAGER', 'CUSTOMER'] as const) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  }
  for (const name of ['زفاف', 'خطوبة', 'عيد ميلاد', 'اجتماع', 'أخرى']) {
    await prisma.eventType.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  await prisma.hallSetting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const role = await prisma.role.findUniqueOrThrow({
      where: { name: 'ADMIN' },
    });
    await prisma.user.upsert({
      where: { email: email.toLowerCase() },
      update: {},
      create: {
        email: email.toLowerCase(),
        fullName: 'مدير النظام',
        roleId: role.id,
        passwordHash: await bcrypt.hash(password, 12),
      },
    });
    console.log('admin ready:', email);
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD غير مضبوطة: لم يُنشأ مستخدم أدمن');
  }
}
main().finally(() => prisma.$disconnect());
