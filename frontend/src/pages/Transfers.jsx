import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../services/api';
import { formatDate, formatLabel } from '../utils/display';
import ActionIconButton from '../components/ActionIconButton';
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

export default function Transfers() {
  const user = useSelector((state) => state.auth.user);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [rows, setRows] = useState([]);
  const [fr, setFr] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ source_franchise_id: '', destination_franchise_id: '', product_model_id: '', qty: 1 });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', action: null });
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState(null);

  const models = useMemo(() => products.filter((p) => p.model_id), [products]);

  const load = async () => {
    setLoading(true);
    try {
      const [transfersRes, franchisesRes, productsRes] = await Promise.all([api.get('/transfers'), api.get('/franchises'), api.get('/products')]);
      setRows(transfersRes.data);
      setFr(franchisesRes.data);
      setProducts(productsRes.data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load transfers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.post('/transfers', {
        source_franchise_id: form.source_franchise_id,
        destination_franchise_id: form.destination_franchise_id,
        items: [{ product_model_id: form.product_model_id, qty: Number(form.qty) }],
      });
      setMsg('Transfer created');
      setForm({ source_franchise_id: '', destination_franchise_id: '', product_model_id: '', qty: 1 });
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Transfer failed');
    }
  }

  async function receive(id) {
    setMsg('');
    setErr('');
    setBusyId(id);
    try {
      await api.post(`/transfers/${id}/receive`);
      setMsg('Transfer received');
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Receive failed');
    } finally {
      setBusyId(null);
    }
  }

  async function cancelTransfer(id) {
    setMsg('');
    setErr('');
    setBusyId(id);
    try {
      await api.post(`/transfers/${id}/cancel`);
      setMsg('Transfer cancelled');
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Cancel failed');
    } finally {
      setBusyId(null);
      setConfirm({ open: false, title: '', message: '', action: null });
    }
  }

  async function openView(id) {
    try {
      const { data } = await api.get(`/transfers/${id}`);
      setViewData(data);
      setViewOpen(true);
    } catch (e) {
      setErr(e.response?.data?.message || 'Unable to load transfer');
    }
  }

  const selectSx = { '& .MuiSelect-select': { overflow: 'hidden', textOverflow: 'ellipsis' } };
  const selectMenuProps = { MenuProps: { PaperProps: { sx: { maxWidth: 'min(92vw, 480px)' } } } };

  const keys = ['id', 'transfer_no', 'source_franchise_name', 'destination_franchise_name', 'status', 'created_at'];

  return (
    <Stack spacing={2}>
      {isAdmin && (
        <Paper className="surface-card" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h5" className="page-title">Stock Transfer Entry</Typography>
          {msg && <Alert severity="success" sx={{ my: 1 }}>{msg}</Alert>}
          {err && <Alert severity="error" sx={{ my: 1 }}>{err}</Alert>}
          <form onSubmit={submit}>
            <Grid container spacing={2} sx={{ mt: 1 }} alignItems="stretch">
              <Grid size={{ xs: 12, sm: 6, lg: 3 }} sx={{ minWidth: 0 }}>
                <TextField required select fullWidth label="Source Franchise" value={form.source_franchise_id} onChange={(e) => set('source_franchise_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                  {fr.map((f) => <MenuItem key={f.id} value={f.id}>{f.franchise_name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, lg: 3 }} sx={{ minWidth: 0 }}>
                <TextField required select fullWidth label="Destination Franchise" value={form.destination_franchise_id} onChange={(e) => set('destination_franchise_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                  {fr.filter((f) => String(f.id) !== String(form.source_franchise_id)).map((f) => <MenuItem key={f.id} value={f.id}>{f.franchise_name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, lg: 3 }} sx={{ minWidth: 0 }}>
                <TextField required select fullWidth label="Product Model" value={form.product_model_id} onChange={(e) => set('product_model_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                  {models.map((m) => <MenuItem key={m.model_id} value={m.model_id}>{m.product_name} / {m.model_name} / {m.size}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 3, lg: 1.5 }} sx={{ minWidth: 0 }}>
                <TextField required type="number" fullWidth label="Qty" value={form.qty} onChange={(e) => set('qty', e.target.value)} />
              </Grid>
              <Grid size={{ xs: 12, sm: 3, lg: 1.5 }} sx={{ display: 'flex' }}>
                <Button type="submit" variant="contained" fullWidth disabled={loading} sx={{ minHeight: 44 }}>Send</Button>
              </Grid>
            </Grid>
          </form>
        </Paper>
      )}
      {!isAdmin && <Alert severity="info">Franchise users can view transfer activity and receive transfers assigned to their franchise.</Alert>}
      <Paper className="surface-card" sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Transfer List</Typography>
        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box>
        ) : (
          <Box className="table-shell"><Table size="small">
            <TableHead>
              <TableRow>
                {keys.map((k) => <TableCell key={k}>{formatLabel(k)}</TableCell>)}
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const canReceive = !['Received', 'Cancelled'].includes(r.status) && (isAdmin || String(r.destination_franchise_id) === String(user?.franchise_id));
                const canCancel = isAdmin && !['Received', 'Cancelled'].includes(r.status);
                return (
                  <TableRow key={r.id}>
                    {keys.map((k) => <TableCell key={k}>{k.includes('date') || k.includes('at') ? formatDate(r[k]) : String(r[k] ?? '')}</TableCell>)}
                    <TableCell>
                      <Stack direction="row" spacing={.5} flexWrap="wrap" alignItems="center">
                        <ActionIconButton action="view" onClick={() => openView(r.id)} />
                        <Tooltip title={canReceive ? '' : 'This transfer is no longer receivable'}>
                          <span><Button size="small" disabled={!canReceive || busyId === r.id} onClick={() => receive(r.id)}>Receive</Button></span>
                        </Tooltip>
                        <Tooltip title={canCancel ? '' : 'Only pending transfers can be cancelled'}>
                          <span><ActionIconButton action="delete" disabled={!canCancel || busyId === r.id} onClick={() => setConfirm({ open: true, title: 'Cancel transfer', message: 'This will reverse the stock deducted from the source franchise.', action: () => cancelTransfer(r.id) })} /></span>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table></Box>
        )}
      </Paper>

      <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Transfer Details</DialogTitle>
        <DialogContent dividers>
          {viewData ? (
            <Stack spacing={1}>
              <Typography><strong>Transfer No:</strong> {viewData.transfer?.transfer_no}</Typography>
              <Typography><strong>Status:</strong> {viewData.transfer?.status}</Typography>
              <Typography><strong>Source:</strong> {viewData.transfer?.source_franchise_name}</Typography>
              <Typography><strong>Destination:</strong> {viewData.transfer?.destination_franchise_name}</Typography>
              {viewData.items?.map((item) => <Typography key={item.id}>{item.product_model_id} × {item.qty}</Typography>)}
            </Stack>
          ) : <CircularProgress />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewOpen(false)}>Close</Button>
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
    </Stack>
  );
}
