/* VoiceBridge build: assemble public/ for Amplify Gen 3.
 *
 * Copies the static site and bundles sync-src.mjs (the Amplify Gen 3 backend
 * client) into public/sync.js. The backend URL and publishable key are
 * inlined from AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY, which
 * an Amplify Gen 3 deployment of an app with a backend sets for the build
 * (and `aws amplifygen3 local run` sets for the local stack). Without them
 * the bundle carries empty placeholders and the UI reports sync as not
 * available on this deployment — the on-device app works either way.
 * The publishable key is client-safe (anon/signed-in role only, RLS on
 * public.tasks); no secret is read or written here.
 */
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const root = __dirname;
const out = path.join(root, "public");
fs.mkdirSync(out, { recursive: true });

for (const file of ["index.html", "app.js", "styles.css", "customHttp.yml"]) {
  fs.copyFileSync(path.join(root, file), path.join(out, file));
}

const backendUrl = process.env.AMPLIFY_BACKEND_URL || "";
const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || "";

esbuild.buildSync({
  entryPoints: [path.join(root, "sync-src.mjs")],
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  outfile: path.join(out, "sync.js"),
  define: {
    __VB_BACKEND_URL__: JSON.stringify(backendUrl),
    __VB_BACKEND_KEY__: JSON.stringify(publishableKey)
  }
});

console.log(
  "Built public/ (index.html, app.js, styles.css, sync.js). Backend config: " +
    (backendUrl && publishableKey
      ? "inlined from AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY."
      : "not set — sync placeholders inlined; on-device mode only.")
);
