-- CreateEnum
CREATE TYPE "UshinaDirection" AS ENUM ('OUT', 'IN');

-- AlterTable
ALTER TABLE "Ushina" ADD COLUMN     "direction" "UshinaDirection" NOT NULL DEFAULT 'OUT';
