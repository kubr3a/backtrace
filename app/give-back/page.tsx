"use client";

import { useState } from "react";
import { UtensilsCrossed, CheckCircle2 } from "lucide-react";

const tiers = [
  { name: "Supported", price: "Free", desc: "Free for eligible students", highlight: false },
  { name: "Standard", price: "₺99/mo", desc: "Full access", highlight: false },
  { name: "Supporter", price: "₺199/mo", desc: "+₺100 funds student meals", highlight: true },
  { name: "Sponsor", price: "Custom", desc: "Individual or corporate", highlight: false },
];

const meals = [
  { id: 1, name: "Daily lunch menu", credits: 1 },
  { id: 2, name: "Soup + main course", credits: 1 },
  { id: 3, name: "Weekly meal pack", credits: 5 },
];

export default function GiveBackPage() {
  const [credits, setCredits] = useState(3);
  const [selected, setSelected] = useState<number | null>(null);
  const [redeemed, setRedeemed] = useState<string | null>(null);

  function redeem() {
    const meal = meals.find((m) => m.id === selected);
    if (!meal || meal.credits > credits) return;
    setCredits((c) => c - meal.credits);
    setRedeemed(meal.name);
    setSelected(null);
  }

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Give Back</h1>
      </header>

      <section>
        <h2 className="font-medium mb-3">Memberships</h2>
        <div className="grid grid-cols-4 gap-3">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`rounded-xl border p-4 ${
                t.highlight ? "border-accent bg-accent-soft/40" : "border-line bg-surface"
              }`}
            >
              <div className="text-sm font-semibold">{t.name}</div>
              <div className="text-lg font-semibold mt-1">{t.price}</div>
              <p className="text-xs text-ink-soft mt-2">{t.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="font-medium flex items-center gap-2">
          <UtensilsCrossed size={16} className="text-accent" /> Meal credits
          <span className="text-[10px] uppercase tracking-wide rounded bg-warning-soft text-warning px-1.5 py-0.5">
            Simulation — no real orders
          </span>
        </h2>
        <div className="text-sm mt-2">
          Available credits: <span className="font-semibold">{credits}</span>
        </div>
        <div className="mt-3 space-y-2">
          {meals.map((m) => (
            <label
              key={m.id}
              className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm cursor-pointer ${
                selected === m.id ? "border-accent bg-accent-soft/40" : "border-line"
              } ${m.credits > credits ? "opacity-50" : ""}`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="meal"
                  disabled={m.credits > credits}
                  checked={selected === m.id}
                  onChange={() => setSelected(m.id)}
                />
                {m.name}
              </span>
              <span className="text-xs text-ink-soft">
                {m.credits} credit{m.credits > 1 ? "s" : ""}
              </span>
            </label>
          ))}
        </div>
        <button
          onClick={redeem}
          disabled={!selected}
          className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          Confirm redemption (simulated)
        </button>
        {redeemed && (
          <div className="mt-3 flex items-center gap-2 text-sm text-success">
            <CheckCircle2 size={15} /> Simulated redemption confirmed: {redeemed}
          </div>
        )}
      </section>
    </div>
  );
}
