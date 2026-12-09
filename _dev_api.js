// Arranca la web + API (Pages Functions + D1 local) para desarrollo.
// Uso: node _dev_api.js   → http://localhost:8788
const { spawn } = require("child_process");
const cwd = __dirname; // wrangler busca functions/ y .dev.vars en el directorio actual
const args = ["--yes", "wrangler@4", "pages", "dev", ".", "--port", "8788"]; // bindings en wrangler.toml
const p = spawn("npx", args, { cwd, stdio: "inherit", shell: true });
p.on("exit", (code) => process.exit(code ?? 0));
