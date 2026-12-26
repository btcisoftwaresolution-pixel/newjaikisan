import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../services/api';
import { formatLabel } from '../utils/display';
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

export default function Requests() {
  const user = useSelector((state) => state.auth.user);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [rows, setRows] = useState([]);
  const [fr, setFr] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ franchise_id: '', product_model_id: '', qty: 1, remarks: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: null, qty: 1, remarks: '' });
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', action: null });

  const models = useMemo(() => products.filter((p) => p.model_id), [products]);

  const load = async () => {
    setLoading(true);
    try {
      const [requestsRes, franchisesRes, productsRes] = await Promise.all([api.get('/requests'), api.get('/franchises'), api.get('/products')]);
      setRows(requestsRes.data);
      setFr(franchisesRes.data);
      setProducts(productsRes.data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load requests');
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
      await api.post('/requests', {
        ...form,
        franchise_id: isAdmin ? form.franchise_id : user?.franchise_id,
        qty: Number(form.qty),
      });
      setMsg('Product request created');
      setForm({ franchise_id: '', product_model_id: '', qty: 1, remarks: '' });
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Request failed');
    }
  }

  async function updateStatus(id, status) {
    setMsg('');
    setErr('');
    setBusyId(id);
    try {
      await api.put(`/requests/${id}/status`, { status });
      setMsg(`Request ${status.toLowerCase()} successfully`);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Status update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function openView(id) {
    try {
      const { data } = await api.get(`/requests/${id}`);
      setViewData(data);
      setViewOpen(true);
    } catch (e) {
      setErr(e.response?.data?.message || 'Unable to load request');
    }
  }

  const openEdit = (request) => {
    setEditForm({ id: request.id, qty: request.qty, remarks: request.remarks || '' });
    setEditOpen(true);
  };

  async function saveEdit(e) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setBusyId(editForm.id);
    try {
      await api.put(`/requests/${editForm.id}`, { qty: Number(editForm.qty), remarks: editForm.remarks });
      setMsg('Request updated');
      setEditOpen(false);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRequest(id) {
    setMsg('');
    setErr('');
    setBusyId(id);
    try {
      await api.delete(`/requests/${id}`);
      setMsg('Request deleted');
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

  const keys = ['id', 'franchise_name', 'product_name', 'model_name', 'size', 'qty', 'status', 'remarks'];

  return (
    <Stack spacing={2}>
      <Paper className="surface-card" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h5" className="page-title">Product Request Entry</Typography>
        {msg && <Alert severity="success" sx={{ my: 1 }}>{msg}</Alert>}
        {err && <Alert severity="error" sx={{ my: 1 }}>{err}</Alert>}
        <form onSubmit={submit}>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {isAdmin && (
              <Grid size={{ xs: 12, sm: 6, md: 3 }} sx={{ minWidth: 0 }}>
                <TextField required select fullWidth label="Franchise" value={form.franchise_id} onChange={(e) => set('franchise_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                  {fr.map((f) => <MenuItem key={f.id} value={f.id}>{f.franchise_name}</MenuItem>)}
                </TextField>
              </Grid>
            )}
            <Grid size={{ xs: 12, sm: 6, md: isAdmin ? 4 : 5 }} sx={{ minWidth: 0 }}>
              <TextField required select fullWidth label="Product Model" value={form.product_model_id} onChange={(e) => set('product_model_id', e.target.value)} sx={selectSx} SelectProps={selectMenuProps}>
                {models.map((m) => <MenuItem key={m.model_id} value={m.model_id}>{m.product_name} / {m.model_name} / {m.size}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: isAdmin ? 4 : 6, md: 2 }} sx={{ minWidth: 0 }}>
              <TextField required type="number" fullWidth label="Qty" value={form.qty} onChange={(e) => set('qty', e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12, sm: isAdmin ? 8 : 12, md: isAdmin ? 3 : 5 }} sx={{ minWidth: 0 }}>
              <TextField fullWidth label="Remarks" value={form.remarks} onChange={(e) => set('remarks', e.target.value)} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Button type="submit" variant="contained" disabled={loading} sx={{ width: { xs: '100%', sm: 'auto' }, minHeight: 44 }}>Create Request</Button>
            </Grid>
          </Grid>
        </form>
      </Paper>

      <Paper className="surface-card" sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Request List</Typography>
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
                const canManage = ['Pending'].includes(r.status);
                const canEdit = canManage && (isAdmin || String(r.franchise_id) === String(user?.franchise_id));
                return (
                  <TableRow key={r.id}>
                    {keys.map((k) => <TableCell key={k}>{String(r[k] ?? '')}</TableCell>)}
                    <TableCell>
                      <Stack direction="row" spacing={.5} flexWrap="wrap" alignItems="center">
                        <ActionIconButton action="view" onClick={() => openView(r.id)} />
                        {isAdmin && (
                          <>
                            <Button size="small" disabled={busyId === r.id || r.status !== 'Pending'} onClick={() => updateStatus(r.id, 'Approved')}>Approve</Button>
                            <Button size="small" color="error" disabled={busyId === r.id || r.status !== 'Pending'} onClick={() => updateStatus(r.id, 'Rejected')}>Reject</Button>
                          </>
                        )}
                        <Tooltip title={canEdit ? 'Edit' : 'Only pending requests from your franchise can be edited'}>
                          <span><ActionIconButton action="edit" disabled={busyId === r.id || !canEdit} onClick={() => openEdit(r)} /></span>
                        </Tooltip>
                        <Tooltip title={canEdit ? 'Delete' : 'Only pending requests from your franchise can be deleted'}>
                          <span><ActionIconButton action="delete" disabled={busyId === r.id || !canEdit} onClick={() => setConfirm({ open: true, title: 'Delete request', message: 'This will remove the pending request permanently.', action: () => deleteRequest(r.id) })} /></span>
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

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Request</DialogTitle>
        <DialogContent dividers>
          <form id="edit-request-form" onSubmit={saveEdit}>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField required fullWidth label="Qty" type="number" value={editForm.qty} onChange={(e) => setEditForm({ ...editForm, qty: e.target.value })} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth label="Remarks" value={editForm.remarks} onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })} />
              </Grid>
            </Grid>
          </form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button form="edit-request-form" type="submit" variant="contained" disabled={busyId === editForm.id}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Request Details</DialogTitle>
        <DialogContent dividers>
          {viewData ? (
            <Stack spacing={1}>
              <Typography><strong>Franchise:</strong> {viewData.franchise_name}</Typography>
              <Typography><strong>Product:</strong> {viewData.product_name} / {viewData.model_name} / {viewData.size}</Typography>
              <Typography><strong>Qty:</strong> {viewData.qty}</Typography>
              <Typography><strong>Status:</strong> {viewData.status}</Typography>
              <Typography><strong>Remarks:</strong> {viewData.remarks || '—'}</Typography>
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
