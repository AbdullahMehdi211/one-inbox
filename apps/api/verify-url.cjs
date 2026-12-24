require("dotenv").config({ override: true });

const u = new URL(process.env.DATABASE_URL);

console.log({
  protocol: u.protocol,
  username: u.username,
  hostname: u.hostname,
  port: u.port,
  database: u.pathname.slice(1),
  passwordLength: u.password.length,
  passwordMatchesExpected: u.password === "oneinbox_dev_password"
});
