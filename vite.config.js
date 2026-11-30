import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath, URL } from "node:url";

// Callback agar bisa membaca variabel .env (loadEnv) untuk konfigurasi proxy.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [vue()],
    // SEC-04: buang console.log/debug/info di build produksi agar tidak ada
    // kebocoran data di konsol. console.warn/error dipertahankan untuk diagnostik.
    // Di mode development log tetap utuh (pure hanya berdampak saat minifikasi).
    esbuild: {
      pure: mode === "production" ? ["console.log", "console.debug", "console.info"] : [],
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 8000,
      proxy: {
        // Frontend memanggil /graphql (same-origin) → diteruskan ke gateway
        // sehingga tidak terkena CORS. Target dibaca dari VITE_GRAPHQL_URI.
        "/graphql": {
          target: env.VITE_GRAPHQL_URI,
          changeOrigin: true,
          secure: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/graphql/, ""),
        },
        // Proxy gambar media (logo perusahaan di host terpisah tanpa CORS) agar
        // bisa diambil same-origin saat merender slip gaji ke PDF (html2canvas
        // tak bisa MEMBACA piksel gambar lintas-origin tanpa CORS). Padanan prod
        // ada di nginx.conf (location /media-proxy/). Host bisa di-override lewat
        // VITE_MEDIA_URI; default = host media saat ini.
        "/media-proxy": {
          target: env.VITE_MEDIA_URI || "https://media.bangsat.online",
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/media-proxy/, ""),
        },
      },
    },
  };
});
