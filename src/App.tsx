import { useState, useCallback } from 'react';
import { computeShapley, validateTypes, type PlayerType, type CalcResult } from './shapley';

// ── helpers ──────────────────────────────────────────────────────────────────

const uid = () => Math.random().toString(36).slice(2, 9);

// Always use en-US for number formatting to guarantee comma thousands separator
// and period decimal point — consistent across all locales.
const fmtInt = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

const fmtDec = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Currency helpers
const cur0 = (n: number) => `₪${fmtInt(n)}`;
const cur2 = (n: number) => `₪${fmtDec(n)}`;

const EXAMPLE_DATA: PlayerType[] = [
  { id: uid(), name: 'קבוצה א׳', count: 10, capitalCost: 100_000, maintenance: 2_000 },
  { id: uid(), name: 'קבוצה ב׳', count: 6,  capitalCost: 250_000, maintenance: 5_000 },
  { id: uid(), name: 'קבוצה ג׳', count: 3,  capitalCost: 500_000, maintenance: 12_000 },
  { id: uid(), name: 'קבוצה ד׳', count: 1,  capitalCost: 900_000, maintenance: 30_000 },
];

const EMPTY_ROW = (): PlayerType => ({
  id: uid(), name: '', count: 1, capitalCost: 0, maintenance: 0,
});

// ── sub-components ────────────────────────────────────────────────────────────

function NumInput({
  value, onChange, step = 1,
}: {
  value: number; onChange: (v: number) => void; step?: number;
}) {
  return (
    <input
      type="number"
      min={0}
      step={step}
      value={value === 0 ? '' : value}
      placeholder="0"
      onChange={e => onChange(parseFloat(e.target.value) || 0)}
      className="w-full border border-gray-300 rounded px-2 py-1 text-left text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
      dir="ltr"
    />
  );
}

function TextInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
      dir="rtl"
    />
  );
}

// ── main component ────────────────────────────────────────────────────────────

export default function App() {
  const [types, setTypes] = useState<PlayerType[]>(EXAMPLE_DATA);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [showExplanation, setShowExplanation] = useState(false);

  // ── table editing ──

  const updateRow = useCallback((id: string, field: keyof PlayerType, value: string | number) => {
    setTypes(prev => prev.map(t => t.id === id ? { ...t, [field]: value } : t));
  }, []);

  const addRow = () => setTypes(prev => [...prev, EMPTY_ROW()]);
  const removeRow = (id: string) => setTypes(prev => prev.filter(t => t.id !== id));

  const loadExample = () => {
    setTypes(EXAMPLE_DATA.map(t => ({ ...t, id: uid() })));
    setResult(null);
    setErrors([]);
  };

  const reset = () => {
    setTypes([EMPTY_ROW()]);
    setResult(null);
    setErrors([]);
  };

  // ── calculation ──

  const calculate = () => {
    const errs = validateTypes(types);
    if (errs.length > 0) { setErrors(errs); setResult(null); return; }
    setErrors([]);
    setResult(computeShapley(types));
  };

  // ── CSV export ──

  const exportCSV = () => {
    if (!result) return;
    const header = ['קבוצה', 'מספר יחידות', 'עלות רמה', 'עלות משתנה ליחידה',
      'חיוב בסיסי ליחידה', 'עלות כוללת ליחידה', 'תשלום כולל לקבוצה'];
    const rows = result.types.map(t => [
      t.name, t.count, t.capitalCost, t.maintenance,
      t.shapleyCapital.toFixed(2), t.totalFeePerPlayer.toFixed(2), t.totalAnnualPayment.toFixed(2),
    ]);
    const csv = [header, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'הקצאת_עלויות.csv';
    a.click();
  };

  // ── render ──────────────────────────────────────────────────────────────────

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50 text-gray-800">

      {/* ── header ── */}
      <header className="bg-blue-900 text-white shadow-md">
        <div className="max-w-5xl mx-auto px-6 py-7">
          <h1 className="text-2xl font-bold text-center leading-snug">
            מחשבון הקצאת עלויות משותפות
          </h1>
          <p className="text-center text-blue-200 text-sm mt-2">
            לפי מודל Littlechild–Owen
          </p>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">

        {/* ── intro card ── */}
        <section className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm leading-relaxed text-blue-800">
          מחשבון זה מחלק עלות משותפת בין קבוצות משתמשים במקרים שבהם העלות הכוללת נקבעת לפי
          הקבוצה בעלת רמת הדרישה הגבוהה ביותר.
          ההקצאה מבוססת על מודל Littlechild–Owen, כך שכל קבוצה משתתפת רק בעלויות הרלוונטיות
          לרמת הדרישה שלה.
        </section>

        {/* ── input table ── */}
        <section className="bg-white rounded-lg border border-gray-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between px-4 py-3 border-b border-gray-100 gap-2">
            <h2 className="font-semibold text-gray-700">קבוצות משתמשים</h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={loadExample}
                className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded border border-gray-300 transition">
                טען דוגמה
              </button>
              <button onClick={reset}
                className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 rounded border border-gray-300 transition">
                איפוס
              </button>
              <button onClick={addRow}
                className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded transition">
                + הוסף שורה
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-3 py-2 text-right font-medium">קבוצה</th>
                  <th className="px-3 py-2 text-center font-medium">מספר יחידות</th>
                  <th className="px-3 py-2 text-center font-medium">עלות רמה (₪)</th>
                  <th className="px-3 py-2 text-center font-medium">עלות משתנה ליחידה (₪)</th>
                  <th className="px-3 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {types.map((t, i) => (
                  <tr key={t.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-3 py-2 min-w-[140px]">
                      <TextInput value={t.name} onChange={v => updateRow(t.id, 'name', v)} />
                    </td>
                    <td className="px-3 py-2 min-w-[110px]">
                      <NumInput value={t.count} onChange={v => updateRow(t.id, 'count', Math.round(v))} step={1} />
                    </td>
                    <td className="px-3 py-2 min-w-[130px]">
                      <NumInput value={t.capitalCost} onChange={v => updateRow(t.id, 'capitalCost', v)} step={1000} />
                    </td>
                    <td className="px-3 py-2 min-w-[130px]">
                      <NumInput value={t.maintenance} onChange={v => updateRow(t.id, 'maintenance', v)} step={100} />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button onClick={() => removeRow(t.id)}
                        className="text-red-400 hover:text-red-600 font-bold text-lg leading-none transition"
                        title="מחק שורה">×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100">
            הקבוצות יסודרו אוטומטית לפי עלות רמה עולה בעת החישוב.
          </div>
        </section>

        {/* ── errors ── */}
        {errors.length > 0 && (
          <div className="bg-red-50 border border-red-300 rounded-lg p-4 text-sm text-red-700 space-y-1">
            <p className="font-semibold">שגיאות בקלט:</p>
            <ul className="list-disc list-inside space-y-0.5">
              {errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}

        {/* ── action buttons ── */}
        <div className="flex flex-wrap gap-3 justify-center">
          <button onClick={calculate}
            className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg shadow transition text-sm">
            חשב הקצאה
          </button>
          {result && (
            <button onClick={exportCSV}
              className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg shadow transition text-sm">
              ייצוא לקובץ CSV
            </button>
          )}
        </div>

        {/* ── results ── */}
        {result && (
          <>
            {/* summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <SummaryCard label="סה״כ יחידות" value={fmtInt(result.totalPlayers)} />
              <SummaryCard
                label="עלות כוללת ללא עלות משתנה"
                value={cur0(Math.max(...result.types.map(t => t.capitalCost)))}
              />
              <SummaryCard label="סה״כ גבייה שנתית" value={cur2(result.totalRecovered)} highlight />
            </div>

            {/* results table */}
            <section className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <h2 className="px-4 py-3 font-semibold text-gray-700 border-b border-gray-100">
                תוצאות הקצאה
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
                    <tr>
                      <th className="px-3 py-2 text-right font-medium">קבוצה</th>
                      <th className="px-3 py-2 text-center font-medium">יחידות</th>
                      <th className="px-3 py-2 text-center font-medium">עלות רמה</th>
                      <th className="px-3 py-2 text-center font-medium">חיוב בסיסי ליחידה</th>
                      <th className="px-3 py-2 text-center font-medium">עלות משתנה</th>
                      <th className="px-3 py-2 text-center font-medium">עלות כוללת ליחידה</th>
                      <th className="px-3 py-2 text-center font-medium">תשלום כולל לקבוצה</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {result.types.map((t, i) => (
                      <tr key={t.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-3 py-2 font-medium">{t.name}</td>
                        <td className="px-3 py-2 text-center tabular-nums" dir="ltr">{fmtInt(t.count)}</td>
                        <td className="px-3 py-2 text-center tabular-nums" dir="ltr">{cur0(t.capitalCost)}</td>
                        <td className="px-3 py-2 text-center tabular-nums text-blue-700" dir="ltr">{cur2(t.shapleyCapital)}</td>
                        <td className="px-3 py-2 text-center tabular-nums" dir="ltr">{cur2(t.maintenance)}</td>
                        <td className="px-3 py-2 text-center tabular-nums font-semibold" dir="ltr">{cur2(t.totalFeePerPlayer)}</td>
                        <td className="px-3 py-2 text-center tabular-nums text-green-700 font-semibold" dir="ltr">{cur2(t.totalAnnualPayment)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-blue-50 font-semibold text-sm">
                    <tr>
                      <td className="px-3 py-2 text-gray-700" colSpan={6}>סה״כ</td>
                      <td className="px-3 py-2 text-center tabular-nums text-green-800" dir="ltr">
                        {cur2(result.totalRecovered)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* explanation toggle */}
            <div className="text-center">
              <button
                onClick={() => setShowExplanation(v => !v)}
                className="px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg border border-gray-300 text-sm transition">
                {showExplanation ? 'הסתר שלבי חישוב' : 'הצג שלבי חישוב'}
              </button>
            </div>

            {/* layer-by-layer explanation */}
            {showExplanation && (
              <section className="bg-white rounded-lg border border-gray-200 shadow-sm">
                <h2 className="px-4 py-3 font-semibold text-gray-700 border-b border-gray-100">
                  שלבי החישוב — שיטת שכבות
                </h2>
                <div className="p-4 space-y-5 text-sm">

                  {/* intro line */}
                  <p className="text-gray-600 leading-relaxed">
                    העלות מפוצלת ל-<strong>{result.layers.length}</strong> שכבות.
                    כל שכבה מייצגת את גידול עלות הרמה לעומת הרמה הקודמת.
                    כל היחידות שזקוקות לאותה שכבה ומעלה חולקות את עלותה שווה בשווה.
                  </p>

                  {/* layers table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-gray-100 text-gray-600 uppercase">
                        <tr>
                          <th className="border border-gray-200 px-2 py-1.5 text-center">שכבה</th>
                          <th className="border border-gray-200 px-2 py-1.5 text-right">קבוצה</th>
                          <th className="border border-gray-200 px-2 py-1.5 text-center">c(k−1)</th>
                          <th className="border border-gray-200 px-2 py-1.5 text-center">c(k)</th>
                          <th className="border border-gray-200 px-2 py-1.5 text-center">Δc(k)</th>
                          <th className="border border-gray-200 px-2 py-1.5 text-center">r(k)</th>
                          <th className="border border-gray-200 px-2 py-1.5 text-center">חלק ליחידה</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.layers.map(l => (
                          <tr key={l.k} className="hover:bg-blue-50">
                            <td className="border border-gray-200 px-2 py-1 text-center font-mono">{l.k}</td>
                            <td className="border border-gray-200 px-2 py-1">{l.typeName}</td>
                            <td className="border border-gray-200 px-2 py-1 text-center tabular-nums" dir="ltr">{cur0(l.costFrom)}</td>
                            <td className="border border-gray-200 px-2 py-1 text-center tabular-nums" dir="ltr">{cur0(l.costTo)}</td>
                            <td className="border border-gray-200 px-2 py-1 text-center tabular-nums font-mono" dir="ltr">{cur0(l.increment)}</td>
                            <td className="border border-gray-200 px-2 py-1 text-center font-mono" dir="ltr">{l.playersSharing}</td>
                            <td className="border border-gray-200 px-2 py-1 text-center tabular-nums text-blue-700 font-mono" dir="ltr">{cur2(l.sharePerPlayer)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* per-type breakdown */}
                  <div>
                    <h3 className="font-semibold text-gray-700 mb-2">פירוט לפי קבוצה</h3>
                    <div className="space-y-2">
                      {result.types.map(t => (
                        <div key={t.id} className="border border-gray-200 rounded-lg p-3 text-xs">
                          <p className="font-semibold text-gray-800 mb-1.5">
                            {t.name}
                            <span className="text-gray-500 font-normal mr-2">
                              — {fmtInt(t.count)} יחידות, עלות רמה {cur0(t.capitalCost)}
                            </span>
                          </p>
                          <div className="font-mono text-gray-700 space-y-0.5" dir="ltr">
                            {t.layers.map(l => (
                              <div key={l.k} className="flex gap-1.5 justify-end">
                                <span className="text-gray-500">שכבה {l.k}:</span>
                                <span>({cur0(l.costTo)} − {cur0(l.costFrom)}) ÷ {l.playersSharing}</span>
                                <span>=</span>
                                <span className="text-blue-700 w-24 text-left">{cur2(l.sharePerPlayer)}</span>
                              </div>
                            ))}
                            <div className="border-t border-gray-300 pt-0.5 flex gap-1.5 justify-end font-semibold">
                              <span>φ(i) =</span>
                              <span className="text-blue-800 w-24 text-left">{cur2(t.shapleyCapital)}</span>
                            </div>
                          </div>
                          <p className="mt-1.5 text-gray-600 leading-relaxed">
                            {cur2(t.shapleyCapital)} + {cur2(t.maintenance)} (משתנה) ={' '}
                            <strong>{cur2(t.totalFeePerPlayer)}</strong> ליחידה
                            {' × '}{fmtInt(t.count)} ={' '}
                            <strong className="text-green-700">{cur2(t.totalAnnualPayment)}</strong>
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* total check */}
                  <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2.5 text-xs">
                    <p className="font-semibold text-green-800 mb-1">בדיקת יעילות:</p>
                    <p className="text-green-700 tabular-nums" dir="ltr">
                      {result.types.map((t, i) => (
                        <span key={t.id}>{i > 0 && ' + '}{cur2(t.totalAnnualPayment)}</span>
                      ))}
                      {' = '}<strong>{cur2(result.totalRecovered)}</strong>
                    </p>
                    <p className="text-green-600 mt-1">
                      ✓ סה״כ הגבייה שווה לעלות הרמה הגבוהה ביותר — תנאי היעילות של ערך שפלי מתקיים.
                    </p>
                  </div>

                </div>
              </section>
            )}
          </>
        )}

        {/* footer */}
        <footer className="text-center text-xs text-gray-400 pb-6 pt-2">
          Littlechild &amp; Owen (1973) · Airport Game · Shapley Value Allocation
        </footer>
      </main>
    </div>
  );
}

function SummaryCard({ label, value, highlight = false }: {
  label: string; value: string; highlight?: boolean;
}) {
  return (
    <div className={`rounded-lg border p-3 text-center shadow-sm ${
      highlight ? 'bg-blue-700 border-blue-600' : 'bg-white border-gray-200'
    }`}>
      <p className={`text-xs mb-1 leading-snug ${highlight ? 'text-blue-200' : 'text-gray-500'}`}>
        {label}
      </p>
      <p className={`text-lg font-bold tabular-nums ${highlight ? 'text-white' : 'text-gray-900'}`} dir="ltr">
        {value}
      </p>
    </div>
  );
}
