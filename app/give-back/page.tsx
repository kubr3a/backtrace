"use client";

import { useState } from "react";
import { HeartHandshake, UtensilsCrossed, CheckCircle2 } from "lucide-react";

const tiers = [
  { name: "Supported", price: "Free", desc: "Full access for eligible students.", highlight: false },
  { name: "Standard", price: "₺99/mo", desc: "Everything you need to learn.", highlight: false },
  { name: "Supporter", price: "₺199/mo", desc: "Your extra ₺100 funds student meals.", highlight: true },
  { name: "Sponsor", price: "Custom", desc: "Individual or corporate sponsorship.", highlight: false },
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
        <p className="text-ink-soft mt-1 text-[15px]">
          Your learning helps someone else keep learning.
        </p>
      </header>

      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="font-medium flex items-center gap-2">
          <HeartHandshake size={16} className="text-accent" /> Community impact
          <span className="text-[10px] uppercase tracking-wide rounded bg-warning-soft text-warning px-1.5 py-0.5">
            Demo data
          </span>
        </h2>
        <div className="grid grid-cols-3 gap-4 mt-4 text-center">
          <Impact value="₺12,400" label="community contributions" />
          <Impact value="186" label="meals funded" />
          <Impact value="42" label="students supported" />
        </div>
        <p className="text-xs text-ink-soft mt-4">
          After operational costs, available subscription revenue goes to a transparent student
          meal fund. Beneficiaries are never publicly identified. Eligibility never depends on
          sensitive personal characteristics.
        </p>
      </section>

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
        <p className="text-xs text-ink-soft mt-2">
          Every tier includes the same essential learning features.{" "}
          <span className="text-accent font-medium cursor-pointer hover:underline">
            Apply for financial assistance →
          </span>
        </p>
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

function Impact({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-xl font-semibold text-accent">{value}</div>
      <div className="text-xs text-ink-soft mt-0.5">{label}</div>
    </div>
  );
}
