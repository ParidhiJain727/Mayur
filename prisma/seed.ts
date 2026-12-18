import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const DEFAULTS: Record<string, string> = {
    ADMIN_PASSWORD: "admin123",
    STOCK_PASSWORD: "stock123",
    VYAPARI_PASSWORD: "vyapari123",
    GOLD_PASSWORD: "gold123",
  };
  const stillDefault = Object.keys(DEFAULTS).filter((k) => !process.env[k]);
  if (stillDefault.length) {
    console.warn(
      `⚠ Built-in default password in use for: ${stillDefault.join(", ")}. ` +
        "Change these before the app is reachable from outside (npm run db:set-password -- <username>)."
    );
  }

  const username = process.env.ADMIN_USERNAME || "admin";
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const name = process.env.ADMIN_NAME || "Admin";

  const hash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { username },
    update: { name },
    create: { username, password: hash, name, role: "admin" },
  });

  console.log(`✔ Admin ready — username: "${username}"`);

  // Stock-manager account: separate login that only reaches the Stock area.
  const stockUsername = process.env.STOCK_USERNAME || "stock";
  const stockPassword = process.env.STOCK_PASSWORD || "stock123";
  const stockName = process.env.STOCK_NAME || "Stock Manager";
  const stockHash = await bcrypt.hash(stockPassword, 10);

  await prisma.user.upsert({
    where: { username: stockUsername },
    update: { name: stockName, role: "stock" },
    create: { username: stockUsername, password: stockHash, name: stockName, role: "stock" },
  });

  console.log(
    `✔ Stock manager ready — username: "${stockUsername}"`
  );

  // Vyapari-manager account: separate login that only reaches the Vyapari area.
  const vyapariUsername = process.env.VYAPARI_USERNAME || "vyapari";
  const vyapariPassword = process.env.VYAPARI_PASSWORD || "vyapari123";
  const vyapariName = process.env.VYAPARI_NAME || "Vyapari Manager";
  const vyapariHash = await bcrypt.hash(vyapariPassword, 10);

  await prisma.user.upsert({
    where: { username: vyapariUsername },
    update: { name: vyapariName, role: "vyapari" },
    create: {
      username: vyapariUsername,
      password: vyapariHash,
      name: vyapariName,
      role: "vyapari",
    },
  });

  console.log(
    `✔ Vyapari manager ready — username: "${vyapariUsername}"`
  );

  // Gold-inventory account: separate login that only reaches the Gold Inventory area.
  const goldUsername = process.env.GOLD_USERNAME || "gold";
  const goldPassword = process.env.GOLD_PASSWORD || "gold123";
  const goldName = process.env.GOLD_NAME || "Gold Inventory";
  const goldHash = await bcrypt.hash(goldPassword, 10);

  await prisma.user.upsert({
    where: { username: goldUsername },
    update: { name: goldName, role: "gold" },
    create: { username: goldUsername, password: goldHash, name: goldName, role: "gold" },
  });

  console.log(
    `✔ Gold inventory manager ready — username: "${goldUsername}"`
  );

  // Shop employee: can add and settle entries but only sees today's. There is
  // deliberately NO default password — set STAFF_PASSWORD to create the account
  // (re-run the seed with a new value to reset it).
  const staffUsername = process.env.STAFF_USERNAME || "staff";
  const staffPassword = process.env.STAFF_PASSWORD;
  const staffName = process.env.STAFF_NAME || "Staff";
  if (staffPassword) {
    const staffHash = await bcrypt.hash(staffPassword, 10);
    await prisma.user.upsert({
      where: { username: staffUsername },
      update: { name: staffName, role: "staff", password: staffHash },
      create: { username: staffUsername, password: staffHash, name: staffName, role: "staff" },
    });
    console.log(`✔ Staff account ready — username: "${staffUsername}"`);
  } else {
    console.log("• Staff account skipped — set STAFF_PASSWORD to create it.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
