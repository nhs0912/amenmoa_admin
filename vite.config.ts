import vue from "@vitejs/plugin-vue";
export default {
  plugins: [vue()],
  base: "./",
  server: {
    proxy: {
      "/api": { target: "https://www.amenmoa.com", changeOrigin: true },
    },
  },
};
