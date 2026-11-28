import React from 'react';
import { Box, Typography } from '@mui/material';
import logo from '../assets/logo.png';

const brand = '#0d5c45';
const ink = '#18342b';

function money(value) {
  return `\u20B9 ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))}`;
}

function date(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
}

export default function InvoiceDocument({ sale = {}, items = [], invoiceRef = null }) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.amount ?? Number(item.qty || 0) * Number(item.rate || 0)), 0);
  const total = Number(sale.total_amount ?? subtotal);
  const address = [sale.address, sale.city].filter(Boolean).join(', ');

  return (
    <div ref={invoiceRef} className="invoice-printable" style={{ width: '794px', background: '#fff', color: ink }}>
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          body * { visibility: hidden !important; }
          .invoice-printable, .invoice-printable * { visibility: visible !important; }
          .invoice-printable { position: absolute !important; inset: 0 auto auto 0; width: 100% !important; box-shadow: none !important; }
        }
      `}</style>

      <Box sx={{ border: '1px solid #dce7e1', boxShadow: '0 16px 44px rgba(18, 53, 42, .12)' }}>
        <Box sx={{ px: 4, py: 2.5, bgcolor: brand, color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.25 }}>
            <Box
              component="img"
              src={logo}
              alt="New Jai Kisan"
              sx={{
                width: 66,
                height: 66,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2.5px solid #fff',
                bgcolor: '#fff',
                boxShadow: '0 4px 14px rgba(0,0,0,.2)',
                flexShrink: 0,
              }}
            />
            <Box>
              <Typography sx={{ fontSize: 25, fontWeight: 800, letterSpacing: '-.5px', lineHeight: 1.15 }}>NEW JAI KISAN</Typography>
              <Typography sx={{ fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', opacity: .9, fontWeight: 600 }}>AGRICULTURAL IMPLEMENTS & MACHINERY</Typography>
              <Typography sx={{ fontSize: 11, opacity: .9, fontWeight: 500, mt: 0.2 }}>शेतीची प्रगती, आमची बांधिलकी</Typography>
            </Box>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontSize: 22, fontWeight: 700, letterSpacing: 1.5 }}>TAX INVOICE</Typography>
            <Typography sx={{ mt: .4, fontSize: 12, opacity: .86 }}>Invoice {sale.invoice_no || '—'}</Typography>
          </Box>
        </Box>

        <Box sx={{ height: 5, bgcolor: '#d5a535' }} />
        <Box sx={{ p: 4 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, pb: 3, borderBottom: '1px solid #dce7e1' }}>
            <Box>
              <Typography className="invoice-label">Billed to</Typography>
              <Typography sx={{ mt: .7, fontWeight: 800, fontSize: 16 }}>{sale.customer_name || 'Walk-in customer'}</Typography>
              <Typography sx={{ mt: .4, color: '#62756d', fontSize: 12 }}>Payment method: {sale.payment_type || 'Cash'}</Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: .7, alignContent: 'start', fontSize: 12 }}>
              <Typography className="invoice-label">Invoice date</Typography><Typography>{date(sale.created_at)}</Typography>
              <Typography className="invoice-label">Reference</Typography><Typography>{sale.invoice_no || '—'}</Typography>
              <Typography className="invoice-label">Fulfilled by</Typography><Typography>{sale.franchise_name || 'JayKisan'}</Typography>
            </Box>
          </Box>

          <Box sx={{ my: 3, border: '1px solid #dce7e1' }}>
            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <Box component="thead" sx={{ bgcolor: '#edf4ef' }}>
                <Box component="tr">
                  {['#', 'Description', 'Size', 'Qty', 'Rate', 'Amount'].map((label, index) => (
                    <Box component="th" key={label} sx={{ py: 1.25, px: 1.5, color: '#315349', fontWeight: 800, textAlign: index > 2 ? 'right' : 'left', borderBottom: '1px solid #dce7e1' }}>{label}</Box>
                  ))}
                </Box>
              </Box>
              <Box component="tbody">
                {items.map((item, index) => (
                  <Box component="tr" key={`${item.id || item.product_model_id}-${index}`}>
                    <Box component="td" sx={{ p: 1.5, borderBottom: '1px solid #e7eeea', color: '#687b73' }}>{index + 1}</Box>
                    <Box component="td" sx={{ p: 1.5, borderBottom: '1px solid #e7eeea', fontWeight: 700 }}>{item.product_name || item.model_name || 'Product'}{item.model_name && item.product_name ? ` — ${item.model_name}` : ''}</Box>
                    <Box component="td" sx={{ p: 1.5, borderBottom: '1px solid #e7eeea', color: '#526860' }}>{item.size || '—'}</Box>
                    <Box component="td" sx={{ p: 1.5, borderBottom: '1px solid #e7eeea', textAlign: 'right' }}>{item.qty || 0}</Box>
                    <Box component="td" sx={{ p: 1.5, borderBottom: '1px solid #e7eeea', textAlign: 'right' }}>{money(item.rate)}</Box>
                    <Box component="td" sx={{ p: 1.5, borderBottom: '1px solid #e7eeea', textAlign: 'right', fontWeight: 700 }}>{money(item.amount ?? Number(item.qty || 0) * Number(item.rate || 0))}</Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 3, alignItems: 'end' }}>
            <Box sx={{ maxWidth: 350 }}>
              <Typography className="invoice-label">Seller</Typography>
              <Typography sx={{ mt: .7, fontWeight: 700, fontSize: 13 }}>{sale.franchise_name || 'JayKisan'}</Typography>
              {address && <Typography sx={{ mt: .25, color: '#62756d', fontSize: 12 }}>{address}</Typography>}
              {sale.mobile && <Typography sx={{ mt: .25, color: '#62756d', fontSize: 12 }}>Phone: {sale.mobile}</Typography>}
            </Box>
            <Box sx={{ minWidth: 275 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', px: 1.5, py: 1, fontSize: 13 }}><span>Subtotal</span><strong>{money(subtotal)}</strong></Box>
              <Box sx={{ mt: .5, px: 1.5, py: 1.35, display: 'flex', justifyContent: 'space-between', bgcolor: brand, color: '#fff' }}>
                <Typography sx={{ fontWeight: 800, fontSize: 15 }}>Total payable</Typography><Typography sx={{ fontWeight: 800, fontSize: 16 }}>{money(total)}</Typography>
              </Box>
            </Box>
          </Box>
        </Box>
        <Box sx={{ px: 4, py: 2, bgcolor: '#f5f8f6', borderTop: '1px solid #dce7e1', color: '#5d7168', fontSize: 10.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box component="img" src={logo} alt="" sx={{ width: 18, height: 18, borderRadius: '50%' }} />
            <span>Thank you for choosing New Jai Kisan.</span>
          </Box>
          <span>This is a computer-generated invoice.</span>
        </Box>
      </Box>
    </div>
  );
}
