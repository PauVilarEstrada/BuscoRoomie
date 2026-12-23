import { tx } from "../../lib/tx";
import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Plus, X, Calculator } from "lucide-react";
import Button from "../../components/ui/Button";
import { TextInput } from "../../components/ui/forms";

interface Expense { name: string; amount: number }

/** Calculadora de gastos compartidos entre roomies. */
export default function ExpensesCalculator() {
  const [people, setPeople] = useState(3);
  const [expenses, setExpenses] = useState<Expense[]>([
    { name: tx("Alquiler"), amount: 900 },
    { name: tx("Luz"), amount: 60 },
    { name: tx("Internet"), amount: 35 },
  ]);

  const total = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const perPerson = people > 0 ? total / people : 0;

  const update = (i: number, field: keyof Expense, v: string) =>
    setExpenses((xs) => xs.map((e, j) => (j === i ? { ...e, [field]: field === "amount" ? Number(v) || 0 : v } : e)));

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings?tab=actividad" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} /> {tx("Configuración")}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Calculator size={22} className="text-brand-500 dark:text-brand-300" /> {tx("Calculadora de gastos")}</h1>

      <div className="rounded-2xl border border-line bg-surface p-5">
        <label className="mb-3 flex items-center justify-between text-sm font-medium">
          {tx("Número de personas")}
          <input type="number" min={1} max={12} value={people} onChange={(e) => setPeople(Number(e.target.value) || 1)}
            className="w-20 rounded-lg border border-line bg-surface px-2 py-1 text-center" />
        </label>

        <div className="flex flex-col gap-2">
          {expenses.map((e, i) => (
            <div key={i} className="flex gap-2">
              <TextInput value={e.name} onChange={(ev) => update(i, "name", ev.target.value)} placeholder={tx("Concepto")} />
              <div className="relative w-28 shrink-0">
                <TextInput type="number" value={e.amount || ""} onChange={(ev) => update(i, "amount", ev.target.value)} placeholder="€" />
              </div>
              <button onClick={() => setExpenses((xs) => xs.filter((_, j) => j !== i))} aria-label={tx("Quitar")}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-subtle hover:text-red-500"><X size={18} /></button>
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-3" onClick={() => setExpenses((xs) => [...xs, { name: "", amount: 0 }])}>
          <Plus size={16} /> {tx("Añadir gasto")}
        </Button>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-6 text-white">
        <div className="flex items-center justify-between">
          <span>{tx("Total mensual")}</span><span className="text-2xl font-extrabold">{total.toFixed(0)} €</span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-white/20 pt-2">
          <span className="font-semibold">{tx("Por persona")}</span>
          <span className="text-3xl font-extrabold">{perPerson.toFixed(2)} €</span>
        </div>
      </div>
    </div>
  );
}
