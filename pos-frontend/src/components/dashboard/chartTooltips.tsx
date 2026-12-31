/* eslint-disable react-refresh/only-export-components */
import { rupees } from "../../utils/money";

export interface TopDish {
  name: string;
  totalRevenue: number;
  totalQuantity: number;
  orderCount: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const FinancialTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="surface rounded-xl px-4 py-3 text-xs space-y-1.5 border border-dhaba-border/30">
      <p className="font-bold text-dhaba-muted mb-2">{label}</p>
      {payload.map((p: { name: string; value: number; color: string }) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-dhaba-muted capitalize">{p.name}:</span>
          <span className="font-bold text-dhaba-text">{rupees(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const OrdersTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="surface rounded-xl px-4 py-3 text-xs border border-dhaba-border/30">
      <p className="font-bold text-dhaba-muted mb-2">{label}</p>
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-dhaba-accent" />
        <span className="text-dhaba-muted">Orders:</span>
        <span className="font-bold text-dhaba-text">{payload[0].value}</span>
      </div>
    </div>
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DishTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as TopDish;
  return (
    <div className="surface rounded-xl px-4 py-3 text-xs space-y-1.5 border border-dhaba-border/30">
      <p className="font-bold text-dhaba-text mb-2 max-w-[160px] truncate">{d.name}</p>
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-dhaba-accent" />
        <span className="text-dhaba-muted">Revenue:</span>
        <span className="font-bold text-dhaba-text">{rupees(d.totalRevenue)}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-dhaba-warning" />
        <span className="text-dhaba-muted">Qty sold:</span>
        <span className="font-bold text-dhaba-text">{d.totalQuantity}</span>
      </div>
    </div>
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const PaymentTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="surface rounded-xl px-4 py-3 text-xs border border-dhaba-border/30">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full" style={{ background: p.payload.fill }} />
        <span className="text-dhaba-muted capitalize">{p.name}:</span>
        <span className="font-bold text-dhaba-text">{p.value} orders</span>
      </div>
    </div>
  );
};
