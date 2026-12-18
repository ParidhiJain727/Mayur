import { Suspense } from "react";
import MoneyInForm from "@/components/money-in/MoneyInForm";

export default function MoneyInPage() {
  return (
    <Suspense fallback={null}>
      <MoneyInForm />
    </Suspense>
  );
}
