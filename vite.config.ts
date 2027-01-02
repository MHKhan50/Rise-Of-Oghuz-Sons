import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages serves the game from /Rise-Of-Oghuz-Sons/; the Android app (vite build --mode app) loads its files
// from inside the APK, so it uses relative paths; local development uses the root.
export default defineConfig(({ command, mode }) => ({
  base: command !== "build" ? "/" : mode === "app" ? "./" : "/Rise-Of-Oghuz-Sons/",
  plugins: [react(), tailwindcss()],
}));
