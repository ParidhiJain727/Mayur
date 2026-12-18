// Collateral identifiers: a, b, c ... z, aa, ab ... per customer.

export function numberToLetters(n: number): string {
  let s = "";
  let x = n + 1;
  while (x > 0) {
    x--;
    s = String.fromCharCode(97 + (x % 26)) + s;
    x = Math.floor(x / 26);
  }
  return s;
}

/** First identifier in a,b,c… not already used by the customer. */
export function nextIdentifier(used: string[]): string {
  const set = new Set(used.map((u) => u.toLowerCase()));
  for (let i = 0; ; i++) {
    const c = numberToLetters(i);
    if (!set.has(c)) return c;
  }
}

// Vyapari girvi collaterals are numbered instead: 1, 2, 3 … per customer.

/** First number 1, 2, 3 … not already used by the customer. */
export function nextNumberIdentifier(used: string[]): string {
  const set = new Set(used.map((u) => u.trim()));
  for (let i = 1; ; i++) if (!set.has(String(i))) return String(i);
}
