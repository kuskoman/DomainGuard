import { PrismaClient, UserRole } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { createInterface } from 'readline';
import { Writable } from 'stream';
import { EncryptionService } from './encryption/encryption.service';
import { UserRegisterDto } from './users/dto/user-register.dto';

/** Reads the password from the terminal without displaying it, or from a pipe. */
const readPassword = (): Promise<string> => {
  process.stdin.isTTY && process.stdout.write('Password: ');
  const hiddenOutput = new Writable({ write: (_chunk, _encoding, callback) => callback() });
  const readline = createInterface({ input: process.stdin, output: hiddenOutput, terminal: process.stdin.isTTY });

  return new Promise((resolve, reject) => {
    readline.once('line', (line) => {
      resolve(line);
      readline.close();
    });
    readline.once('close', () => {
      process.stdin.isTTY && process.stdout.write('\n');
      reject(new Error('Password is required'));
    });
  });
};

/** Creates an account with the admin role. Usage: yarn admin:create admin@example.com */
const createAdmin = async () => {
  const email = process.argv[2];
  if (!email) {
    throw new Error('Usage: yarn admin:create <email>');
  }

  const db = new PrismaClient();
  try {
    if (await db.user.findUnique({ where: { email } })) {
      throw new Error(`${email} already has an account, use "yarn admin:grant ${email}"`);
    }

    // an argument would be saved in the history of the shell
    const password = await readPassword();
    const errors = await validate(plainToInstance(UserRegisterDto, { email, password }));
    if (errors.length > 0) {
      throw new Error(errors.flatMap(({ constraints }) => Object.values(constraints ?? {})).join('\n'));
    }

    const passwordDigest = await new EncryptionService().hash(password);
    await db.user.create({ data: { email, passwordDigest, role: UserRole.ADMIN, emailVerifiedAt: new Date() } });
    console.log(`Admin account ${email} created`);
  } finally {
    await db.$disconnect();
  }
};

createAdmin().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
