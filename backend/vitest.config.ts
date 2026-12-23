// إعدادات Vitest لاختبارات الوحدة (ملفات *.spec.ts).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // يقرأ المسارات المعرّفة في tsconfig.json
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
