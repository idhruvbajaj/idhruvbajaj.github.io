const path = require("node:path");
const { build } = require("esbuild");

const root = path.join(__dirname, "..");
build({
    absWorkingDir: root,
    entryPoints: ["src/cinema/intro.js", "src/cinema/scene.js", "src/cinema/motion.js"],
    outdir: "public/assets/cinema",
    bundle: true,
    format: "esm",
    minify: true,
    target: "es2020",
    legalComments: "eof"
}).catch(() => { process.exitCode = 1; });
