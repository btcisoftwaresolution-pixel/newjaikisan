import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, InputAdornment, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TablePagination, TextField, Tooltip, Typography } from '@mui/material';
import { Inventory2, PendingActions, ReceiptLong, Storefront, Search } from '@mui/icons-material';
import { api } from '../services/api';
import ActionIconButton from '../components/ActionIconButton';

const kpiConfig = [
  { key: 'total_franchises', label: 'Total Franchises', icon: <Storefront fontSize="small" /> },
  { key: 'total_inventory', label: 'Total Inventory', icon: <Inventory2 fontSize="small" /> },
  { key: 'current_month_sales', label: 'Current Month Sales', icon: <ReceiptLong fontSize="small" /> },
  { key: 'pending_requests', label: 'Pending Requests', icon: <PendingActions fontSize="small" /> }
];

export default function Dashboard(){
  const navigate = useNavigate();
  const user = useSelector(s => s.auth.user);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [summary, setSummary] = useState({ kpis: { total_franchises: 0, total_inventory: 0, current_month_sales: 0, pending_requests: 0 }, franchises: [] });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [stockModal, setStockModal] = useState({ open: false, franchiseId: null, loading: false, rows: [], error: '' });
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ id: null, franchise_name: '', city: '', mobile: '', status: 'Active' });
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', action: null });
  const [busyId, setBusyId] = useState(null);

  async function loadSummary() {
    setLoading(true); setErr('');
    try {
      if (isAdmin) {
        const { data } = await api.get('/franchises/dashboard-summary');
        setSummary(data);
      } else {
        const [franchiseRes, inventoryRes, salesRes, requestsRes] = await Promise.all([api.get('/franchises'), api.get('/inventory'), api.get('/sales'), api.get('/requests')]);
        const franchises = Array.isArray(franchiseRes.data) ? franchiseRes.data : [];
        const franchise = franchises[0];
        const inventoryTotal = Array.isArray(inventoryRes.data) ? inventoryRes.data.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : 0;
        const currentMonthSales = Array.isArray(salesRes.data) ? salesRes.data.filter((sale) => sale.franchise_id === franchise?.id).length : 0;
        const pendingRequests = Array.isArray(requestsRes.data) ? requestsRes.data.filter((request) => request.franchise_id === franchise?.id && request.status === 'Pending').length : 0;
        setSummary({
          kpis: {
            total_franchises: 1,
            total_inventory: inventoryTotal,
            current_month_sales: currentMonthSales,
            pending_requests: pendingRequests
          },
          franchises: franchise ? [{ id: franchise.id, franchise_name: franchise.franchise_name, status: franchise.status, available_stock: inventoryTotal, current_month_sale_count: currentMonthSales, requests: pendingRequests }] : []
        });
      }
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadSummary();
    }
    init();
    return () => { active = false; };
  }, [isAdmin]);

  const filteredRows = useMemo(() => summary.franchises.filter((row) => `${row.franchise_name} ${row.status}`.toLowerCase().includes(search.toLowerCase())), [search, summary.franchises]);
  const pageRows = filteredRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  async function openStockModal(franchiseId) {
    setStockModal({ open: true, franchiseId, loading: true, rows: [], error: '' });
    try {
      const { data } = await api.get(`/franchises/${franchiseId}/stock`);
      setStockModal({ open: true, franchiseId, loading: false, rows: data, error: '' });
    } catch (e) {
      setStockModal({ open: true, franchiseId, loading: false, rows: [], error: e.response?.data?.message || e.message || 'Unable to load stock details' });
    }
  }

  function openEdit(row) {
    setEditForm({ id: row.id, franchise_name: row.franchise_name || '', city: row.city || '', mobile: row.mobile || '', status: row.status || 'Active' });
    setEditOpen(true);
  }

  async function saveEdit(e) {
    e.preventDefault();
    setBusyId(editForm.id);
    try {
      await api.put(`/franchises/${editForm.id}`, {
        franchise_name: editForm.franchise_name,
        city: editForm.city,
        mobile: editForm.mobile,
        status: editForm.status
      });
      setEditOpen(false);
      await loadSummary();
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to update franchise');
    } finally {
      setBusyId(null);
    }
  }

  function confirmDelete(row) {
    setConfirm({
      open: true,
      title: 'Deactivate franchise',
      message: `Are you sure you want to deactivate ${row.franchise_name}? This will also deactivate the linked user.`,
      action: () => deleteFranchise(row.id)
    });
  }

  async function deleteFranchise(id) {
    setBusyId(id);
    try {
      await api.delete(`/franchises/${id}`);
      setConfirm({ open: false, title: '', message: '', action: null });
      await loadSummary();
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to deactivate franchise');
    } finally {
      setBusyId(null);
    }
  }

  function handleChangePage(_, nextPage) { setPage(nextPage); }
  function handleChangeRowsPerPage(event) { setRowsPerPage(parseInt(event.target.value, 10)); setPage(0); }

  return <Stack spacing={3}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
      <Box>
        <Typography variant="h4" className="page-title">Franchise Operations Dashboard</Typography>
        <Typography className="page-copy">Monitor franchise health, stock, sales, and requests from a single executive view.</Typography>
      </Box>
      <Chip label={isAdmin ? 'Admin Workspace' : 'Franchise Workspace'} color="success" variant="outlined" />
    </Box>
    {err && <Alert severity="error">{err}</Alert>}
    <Grid container spacing={2}>
      {kpiConfig.map((card) => (
        <Grid size={{ xs: 12, sm: 6, lg: 3 }} key={card.key}>
          <Paper className="surface-card" sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary">{card.label}</Typography>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'primary.main', color: 'white', display: 'flex', flexShrink: 0 }}>{card.icon}</Box>
            </Stack>
            {loading ? <CircularProgress size={24} /> : <Typography variant="h3" fontWeight={800} sx={{ fontSize: { xs: '1.75rem', sm: '2.25rem', md: '2.5rem' } }}>{summary.kpis[card.key] ?? 0}</Typography>}
          </Paper>
        </Grid>
      ))}
    </Grid>

    <Paper className="surface-card" sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>Franchise Summary</Typography>
          <Typography variant="body2" color="text.secondary">Track stock availability, sales momentum, and open requests across locations.</Typography>
        </Box>
        <TextField
          size="small"
          placeholder="Search franchise"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
          sx={{ width: { xs: '100%', md: 260 } }}
        />
      </Stack>
      {loading ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box> : !filteredRows.length ? <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>No franchise data available.</Box> : <Box className="table-shell">
        <Table size="small" sx={{ '& tbody tr:hover': { bgcolor: 'grey.50' } }}>
          <TableHead>
            <TableRow>
              <TableCell>Franchise Name</TableCell>
              <TableCell>Available Stock</TableCell>
              <TableCell>Current Month Sale Count</TableCell>
              <TableCell>Requests</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pageRows.map((row) => (
              <TableRow key={row.id}>
                <TableCell><Button color="primary" onClick={() => navigate(`/franchises/${row.id}`)} sx={{ textTransform: 'none', fontWeight: 700, p: 0 }}>{row.franchise_name}</Button></TableCell>
                <TableCell><Button color="secondary" onClick={() => openStockModal(row.id)} sx={{ textTransform: 'none', p: 0 }}>{row.available_stock}</Button></TableCell>
                <TableCell><Button color="info" onClick={() => navigate(`/sales/franchise/${row.id}`)} sx={{ textTransform: 'none', p: 0 }}>{row.current_month_sale_count}</Button></TableCell>
                <TableCell><Button color="warning" onClick={() => navigate(`/requests/franchise/${row.id}`)} sx={{ textTransform: 'none', p: 0 }}>{row.requests}</Button></TableCell>
                <TableCell><Chip label={row.status || 'Active'} color={row.status === 'Active' ? 'success' : 'default'} size="small" /></TableCell>
                <TableCell>
                  <Stack direction="row" spacing={.5} flexWrap="wrap" alignItems="center">
                    <ActionIconButton action="view" onClick={() => navigate(`/franchises/${row.id}`)} />
                    {isAdmin && (
                      <>
                        <ActionIconButton action="edit" onClick={() => openEdit(row)} />
                        <ActionIconButton action="delete" disabled={busyId === row.id} onClick={() => confirmDelete(row)} />
                      </>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination component="div" count={filteredRows.length} page={page} rowsPerPage={rowsPerPage} onPageChange={handleChangePage} onRowsPerPageChange={handleChangeRowsPerPage} rowsPerPageOptions={[5, 10, 25]} />
      </Box>}
    </Paper>

    <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth>
      <DialogTitle>Edit Franchise</DialogTitle>
      <DialogContent dividers>
        <Box component="form" id="edit-franchise-form" onSubmit={saveEdit} sx={{ mt: 1 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Franchise Name" value={editForm.franchise_name} onChange={(e) => setEditForm({ ...editForm, franchise_name: e.target.value })} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="City" value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField required fullWidth label="Phone Number" value={editForm.mobile} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField select fullWidth label="Status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
              <MenuItem value="Active">Active</MenuItem>
              <MenuItem value="Inactive">Inactive</MenuItem>
            </TextField></Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setEditOpen(false)}>Cancel</Button>
        <Button form="edit-franchise-form" type="submit" variant="contained" disabled={busyId === editForm.id}>{busyId === editForm.id ? 'Saving...' : 'Save'}</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={confirm.open} onClose={() => setConfirm({ open: false, title: '', message: '', action: null })} maxWidth="xs" fullWidth>
      <DialogTitle>{confirm.title}</DialogTitle>
      <DialogContent dividers><Typography>{confirm.message}</Typography></DialogContent>
      <DialogActions>
        <Button onClick={() => setConfirm({ open: false, title: '', message: '', action: null })}>Cancel</Button>
        <Button color="error" variant="contained" onClick={confirm.action} disabled={busyId !== null}>{busyId !== null ? 'Working...' : 'Confirm'}</Button>
      </DialogActions>
    </Dialog>

    <Dialog open={stockModal.open} onClose={() => setStockModal({ ...stockModal, open: false })} maxWidth="md" fullWidth>
      <DialogTitle>Stock Details</DialogTitle>
      <DialogContent dividers>
        {stockModal.loading ? <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress /></Box> : stockModal.error ? <Alert severity="error">{stockModal.error}</Alert> : !stockModal.rows.length ? <Typography color="text.secondary">No stock entries found.</Typography> : <Box className="table-shell"><Table size="small">
          <TableHead><TableRow><TableCell>Product Name</TableCell><TableCell>Model</TableCell><TableCell>Quantity</TableCell><TableCell>Size</TableCell><TableCell>Other Details</TableCell></TableRow></TableHead>
          <TableBody>{stockModal.rows.map((row, idx) => <TableRow key={idx}><TableCell>{row.product_name}</TableCell><TableCell>{row.model_name}</TableCell><TableCell>{row.quantity}</TableCell><TableCell>{row.size}</TableCell><TableCell>{row.selling_price ? `₹${row.selling_price}` : '—'}</TableCell></TableRow>)}</TableBody>
        </Table></Box>}
      </DialogContent>
    </Dialog>
  </Stack>;
}
