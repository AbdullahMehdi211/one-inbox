require("dotenv").config({ override: true });

const u = new URL(process.env.DATABASE_URL);

console.log({
  username: u.username,
  host: u.hostname,
  port: u.port,
  database: u.pathname.slice(1),
  passwordMatchesExpected: u.password === "oneinbox_dev_password"
});
