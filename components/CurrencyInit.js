"use client";
// Sets the currency symbol for money() in the browser before the page renders.
export default function CurrencyInit({ symbol }) {
  globalThis.__currencySymbol = symbol;
  return null;
}
