import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const devApiTarget = process.env.VITE_DEV_API_TARGET || 'http://localhost:8080'

// Kiểm tra sự tồn tại của chứng chỉ mkcert cục bộ
const certPath = path.resolve(__dirname, 'certs/cert.pem')
const keyPath = path.resolve(__dirname, 'certs/key.pem')
const hasHttpsCert = fs.existsSync(certPath) && fs.existsSync(keyPath)

// Plugin loại trừ chứng chỉ mkcert local (rootCA.*) khỏi thư mục dist khi build production
function excludeLocalCertsPlugin() {
  return {
    name: 'exclude-local-certs',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      for (const file of ['rootCA.crt', 'rootCA.pem']) {
        const target = path.join(distDir, file);
        if (fs.existsSync(target)) {
          fs.rmSync(target, { force: true });
        }
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    excludeLocalCertsPlugin(),
  ],
  server: {
    host: '0.0.0.0', // Lắng nghe trên tất cả card mạng để điện thoại/máy khác trong mạng LAN truy cập được
    port: 5173,
    allowedHosts: true, // Cho phép truy cập qua mọi IP (tránh lỗi Blocked request trong Vite 6+)
    https: hasHttpsCert
      ? {
          key: fs.readFileSync(keyPath),
          cert: fs.readFileSync(certPath),
        }
      : false,
    proxy: {
      '/api': {
        target: devApiTarget,
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: devApiTarget,
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
