// Crée .env à partir de .env.example et génère les clés secrètes (JWT, IBAN, QR codes).
// Usage, depuis la racine du projet : node scripts/init-env.js
// Un .env existant n'est jamais écrasé.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const rootDirectory = path.join(__dirname, "..");
const examplePath = path.join(rootDirectory, ".env.example");
const environmentPath = path.join(rootDirectory, ".env");

if (fs.existsSync(environmentPath)) {
  console.log(".env existe déjà : rien n'a été modifié.");
  process.exit(0);
}

let content = fs.readFileSync(examplePath, "utf8");

function setValue(key, value) {
  const line = new RegExp(`^${key}=.*$`, "m");
  if (!line.test(content)) throw new Error(`${key} est absent de .env.example`);
  content = content.replace(line, () => `${key}=${value}`);
}

// Séparateur des fichiers Compose : « ; » sous Windows, « : » sous macOS et Linux.
setValue("COMPOSE_FILE", ["docker-compose.yml", "docker-compose.dev.yml"].join(path.delimiter));
setValue("JWT_ACCESS_SECRET", crypto.randomBytes(64).toString("hex"));
setValue("JWT_REFRESH_SECRET", crypto.randomBytes(64).toString("hex"));
setValue("IBAN_ENCRYPTION_KEY", crypto.randomBytes(32).toString("hex"));
setValue(
  "QR_SIGNING_PRIVATE_KEY",
  crypto.generateKeyPairSync("ed25519").privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"),
);

fs.writeFileSync(environmentPath, content);
console.log(".env créé avec des clés secrètes générées.");
