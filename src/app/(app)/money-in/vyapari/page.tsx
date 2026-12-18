import { Suspense } from "react";
import MoneyInForm from "@/components/money-in/MoneyInForm";

/** Vyapari girvi Money In: interest half-monthly / one-third monthly / monthly. */
export default function VyapariMoneyInPage() {
  return (
    <Suspense fallback={null}>
      <MoneyInForm vyapari />
    </Suspense>
  );
}
