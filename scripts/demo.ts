// Demo data for local verification. Run:
//   DATABASE_URL="..." npx tsx scripts/demo.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// 1x1 transparent PNG data URL (stand-in signature)
const SIG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

async function main() {
  // clean prior demo rows (keep users)
  await prisma.transaction.deleteMany();
  await prisma.collateralItem.deleteMany();
  await prisma.collateral.deleteMany();
  await prisma.customer.deleteMany();

  const ramesh = await prisma.customer.create({
    data: {
      name: "Ramesh Kumar",
      phone: "98250 11223",
      address: "Ashram Road, Ahmedabad",
      collaterals: {
        create: [
          {
            identifier: "a",
            amountLended: 50000,
            goldWeight: 45.5,
            silverWeight: 0,
            borrowingDate: new Date(2026, 2, 12, 12),
            items: {
              create: [
                { metal: "GOLD", type: "necklace", weight: 20, quantity: 1 },
                { metal: "GOLD", type: "bangles", weight: 12.75, quantity: 2 },
              ],
            },
            transactions: {
              create: [
                { type: "INTEREST", amount: 2500, date: new Date(2026, 3, 12, 12) },
                { type: "INTEREST", amount: 2500, date: new Date(2026, 4, 12, 12) },
                { type: "MUDDAL", amount: 10000, date: new Date(2026, 5, 1, 12) },
              ],
            },
          },
          {
            identifier: "b",
            amountLended: 20000,
            goldWeight: 0,
            silverWeight: 120,
            borrowingDate: new Date(2026, 4, 2, 12),
            items: {
              create: [{ metal: "SILVER", type: "payal", weight: 120, quantity: 1 }],
            },
            transactions: {
              create: [
                { type: "INTEREST", amount: 1000, date: new Date(2026, 5, 2, 12) },
              ],
            },
          },
        ],
      },
    },
  });

  const sunita = await prisma.customer.create({
    data: {
      name: "Sunita Devi",
      phone: "99780 44556",
      address: "Civil Lines, Jaipur",
      collaterals: {
        create: [
          {
            identifier: "a",
            amountLended: 75000,
            goldWeight: 60,
            silverWeight: 0,
            borrowingDate: new Date(2026, 0, 20, 12),
            status: "SETTLED",
            settledAt: new Date(2026, 6, 10, 12),
            settledBy: "Mayur",
            signatureData: SIG,
            items: {
              create: [{ metal: "GOLD", type: "mangalsutra", weight: 60, quantity: 1 }],
            },
            transactions: {
              create: [
                { type: "INTEREST", amount: 4500, date: new Date(2026, 3, 20, 12) },
                { type: "MUDDAL", amount: 75000, date: new Date(2026, 6, 10, 12) },
              ],
            },
          },
        ],
      },
    },
  });

  console.log("Demo data created:");
  console.log("  Ramesh Kumar:", ramesh.id);
  console.log("  Sunita Devi:", sunita.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
