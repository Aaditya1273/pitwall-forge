/** Amounts are whole cents. */
export const invoiceTotal = (lines) => lines.reduce((sum, l) => sum + l.amountCents * l.quantity, 0);
