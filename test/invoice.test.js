const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Stored order lines have price, qty, and HSN; gstRate is not set by checkout.
// Null preserves the current fallback path in invoice.js and HSN lookup in tax.js.
function item(id, sku, name, hsn, price, qty) {
  return {
    id: id,
    sku: sku,
    name: name,
    hsn: hsn,
    price: price,
    qty: qty,
    gstRate: null
  };
}

function assertCurrentFigures(order, expectedInvoice, expectedCheckout) {
  const actualInvoice = invoice.computeInvoiceFigures(order);
  const actualCheckout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: actualInvoice.subtotal,
    discount: actualInvoice.discount,
    tax: actualInvoice.tax,
    cgst: actualInvoice.cgst,
    sgst: actualInvoice.sgst,
    total: actualInvoice.total,
    rowGstPercent: actualInvoice.rows.map(function (row) { return row.gstPercent; }),
    rowTax: actualInvoice.rows.map(function (row) { return row.lineTax; })
  }, expectedInvoice);

  assert.deepEqual({
    subtotal: actualCheckout.subtotal,
    discount: actualCheckout.discount,
    tax: actualCheckout.tax,
    cgst: actualCheckout.cgst,
    sgst: actualCheckout.sgst,
    total: actualCheckout.total,
    rowGstPercent: actualCheckout.lines.map(function (line) { return line.gstPercent; }),
    rowTax: actualCheckout.lines.map(function (line) { return line.tax; })
  }, expectedCheckout);
}

test('invoice matches checkout totals for a capped SAVE10 order', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      item(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)
    ]
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const actualInvoice = invoice.computeInvoiceFigures(order);
  const checkoutFigures = {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    rowGstPercent: checkout.lines.map(function (line) { return line.gstPercent; }),
    rowTax: checkout.lines.map(function (line) { return line.tax; })
  };
  const invoiceFigures = {
    subtotal: actualInvoice.subtotal,
    discount: actualInvoice.discount,
    tax: actualInvoice.tax,
    cgst: actualInvoice.cgst,
    sgst: actualInvoice.sgst,
    total: actualInvoice.total,
    rowGstPercent: actualInvoice.rows.map(function (row) { return row.gstPercent; }),
    rowTax: actualInvoice.rows.map(function (row) { return row.lineTax; })
  };

  assert.deepEqual(checkoutFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rowGstPercent: [5],
    rowTax: [104.5]
  });
  assert.deepEqual(invoiceFigures, checkoutFigures);
});

test('CURRENT BEHAVIOUR: #1001 invoice uses checkout HSN rates', function () {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      item(8, 'BEV-001', 'Assam CTC Masala Chai 250g', '0902', 140, 2),
      item(2, 'GRN-002', 'Unpolished Toor Dal 1kg', '0713', 165, 2)
    ]
  };

  assertCurrentFigures(order,
    {
      subtotal: 610,
      discount: 0,
      tax: 66.9,
      cgst: 33.45,
      sgst: 33.45,
      total: 676.9,
      rowGstPercent: [18, 5],
      rowTax: [50.4, 16.5]
    },
    {
      subtotal: 610,
      discount: 0,
      tax: 66.9,
      cgst: 33.45,
      sgst: 33.45,
      total: 676.9,
      rowGstPercent: [18, 5],
      rowTax: [50.4, 16.5]
    }
  );
});

test('CURRENT BEHAVIOUR: #1002 invoice matches checkout HSN tax and SAVE10 discount', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item(1, 'GRN-001', 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
      item(4, 'OIL-001', 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
    ]
  };

  assertCurrentFigures(order,
    {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      cgst: 22.95,
      sgst: 22.95,
      total: 963.9,
      rowGstPercent: [5, 5],
      rowTax: [28.8, 17.1]
    },
    {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      cgst: 22.95,
      sgst: 22.95,
      total: 963.9,
      rowGstPercent: [5, 5],
      rowTax: [28.8, 17.1]
    }
  );
});

test('CURRENT BEHAVIOUR: #1004 invoice honors the SAVE10 cap and HSN rate', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      item(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)
    ]
  };

  assertCurrentFigures(order,
    {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rowGstPercent: [5],
      rowTax: [104.5]
    },
    {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rowGstPercent: [5],
      rowTax: [104.5]
    }
  );
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% items without a coupon', function () {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      item(8, 'BEV-001', 'Assam CTC Masala Chai 250g', '0902', 140, 1),
      item(12, 'BEV-003', 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
    ]
  };

  assertCurrentFigures(order,
    {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rowGstPercent: [18, 18],
      rowTax: [25.2, 64.8]
    },
    {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rowGstPercent: [18, 18],
      rowTax: [25.2, 64.8]
    }
  );
});



