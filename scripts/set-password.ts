// Change a user's password safely. Run on the server:
//   npm run db:set-password -- <username>
// The new password is typed at a hidden prompt (nothing is shown as you type),
// so it never lands on screen, in shell history or in logs. People already
// signed in stay signed in until their session expires.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Interactive terminal: read keystrokes ourselves so nothing is echoed back. */
function askTTY(question: string): Promise<string> {
  process.stdout.write(question);
  return new Promise((resolve) => {
    let buf = "";
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const finish = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write("\n");
    };
    const onData = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") {
          finish();
          return resolve(buf);
        }
        if (c === "\u0003") {
          finish();
          process.exit(130); // Ctrl+C
        }
        if (c === "\u007f" || c === "\b") buf = buf.slice(0, -1);
        else buf += c;
      }
    };
    stdin.on("data", onData);
  });
}

/** Non-interactive (input piped in): take the next line. */
async function readPipedLines(): Promise<string[]> {
  let data = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) data += chunk;
  return data.split(/\r?\n/);
}

async function main() {
  const username = process.argv[2];
  if (!username) {
    console.error("Usage: npm run db:set-password -- <username>");
    process.exit(1);
  }
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    const all = (await prisma.user.findMany({ select: { username: true } })).map((u) => u.username);
    console.error(`No user named "${username}". Existing: ${all.join(", ")}`);
    process.exit(1);
  }

  let first: string;
  let second: string;
  if (process.stdin.isTTY) {
    first = await askTTY(`New password for ${username} (min 10 characters): `);
    if (first.length < 10) {
      console.error("Too short. Use at least 10 characters. Nothing changed.");
      process.exit(1);
    }
    second = await askTTY("Type it again: ");
  } else {
    [first, second] = await readPipedLines();
    if ((first ?? "").length < 10) {
      console.error("Too short. Use at least 10 characters. Nothing changed.");
      process.exit(1);
    }
  }
  if (first !== second) {
    console.error("The two entries did not match. Nothing changed.");
    process.exit(1);
  }
  await prisma.user.update({ where: { username }, data: { password: await bcrypt.hash(first, 10) } });
  console.log(`✔ Password changed for "${username}" (${user.role}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
