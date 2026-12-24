const fs = require("fs");

const lines = fs.readFileSync(".env", "utf8")
  .split(/\r?\n/)
  .filter(line => /^\s*DATABASE_URL\s*=/.test(line));

console.log("DATABASE_URL entries:", lines.length);

for (const line of lines) {
  const raw = line.substring(line.indexOf("=") + 1).trim();
  const value = raw.replace(/^["']|["']$/g, "");

  try {
    const u = new URL(value);

    console.log({
      valid: true,
      username: u.username,
      hostname: u.hostname,
      port: u.port || "(default)",
      database: u.pathname.slice(1),
      passwordLength: u.password.length,
      passwordMatchesExpected:
        u.password === "oneinbox_dev_password"
    });
  } catch {
    console.log({
      valid: false,
      error: "Invalid database URL syntax"
    });
  }
}
