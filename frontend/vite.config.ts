// إعدادات Vite: إضافة React، وتمرير /api و/socket.io للـ Backend أثناء التطوير.
import { ServerResponse } from 'node:http';
import { createLogger, defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.VITE_PROXY_TARGET ?? 'http://localhost:3000';

// إذا لم يكن الـ backend شغّالاً (ECONNREFUSED) يكتفي Vite برسالة واحدة واضحة كل 10 ثوانٍ
// بدل تتبّع مكدّس لكل محاولة اتصال، ويُرجع للمتصفح 502 برسالة مفهومة.
let lastWarn = 0;
const quietProxyErrors: NonNullable<ProxyOptions['configure']> = (proxy) => {
  proxy.removeAllListeners('error');
  proxy.on('error', (err, _req, res) => {
    const now = Date.now();
    if (now - lastWarn > 10_000) {
      lastWarn = now;
      console.warn(`\n[proxy] تعذّر الاتصال بالـ backend على ${target} (${(err as NodeJS.ErrnoException).code ?? err.message}).\n[proxy] شغّله في نافذة أخرى:  cd backend  ثم  npm run start:dev  (أو scripts\\run-windows.ps1)\n`);
    }
    if (res instanceof ServerResponse) {
      if (!res.headersSent) { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ message: 'تعذّر الاتصال بالخادم' })); }
    } else res.destroy();
  });
};

// Vite نفسه يطبع تتبّع المكدّس لكل خطأ بروكسي بعد معالجنا، فنُسكت هذه الرسائل فقط (رسالتنا أعلاه تكفي).
const logger = createLogger();
const baseError = logger.error.bind(logger);
logger.error = (msg, opts) => { if (/(http|ws) proxy error/.test(msg)) return; baseError(msg, opts); };

// في التطوير: /api و/socket.io يُمرَّران إلى الـ backend (يتجنب CORS)
export default defineConfig({
  customLogger: logger,
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target, changeOrigin: true, configure: quietProxyErrors },
      '/socket.io': { target, ws: true, configure: quietProxyErrors },
    },
  },
});
