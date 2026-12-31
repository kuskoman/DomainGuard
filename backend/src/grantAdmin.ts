import { PrismaClient, UserRole } from '@prisma/client';

/** The first admin cannot be created from the admin panel. Usage: yarn admin:grant user@example.com */
const grantAdmin = async () => {
  const email = process.argv[2];
  if (!email) {
    throw new Error('Usage: yarn admin:grant <email>');
  }

  const db = new PrismaClient();
  try {
    await db.user.update({ where: { email }, data: { role: UserRole.ADMIN } });
    console.log(`${email} is an admin now`);
  } finally {
    await db.$disconnect();
  }
};

grantAdmin().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
