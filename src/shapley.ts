/**
 * Littlechild-Owen (1973) Airport Game – Special-Case Shapley Value
 *
 * Setup:
 *   - N player types, sorted by capital cost: c_1 <= c_2 <= ... <= c_N
 *   - Each type i has n_i players and maintenance cost m_i per player
 *   - Coalition cost = max capital cost in coalition (runway must serve the largest plane)
 *
 * The Shapley value for any player of type i is:
 *
 *   phi_i = sum_{k=1}^{i} (c_k - c_{k-1}) / r_k
 *
 * where:
 *   c_0 = 0  (boundary condition)
 *   r_k = n_k + n_{k+1} + ... + n_N  (number of players who need at least tier k)
 *
 * Interpretation: we decompose the runway cost into layers.
 * Layer k has cost increment (c_k - c_{k-1}).
 * All r_k players who need at least that layer share it equally.
 * A type-i player pays for layers 1..i only.
 */

export interface PlayerType {
  id: string;
  name: string;
  count: number;       // n_i
  capitalCost: number; // c_i
  maintenance: number; // m_i (per player, annual)
}

export interface LayerDetail {
  k: number;           // layer index (1-based)
  typeName: string;    // name of type k
  costFrom: number;    // c_{k-1}
  costTo: number;      // c_k
  increment: number;   // c_k - c_{k-1}
  playersSharing: number; // r_k
  sharePerPlayer: number; // increment / r_k
}

export interface TypeResult {
  id: string;
  name: string;
  count: number;
  capitalCost: number;
  maintenance: number;
  shapleyCapital: number;  // phi_i = cumulative layer shares
  totalFeePerPlayer: number; // shapleyCapital + maintenance
  totalAnnualPayment: number; // totalFeePerPlayer * count
  layers: LayerDetail[];     // layers this type pays for
}

export interface CalcResult {
  types: TypeResult[];
  layers: LayerDetail[];    // all layers (one per type)
  totalRecovered: number;
  totalPlayers: number;
}

export function computeShapley(rawTypes: PlayerType[]): CalcResult {
  // Sort types by capital cost ascending; ties broken by name
  const types = [...rawTypes].sort((a, b) =>
    a.capitalCost !== b.capitalCost
      ? a.capitalCost - b.capitalCost
      : a.name.localeCompare(b.name)
  );

  const N = types.length;

  // Precompute r_k: number of players needing at least layer k
  // r_k = sum of counts for type k..N (1-based indexing → types[k-1]..types[N-1])
  const r: number[] = new Array(N);
  let runningSum = 0;
  for (let k = N - 1; k >= 0; k--) {
    runningSum += types[k].count;
    r[k] = runningSum;
  }

  // Build layer details (one layer per type)
  const allLayers: LayerDetail[] = types.map((t, idx) => {
    const prevCost = idx === 0 ? 0 : types[idx - 1].capitalCost;
    const increment = t.capitalCost - prevCost;
    const playersSharing = r[idx];
    return {
      k: idx + 1,
      typeName: t.name,
      costFrom: prevCost,
      costTo: t.capitalCost,
      increment,
      playersSharing,
      sharePerPlayer: playersSharing > 0 ? increment / playersSharing : 0,
    };
  });

  // Compute Shapley value for each type
  const typeResults: TypeResult[] = types.map((t, i) => {
    // Type i pays for layers 1..i+1 (0-indexed: 0..i)
    const myLayers = allLayers.slice(0, i + 1);
    const shapleyCapital = myLayers.reduce((sum, l) => sum + l.sharePerPlayer, 0);
    const totalFeePerPlayer = shapleyCapital + t.maintenance;
    return {
      id: t.id,
      name: t.name,
      count: t.count,
      capitalCost: t.capitalCost,
      maintenance: t.maintenance,
      shapleyCapital,
      totalFeePerPlayer,
      totalAnnualPayment: totalFeePerPlayer * t.count,
      layers: myLayers,
    };
  });

  const totalRecovered = typeResults.reduce((s, r) => s + r.totalAnnualPayment, 0);
  const totalPlayers = types.reduce((s, t) => s + t.count, 0);

  return { types: typeResults, layers: allLayers, totalRecovered, totalPlayers };
}

/** Validate input types; returns array of error messages (empty = valid) */
export function validateTypes(types: PlayerType[]): string[] {
  const errors: string[] = [];
  if (types.length === 0) {
    errors.push('יש להזין לפחות סוג משתמש אחד.');
    return errors;
  }
  types.forEach((t, i) => {
    const row = `שורה ${i + 1}`;
    if (!t.name.trim()) errors.push(`${row}: שם הסוג חסר.`);
    if (!Number.isFinite(t.count) || t.count <= 0 || !Number.isInteger(t.count))
      errors.push(`${row}: מספר המשתמשים חייב להיות מספר שלם חיובי.`);
    if (!Number.isFinite(t.capitalCost) || t.capitalCost < 0)
      errors.push(`${row}: עלות ההון חייבת להיות מספר אי-שלילי.`);
    if (!Number.isFinite(t.maintenance) || t.maintenance < 0)
      errors.push(`${row}: עלות התחזוקה חייבת להיות מספר אי-שלילי.`);
  });
  return errors;
}
