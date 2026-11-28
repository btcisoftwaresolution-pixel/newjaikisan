import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import PrintIcon from '@mui/icons-material/Print';
import GetAppIcon from '@mui/icons-material/GetApp';
import InvoiceDocument from '../components/InvoiceDocument';
import { formatDate, formatLabel } from '../utils/display';
import ActionIconButton from '../components/ActionIconButton';
import logo from '../assets/logo.png';

export default function Sales() {
  const user = useSelector((state) => state.auth.user);
  const navigate = useNavigate();
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [rows, setRows] = useState([]);
  const [fr, setFr] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ franchise_id: '', customer_name: '', payment_type: 'Cash', product_model_id: '', qty: 1, rate: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', action: null });
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: null, customer_name: '', payment_type: 'Cash' });
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState(null);
  const [invoiceSale, setInvoiceSale] = useState(null);
  const [invoiceItems, setInvoiceItems] = useState([]);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const invoiceRef = useRef(null);

  const models = useMemo(() => products.filter((p) => p.model_id), [products]);
  const selected = models.find((m) => String(m.model_id) === String(form.product_model_id));

  const load = async () => {
    setLoading(true);
    try {
      const [salesRes, franchisesRes, productsRes] = await Promise.all([api.get('/sales'), api.get('/franchises'), api.get('/products')]);
      setRows(salesRes.data);
      setFr(franchisesRes.data);
      setProducts(productsRes.data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load sales');
    } finally {
      setLoading(false);
    }
  };

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    load();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setLoading(true);
    try {
      const payload = {
        customer_name: form.customer_name,
        payment_type: form.payment_type,
        items: [{ product_model_id: form.product_model_id, qty: Number(form.qty), rate: Number(form.rate) }],
      };
      if (isAdmin) payload.franchise_id = form.franchise_id;
      await api.post('/sales', payload);
      setMsg('Sale saved');
      setForm({ franchise_id: '', customer_name: '', payment_type: 'Cash', product_model_id: '', qty: 1, rate: '' });
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Save failed');
    } finally {
      setLoading(false);
    }
  }

  async function openInvoice(id) {
    setInvoiceLoading(true);
    setInvoiceOpen(true);
    setInvoiceId(id);
    setInvoiceSale(null);
    setInvoiceItems([]);
    try {
      const { data } = await api.get(`/sales/${id}`);
      setInvoiceSale(data.sale);
      setInvoiceItems(data.items || []);
    } catch (e) {
      setErr(e.response?.data?.message || 'Unable to load invoice details');
      setInvoiceSale(null);
      setInvoiceItems([]);
    } finally {
      setInvoiceLoading(false);
    }
  }

  function closeInvoice() {
    setInvoiceOpen(false);
    setInvoiceId(null);
    setInvoiceSale(null);
    setInvoiceItems([]);
    setInvoiceLoading(false);
  }

  function printInvoice() {
    if (!invoiceRef.current) return;
    const styleId = 'invoice-print-styles';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.innerHTML = `
        @page { size: A4 portrait; margin: 20mm; }
        @media print {
          body * { visibility: hidden !important; }
          .invoice-printable, .invoice-printable * { visibility: visible !important; }
          .invoice-printable { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `;
      document.head.appendChild(styleEl);
    }
    window.print();
  }

  function downloadPdf() {
    if (!invoiceId) return;
    const token = localStorage.getItem('token');
    const base = api.defaults.baseURL.replace(/\/$/, '');
    const url = `${base}/sales/${invoiceId}/invoice.pdf${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoiceSale?.invoice_no || 'jaykisan-invoice'}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function openEdit(row) {
    setEditForm({ id: row.id, customer_name: row.customer_name || '', payment_type: row.payment_type || 'Cash' });
    setEditOpen(true);
  }

  async function deleteSale(id) {
    setMsg('');
    setErr('');
    setBusyId(id);
    try {
      await api.delete(`/sales/${id}`);
      setMsg('Sale deleted');
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Delete failed');
    } finally {
      setBusyId(null);
      setConfirm({ open: false, title: '', message: '', action: null });
    }
  }

  async function saveEdit(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setBusyId(editForm.id);
    try {
      await api.put(`/sales/${editForm.id}`, { customer_name: editForm.customer_name, payment_type: editForm.payment_type });
      setMsg('Sale updated');
      setEditOpen(false);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  const keys = ['id', 'invoice_no', 'franchise_name', 'customer_name', 'payment_type', 'total_amount', 'created_at'];

  return (
    <Stack spacing={2}>
      <Paper className="surface-card" sx={{ p: 3 }}>
        <Typography variant="h5" className="page-title">Sale Entry</Typography>
        {msg && <Alert severity="success" sx={{ my: 1 }}>{msg}</Alert>}
        {err && <Alert severity="error" sx={{ my: 1 }}>{err}</Alert>}
        <form onSubmit={submit}>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {isAdmin && (
              <Grid item xs={12} md={3}>
                <TextField required select fullWidth label="Franchise" value={form.franchise_id} onChange={(e) => set('franchise_id', e.target.value)}>
                  {fr.map((f) => <MenuItem key={f.id} value={f.id}>{f.franchise_name}</MenuItem>)}
                </TextField>
              </Grid>
            )}
            <Grid item xs={12} md={isAdmin ? 3 : 4}>
              <TextField required fullWidth label="Customer Name" value={form.customer_name} onChange={(e) => set('customer_name', e.target.value)} />
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField select fullWidth label="Payment" value={form.payment_type} onChange={(e) => set('payment_type', e.target.value)}>
                <MenuItem value="Cash">Cash</MenuItem>
                <MenuItem value="Online">Online</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} md={isAdmin ? 4 : 5}>
              <TextField required select fullWidth label="Product Model" value={form.product_model_id} onChange={(e) => setForm({ ...form, product_model_id: e.target.value, rate: '' })}>
                {models.map((m) => <MenuItem key={m.model_id} value={m.model_id}>{m.product_name} / {m.model_name} / {m.size}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField required type="number" fullWidth label="Qty" value={form.qty} onChange={(e) => set('qty', e.target.value)} />
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField required type="number" fullWidth label="Rate" value={form.rate} onChange={(e) => set('rate', e.target.value)} />
            </Grid>
            <Grid item xs={12} md={2}>
              <TextField disabled fullWidth label="Amount" value={(Number(form.qty || 0) * Number(form.rate || 0)).toFixed(2)} />
            </Grid>
            <Grid item xs={12} md={2}>
              <Button type="submit" variant="contained" disabled={loading}>Save Sale</Button>
            </Grid>
          </Grid>
        </form>
      </Paper>

      <Paper className="surface-card" sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Sales List</Typography>
        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : (
          <Box className="table-shell"><Table size="small">
            <TableHead>
              <TableRow>
                {keys.map((k) => <TableCell key={k}>{formatLabel(k)}</TableCell>)}
                <TableCell>Invoice / Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const canEdit = isAdmin || String(r.franchise_id) === String(user?.franchise_id);
                return (
                  <TableRow key={r.id}>
                    {keys.map((k) => <TableCell key={k}>{k.includes('date') || k.includes('at') ? formatDate(r[k]) : String(r[k] ?? '')}</TableCell>)}
                    <TableCell>
                      <Stack direction="row" spacing={.5} alignItems="center">
                        <ActionIconButton action="view" onClick={() => openInvoice(r.id)} />
                        <Tooltip title={canEdit ? 'Edit' : 'You can only edit your own franchise sales'}><span><ActionIconButton action="edit" disabled={!canEdit || busyId === r.id} onClick={() => openEdit(r)} /></span></Tooltip>
                        <Tooltip title={canEdit ? 'Delete' : 'You can only delete your own franchise sales'}><span><ActionIconButton action="delete" disabled={!canEdit || busyId === r.id} onClick={() => setConfirm({ open: true, title: 'Delete sale', message: 'Deleting this sale will restore the stock that was deducted.', action: () => deleteSale(r.id) })} /></span></Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table></Box>
        )}
      </Paper>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Sale</DialogTitle>
        <DialogContent dividers>
          <form id="edit-sale-form" onSubmit={saveEdit}>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} md={6}>
                <TextField required fullWidth label="Customer Name" value={editForm.customer_name} onChange={(e) => setEditForm({ ...editForm, customer_name: e.target.value })} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField select fullWidth label="Payment" value={editForm.payment_type} onChange={(e) => setEditForm({ ...editForm, payment_type: e.target.value })}>
                  <MenuItem value="Cash">Cash</MenuItem>
                  <MenuItem value="Online">Online</MenuItem>
                </TextField>
              </Grid>
            </Grid>
          </form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button form="edit-sale-form" type="submit" variant="contained" disabled={busyId === editForm.id}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirm.open} onClose={() => setConfirm({ open: false, title: '', message: '', action: null })}>
        <DialogTitle>{confirm.title}</DialogTitle>
        <DialogContent dividers>{confirm.message}</DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm({ open: false, title: '', message: '', action: null })}>Cancel</Button>
          <Button color="error" variant="contained" onClick={confirm.action}>Confirm</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={invoiceOpen}
        onClose={closeInvoice}
        fullWidth
        maxWidth="xl"
        PaperProps={{ sx: { width: '85vw', height: '85vh', maxHeight: '85vh' } }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box component="img" src={logo} alt="New Jai Kisan" sx={{ width: 30, height: 30, borderRadius: '50%', border: '1px solid #dce7e1' }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Invoice Preview</Typography>
          </Box>
          <Box>
            <Button startIcon={<PrintIcon />} size="small" variant="contained" color="success" onClick={printInvoice} sx={{ mr: 1 }}>Print</Button>
            <Button startIcon={<GetAppIcon />} size="small" variant="outlined" onClick={downloadPdf} sx={{ mr: 1 }}>Download PDF</Button>
            <IconButton onClick={closeInvoice} size="small"><CloseIcon /></IconButton>
          </Box>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 2, overflowY: 'auto', maxHeight: 'calc(85vh - 64px)', display: 'flex', justifyContent: 'center' }}>
          {invoiceLoading ? (
            <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress /></Box>
            ) : invoiceSale ? (
              <InvoiceDocument sale={invoiceSale} items={invoiceItems} invoiceRef={invoiceRef} />
          ) : (
            <Box sx={{ p: 3 }}><Alert severity="warning">Unable to load invoice details.</Alert></Box>
          )}
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
