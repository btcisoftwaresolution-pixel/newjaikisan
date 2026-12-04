import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../services/api';
import { formatLabel } from '../utils/display';
import ActionIconButton from '../components/ActionIconButton';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';

const blank = { franchise_name: '', owner_name: '', email: '', city: '', address: '', mobile: '', status: 'Active', password: 'Franchise@123' };

export default function Franchises() {
  const user = useSelector((state) => state.auth.user);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(blank);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: null, franchise_name: '', city: '', address: '', mobile: '', status: 'Active' });
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', action: null });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/franchises');
      setRows(data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load franchises');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => {
    setForm({ ...form, [k]: v });
    setErrors({ ...errors, [k]: '' });
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.franchise_name.trim()) nextErrors.franchise_name = 'Franchise name is required';
    if (!form.owner_name.trim()) nextErrors.owner_name = 'Owner name is required';
    if (!form.email.trim()) nextErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = 'Enter a valid email';
    if (!form.city.trim()) nextErrors.city = 'City is required';
    if (!form.mobile.trim()) nextErrors.mobile = 'Phone number is required';
    else if (!/^\+?[0-9\s-]{7,15}$/.test(form.mobile.trim())) nextErrors.mobile = 'Enter a valid phone number';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  async function submit(e) {
    e.preventDefault();
    setMsg(''); setErr('');
    if (!validate()) return;
    try {
      setLoading(true);
      await api.post('/admin/franchises', {
        franchise_name: form.franchise_name,
        owner_name: form.owner_name,
        email: form.email,
        city: form.city,
        address: form.address,
        mobile: form.mobile,
        status: form.status,
        password: form.password || 'Franchise@123'
      });
      setMsg('Franchise and linked franchise user created successfully');
      setForm(blank);
      setOpen(false);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Save failed');
    } finally {
      setLoading(false);
    }
  }

  async function openView(id) {
    try {
      const { data } = await api.get(`/franchises/${id}`);
      setViewData(data);
      setViewOpen(true);
    } catch (e) {
      setErr(e.response?.data?.message || 'Unable to load franchise');
    }
  }

  function openEdit(row) {
    setEditForm({ id: row.id, franchise_name: row.franchise_name, city: row.city, address: row.address, mobile: row.mobile, status: row.status || 'Active' });
    setEditOpen(true);
  }

  async function saveEdit(e) {
    e.preventDefault();
    setMsg(''); setErr('');
    setBusyId(editForm.id);
    try {
      await api.put(`/franchises/${editForm.id}`, editForm);
      setMsg('Franchise updated');
      setEditOpen(false);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteFranchise(id) {
    setMsg(''); setErr('');
    setBusyId(id);
    try {
      await api.delete(`/franchises/${id}`);
      setMsg('Franchise deactivated');
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Delete failed');
    } finally {
      setBusyId(null);
      setConfirm({ open: false, title: '', message: '', action: null });
    }
  }

  const keys = useMemo(() => ['id', 'franchise_name', 'city', 'address', 'mobile', 'status'], []);

  return <Stack spacing={2}>
    <Paper className="surface-card" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={2}>
        <Box>
          <Typography variant="h5" className="page-title">Franchise Management</Typography>
          <Typography className="page-copy">Admin can create a franchise, assign a linked franchise owner login, and manage access.</Typography>
        </Box>
        {isAdmin && <Button variant="contained" onClick={() => { setOpen(true); setForm(blank); }} sx={{ width: { xs: '100%', sm: 'auto' }, flexShrink: 0, minHeight: 44 }}>Add Franchise</Button>}
      </Stack>
      {msg && <Alert severity="success" sx={{ my: 1 }}>{msg}</Alert>}
      {err && <Alert severity="error" sx={{ my: 1 }}>{err}</Alert>}
    </Paper>

    <Paper className="surface-card" sx={{ p: 2 }}>
      <Typography variant="h6" sx={{ mb: 2 }}>Franchise List</Typography>
      {loading ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box> : <Box className="table-shell"><Table size="small"><TableHead><TableRow>{keys.map((k) => <TableCell key={k}>{formatLabel(k)}</TableCell>)}<TableCell>Actions</TableCell></TableRow></TableHead><TableBody>{rows.map((r) => <TableRow key={r.id}>{keys.map((k) => <TableCell key={k}>{String(r[k] ?? '')}</TableCell>)}<TableCell><Stack direction="row" spacing={.5} alignItems="center"><ActionIconButton action="view" onClick={() => openView(r.id)} /><Tooltip title={isAdmin ? 'Edit' : 'Only admins can edit franchises'}><span><ActionIconButton action="edit" disabled={!isAdmin || busyId === r.id} onClick={() => openEdit(r)} /></span></Tooltip><Tooltip title={isAdmin ? 'Delete' : 'Only admins can deactivate franchises'}><span><ActionIconButton action="delete" disabled={!isAdmin || busyId === r.id} onClick={() => setConfirm({ open: true, title: 'Deactivate franchise', message: 'This will deactivate the franchise and linked franchise user.', action: () => deleteFranchise(r.id) })} /></span></Tooltip><Chip label={r.status || 'Active'} color={r.status === 'Active' ? 'success' : 'default'} size="small" /></Stack></TableCell></TableRow>)}</TableBody></Table></Box>}
    </Paper>

    <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
      <DialogTitle>Create New Franchise</DialogTitle>
      <DialogContent dividers>
        <form id="create-franchise-form" onSubmit={submit}>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Franchise Name" value={form.franchise_name} onChange={(e) => set('franchise_name', e.target.value)} error={Boolean(errors.franchise_name)} helperText={errors.franchise_name} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Owner / Operator Name" value={form.owner_name} onChange={(e) => set('owner_name', e.target.value)} error={Boolean(errors.owner_name)} helperText={errors.owner_name} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Email" value={form.email} onChange={(e) => set('email', e.target.value)} error={Boolean(errors.email)} helperText={errors.email} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Phone Number" value={form.mobile} onChange={(e) => set('mobile', e.target.value)} error={Boolean(errors.mobile)} helperText={errors.mobile} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="City" value={form.city} onChange={(e) => set('city', e.target.value)} error={Boolean(errors.city)} helperText={errors.city} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField select fullWidth label="Status" value={form.status} onChange={(e) => set('status', e.target.value)}><MenuItem value="Active">Active</MenuItem><MenuItem value="Inactive">Inactive</MenuItem></TextField></Grid>
            <Grid size={{ xs: 12 }}><TextField fullWidth label="Address" value={form.address} onChange={(e) => set('address', e.target.value)} multiline minRows={2} /></Grid>
            <Grid size={{ xs: 12 }}><TextField fullWidth label="Default Password" value={form.password} onChange={(e) => set('password', e.target.value)} helperText="Leave as Franchise@123 unless you want a different start password" /></Grid>
          </Grid>
        </form>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setOpen(false)}>Cancel</Button>
        <Button form="create-franchise-form" type="submit" variant="contained" disabled={loading}>{loading ? <CircularProgress size={20} /> : 'Create Franchise'}</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="md" fullWidth>
      <DialogTitle>Edit Franchise</DialogTitle>
      <DialogContent dividers>
        <form id="edit-franchise-form" onSubmit={saveEdit}>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Franchise Name" value={editForm.franchise_name} onChange={(e) => setEditForm({ ...editForm, franchise_name: e.target.value })} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="City" value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Phone Number" value={editForm.mobile} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField select fullWidth label="Status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}><MenuItem value="Active">Active</MenuItem><MenuItem value="Inactive">Inactive</MenuItem></TextField></Grid>
            <Grid size={{ xs: 12 }}><TextField fullWidth label="Address" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} multiline minRows={2} /></Grid>
          </Grid>
        </form>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setEditOpen(false)}>Cancel</Button>
        <Button form="edit-franchise-form" type="submit" variant="contained" disabled={busyId === editForm.id}>Save</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="md" fullWidth>
      <DialogTitle>Franchise Details</DialogTitle>
      <DialogContent dividers>
        {viewData ? <Stack spacing={1}><Typography><strong>Name:</strong> {viewData.franchise?.franchise_name}</Typography><Typography><strong>City:</strong> {viewData.franchise?.city}</Typography><Typography><strong>Mobile:</strong> {viewData.franchise?.mobile}</Typography><Typography><strong>Status:</strong> {viewData.franchise?.status}</Typography></Stack> : <CircularProgress />}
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
  </Stack>;
}
