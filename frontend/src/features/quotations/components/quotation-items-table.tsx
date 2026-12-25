import { calculateTotals, formatMoney } from "@/features/quotations/quotation-utils";
import type { QuotationItem } from "@/types/quotation";
import type { RfqItem } from "@/types/rfq";

/** Read-only prices of one quotation version, with totals. */
export function QuotationItemsTable({
  items,
  rfqItems = [],
}: {
  items: QuotationItem[];
  rfqItems?: RfqItem[];
}) {
  const requested = (item: QuotationItem) =>
    rfqItems.find((rfqItem) => String(rfqItem.id) === String(item.rfq_item_id));

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Item</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Quantity</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Unit price</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Tax</th>
              <th scope="col" className="px-3 py-2 font-medium">Lead time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {items.map((item) => {
              const rfqItem = requested(item);
              const isShort =
                rfqItem && item.offered_quantity < Number(rfqItem.required_quantity);
              return (
                <tr key={item.id}>
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {rfqItem?.product_name || `RFQ item ${item.rfq_item_id}`}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {item.offered_quantity.toLocaleString()} {rfqItem?.unit}
                    {isShort && (
                      <span className="block text-xs text-amber-800">
                        {Number(rfqItem.required_quantity).toLocaleString()} requested
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {formatMoney(item.unit_price, item.currency)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{item.tax_percent ?? 0}%</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {item.lead_time_days === null
                      ? "Not provided"
                      : `${item.lead_time_days} ${item.lead_time_days === 1 ? "day" : "days"}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <QuotationTotals items={items} />
    </div>
  );
}

export function QuotationTotals({
  items,
}: {
  items: Parameters<typeof calculateTotals>[0];
}) {
  return (
    <div className="space-y-3 border-t border-slate-200 bg-slate-50 px-3 py-3">
      {calculateTotals(items).map((total) => (
        <dl key={total.currency} className="ml-auto max-w-xs space-y-1 text-sm tabular-nums text-slate-700">
          <div className="flex justify-between gap-6">
            <dt>Subtotal</dt>
            <dd>{formatMoney(total.subtotal, total.currency)}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt>Tax</dt>
            <dd>{formatMoney(total.tax, total.currency)}</dd>
          </div>
          <div className="flex justify-between gap-6 font-semibold text-slate-950">
            <dt>Total</dt>
            <dd>{formatMoney(total.total, total.currency)}</dd>
          </div>
        </dl>
      ))}
    </div>
  );
}
