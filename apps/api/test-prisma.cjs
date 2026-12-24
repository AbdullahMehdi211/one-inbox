require("dotenv").config({ override: true });

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  await prisma.$connect();

  console.log("PRISMA_CONNECTION_SUCCESS");

  const result = await prisma.$queryRaw`
    SELECT current_user, current_database()
  `;

  console.log(result);
}

main()
  .catch((error) => {
    console.error("PRISMA_CONNECTION_FAILED");
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
