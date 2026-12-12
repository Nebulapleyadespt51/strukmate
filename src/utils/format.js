export function formatIDR(amount, currency = "IDR") {
  const num = Math.round(Number(amount) || 0);
  if (currency && currency !== "IDR") {
    return `${currency} ${num.toLocaleString("id-ID")}`;
  }
  return `Rp ${num.toLocaleString("id-ID")}`;
}

/**
 * Compute fair proportional split bill per participant.
 * - Each item's totalPrice is split equally among assigned participants.
 * - Tax, Service Charge, and Discount are distributed proportionally based on each person's item subtotal.
 */
export function calculateSplitBill(receipt, participants, assignments) {
  if (!receipt || !participants.length) return [];

  const personSubtotals = {};
  const personItems = {};
  participants.forEach((p) => {
    personSubtotals[p] = 0;
    personItems[p] = [];
  });

  let assignedSubtotal = 0;

  (receipt.items || []).forEach((item) => {
    const assigned = (assignments[item.id] || []).filter((p) => participants.includes(p));
    const targets = assigned.length > 0 ? assigned : participants;
    const share = (Number(item.totalPrice) || 0) / targets.length;

    targets.forEach((person) => {
      personSubtotals[person] += share;
      personItems[person].push({
        name: item.name,
        share,
        sharedWith: targets.length,
      });
    });
    assignedSubtotal += Number(item.totalPrice) || 0;
  });

  const tax = Number(receipt.tax) || 0;
  const service = Number(receipt.serviceCharge) || 0;
  const discount = Number(receipt.discount) || 0;
  const extraNet = tax + service - discount;

  return participants.map((person) => {
    const sub = personSubtotals[person] || 0;
    const ratio = assignedSubtotal > 0 ? sub / assignedSubtotal : 1 / participants.length;
    const extraShare = extraNet * ratio;
    const total = Math.max(0, Math.round(sub + extraShare));
    return {
      name: person,
      subtotal: Math.round(sub),
      taxAndService: Math.round((tax + service) * ratio),
      discountShare: Math.round(discount * ratio),
      total,
      items: personItems[person],
    };
  });
}

export function buildWhatsAppSummary(receipt, splitResults) {
  const lines = [
    `🧾 *Split Bill — ${receipt.merchantName}*`,
    `📅 Tanggal: ${receipt.date}`,
    `💰 Total Struk: ${formatIDR(receipt.grandTotal, receipt.currency)}`,
    `────────────────────`,
  ];

  splitResults.forEach((p) => {
    lines.push(`👤 *${p.name}*: *${formatIDR(p.total, receipt.currency)}*`);
    if (p.items.length > 0) {
      const itemNames = p.items
        .map((i) => `${i.name}${i.sharedWith > 1 ? ` (÷${i.sharedWith})` : ""}`)
        .join(", ");
      lines.push(`   • ${itemNames}`);
    }
  });

  lines.push(`────────────────────`);
  lines.push(`✨ Dihitung adil (termasuk pajak/service proporsional) pakai *StrukMate AI*`);
  return lines.join("\n");
}
