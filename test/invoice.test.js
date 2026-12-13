const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

const items = [
  {id: 1, name: 'Rice', hsn: '1006', price: 500, qty: 1},
  {id: 2, name: 'Ghee', hsn: '0405', price: 500, qty: 1}
];

test('Checkout applies SAVE10 before HSN-based GST', () => {
  const result = pricing.computeTotals(items, 'SAVE10');
  assert.equal(result.subtotal, 1000);
  assert.equal(result.discount, 100);
  assert.equal(result.tax, 76.5);
  assert.equal(result.total, 976.5);
  assert.equal(result.cgst, 38.25);
  assert.equal(result.sgst, 38.25);
});

test('Checkout resolves correct GST slabs', () => {
  const result = pricing.computeTotals(items, 'SAVE10');
  assert.equal(result.lines[0].gstPercent, 5);
  assert.equal(result.lines[1].gstPercent, 12);
  assert.equal(result.lines[0].tax, 22.5);
  assert.equal(result.lines[1].tax, 54);
});

test('Invoice preserves subtotal and item details', () => {
  const result = invoice.computeInvoiceFigures({items});
  assert.equal(result.subtotal, 1000);
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].name, 'Rice');
  assert.equal(result.rows[1].name, 'Ghee');
  assert.equal(result.discount, 0);
});

test('Invoice uses default GST when HSN and rate are absent', () => {
  const result = invoice.computeInvoiceFigures({
    items: [{name: 'Sample', price: 100, qty: 1}]
  });
  assert.equal(result.tax, 18);
  assert.equal(result.total, 118);
});

test('Regression: invoice must match checkout GST, discount and total', () => {
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const bill = invoice.computeInvoiceFigures({
    items,
    coupon: 'SAVE10',
    total: checkout.total
  });

  assert.deepEqual(
    {
      discount: bill.discount,
      tax: bill.tax,
      total: bill.total,
      cgst: bill.cgst,
      sgst: bill.sgst,
      rates: bill.rows.map(row => row.gstPercent),
      lineTaxes: bill.rows.map(row => row.lineTax)
    },
    {
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      rates: [5, 12],
      lineTaxes: [22.5, 54]
    }
  );
});
