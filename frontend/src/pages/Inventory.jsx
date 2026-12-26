import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../services/api';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import { formatLabel } from '../utils/display';
import ActionIconButton from '../components/ActionIconButton';

export default function Inventory() {
  const user = useSelector((s) => s.auth.user);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [rows, setRows] = useState([]);
  const [fr, setFr] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ franchise_id: '', product_model_id: '', quantity: 1 });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: null, quantity: 1 });
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', action: null });
  const models = useMemo(() => products.filter((p) => p.model_id), [products]);

  const load = async () => {
    setLoading(true);
    try {
      const [inventoryRes, franchisesRes, productsRes] = await Promise.all([api.get('/inventory'), api.get('/franchises'), api.get('/products')]);
      setRows(inventoryRes.data);
      setFr(franchisesRes.data);
      setProducts(productsRes.data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load inventory');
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
      await api.post('/inventory/allocate', { ...form, quantity: Number(form.quantity) });
      setMsg('Inventory allocated');
      setForm({ franchise_id: '', product_model_id: '', quantity: 1 });
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Allocation failed');
    }
  }

  async function openView(id) {
    try {
      const { data } = await api.get(`/inventory/${id}`);
      setViewData(data);
      setViewOpen(true);
    } catch (e) {
      setErr(e.response?.data?.message || 'Unable to load allocation');
    }
  }

  function openEdit(row) {
    setEditForm({ id: row.id, quantity: row.quantity });
    setEditOpen(true);
  }

  async function saveEdit(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setBusyId(editForm.id);
    try {
      await api.put(`/inventory/${editForm.id}`, { quantity: Number(editForm.quantity) });
      setMsg('Inventory updated');
      setEditOpen(false);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteAllocation(id) {
    setMsg('');
    setErr('');
    setBusyId(id);
    try {
      await api.delete(`/inventory/${id}`);
      setMsg('Inventory allocation removed');
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Delete failed');
    } finally {
      setBusyId(null);
      setConfirm({ open: false, title: '', message: '', action: null });
    }
  }

  const selectSx = { '& .MuiSelect-select': { overflow: 'hidden', textOverflow: 'ellipsis' } };
  const selectMenuProps = { MenuProps: { PaperProps: { sx: { maxWidth: 'min(92vw, 480px)' } } } };

  const keys = ['franchise_name', 'product_name', 'model_name', 'size', 'quantity'];
  return (
    <Stack spacing={2}>
      <Paper className="surface-card" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h5" className="page-title">Inventory {isAdmin ? 'Allocate' : 'View'}</Typography>
        {msg && <Alert severity="success" sx={{ my: 1 }}>{msg}</Alert>}
        {err && <Alert severity="error" sx={{ my: 1 }}>{err}</Alert>}
        {isAdmin && (
          <form onSubmit={submit}>
            <Grid container spacing={2} sx={{ mt: 1 }} alignItems="stretch">
              <Grid size={{ xs: 12, sm: 6, md: 4 }} sx={{ minWidth: 0 }}>
                <TextField required select fullWidth label="Franchise" value={form.franchise_id} onChange={(e) => set('franchise_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                  {fr.map((f) => <MenuItem key={f.id} value={f.id}>{f.franchise_name} - {f.city}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }} sx={{ minWidth: 0 }}>
                <TextField required select fullWidth label="Product Model" value={form.product_model_id} onChange={(e) => set('product_model_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                  {models.map((m) => <MenuItem key={m.model_id} value={m.model_id}>{m.product_name} / {m.model_name} / {m.size}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 2 }} sx={{ minWidth: 0 }}>
                <TextField required type="number" fullWidth label="Quantity" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 2 }} sx={{ display: 'flex' }}>
                <Button type="submit" variant="contained" fullWidth sx={{ minHeight: 44 }}>Allocate</Button>
              </Grid>
            </Grid>
          </form>
        )}
      </Paper>
      <Paper className="surface-card" sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Inventory List</Typography>
        {loading ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box> : <Box className="table-shell"><Table size="small"><TableHead><TableRow>{keys.map((k) => <TableCell key={k}>{formatLabel(k)}</TableCell>)}<TableCell>Actions</TableCell></TableRow></TableHead><TableBody>{rows.map((r) => <TableRow key={r.id}>{keys.map((k) => <TableCell key={k}>{String(r[k] ?? '')}</TableCell>)}<TableCell><Stack direction="row" spacing={.5}><ActionIconButton action="view" onClick={() => openView(r.id)} /><Tooltip title={isAdmin ? 'Edit' : 'Only admins can edit inventory'}><span><ActionIconButton action="edit" disabled={!isAdmin || busyId === r.id} onClick={() => openEdit(r)} /></span></Tooltip><Tooltip title={isAdmin ? 'Delete' : 'Only admins can delete inventory'}><span><ActionIconButton action="delete" disabled={!isAdmin || busyId === r.id} onClick={() => setConfirm({ open: true, title: 'Delete allocation', message: 'This removes the allocation and records a reversal in the movement history.', action: () => deleteAllocation(r.id) })} /></span></Tooltip></Stack></TableCell></TableRow>)}</TableBody></Table></Box>}
      </Paper>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Inventory Allocation</DialogTitle>
        <DialogContent dividers>
          <form id="edit-inventory-form" onSubmit={saveEdit}>
            <TextField required fullWidth label="Quantity" type="number" value={editForm.quantity} onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })} />
          </form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button form="edit-inventory-form" type="submit" variant="contained" disabled={busyId === editForm.id}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Inventory Details</DialogTitle>
        <DialogContent dividers>
          {viewData ? <Stack spacing={1}><Typography><strong>Franchise:</strong> {viewData.franchise_name}</Typography><Typography><strong>Product:</strong> {viewData.product_name} / {viewData.model_name} / {viewData.size}</Typography><Typography><strong>Quantity:</strong> {viewData.quantity}</Typography></Stack> : <CircularProgress />}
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
