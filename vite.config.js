// Сборка веб-части: всё кладётся в dist, оттуда Capacitor упаковывает в APK
export default {
  base: './',
  build: { outDir: 'dist', target: 'chrome80', chunkSizeWarningLimit: 1200 },
};
