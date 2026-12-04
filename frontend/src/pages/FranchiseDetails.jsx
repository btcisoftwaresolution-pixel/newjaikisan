import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Box, Chip, CircularProgress, Grid, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { api } from '../services/api';

export default function FranchiseDetails() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setErr('');
      try {
        const { data } = await api.get(`/franchises/${id}`);
        if (active) setData(data);
      } catch (e) {
        if (active) setErr(e.response?.data?.message || e.message || 'Unable to load franchise details');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [id]);

  if (loading) return <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress /></Box>;
  if (err) return <Alert severity="error">{err}</Alert>;
  if (!data) return null;

  return <Stack spacing={3}>
    <Paper sx={{ p: { xs: 2, sm: 3 }, border: '1px solid', borderColor: 'divider' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2}>
        <Box>
          <Typography variant="h4" className="page-title">{data.franchise.franchise_name}</Typography>
          <Typography color="text.secondary">Operational overview and franchise-specific activity.</Typography>
        </Box>
        <Chip label={data.franchise.status || 'Active'} color="success" variant="outlined" />
      </Stack>
    </Paper>
    <Grid container spacing={{ xs: 2, sm: 3 }}>
      <Grid size={{ xs: 12, lg: 4 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Franchise Profile</Typography>
          <Stack spacing={1}>
            <Typography><strong>City:</strong> {data.franchise.city}</Typography>
            <Typography><strong>Address:</strong> {data.franchise.address}</Typography>
            <Typography><strong>Mobile:</strong> {data.franchise.mobile}</Typography>
            <Typography><strong>Status:</strong> {data.franchise.status}</Typography>
          </Stack>
        </Paper>
      </Grid>
      <Grid size={{ xs: 12, lg: 8 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Assigned Products</Typography>
          <Box className="table-shell">
            <Table size="small">
              <TableHead><TableRow><TableCell>Product</TableCell><TableCell>Model</TableCell><TableCell>Size</TableCell><TableCell>MRP</TableCell><TableCell>Sale Price</TableCell></TableRow></TableHead>
              <TableBody>{data.products.map((row) => <TableRow key={row.id}><TableCell>{row.product_name}</TableCell><TableCell>{row.model_name}</TableCell><TableCell>{row.size}</TableCell><TableCell>₹{row.mrp}</TableCell><TableCell>₹{row.selling_price}</TableCell></TableRow>)}</TableBody>
            </Table>
          </Box>
        </Paper>
      </Grid>
    </Grid>
    <Grid container spacing={{ xs: 2, sm: 3 }}>
      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Available Inventory</Typography>
          <Box className="table-shell">
            <Table size="small">
              <TableHead><TableRow><TableCell>Product</TableCell><TableCell>Model</TableCell><TableCell>Qty</TableCell></TableRow></TableHead>
              <TableBody>{data.inventory.map((row) => <TableRow key={`${row.product_name}-${row.model_name}`}><TableCell>{row.product_name}</TableCell><TableCell>{row.model_name}</TableCell><TableCell>{row.quantity}</TableCell></TableRow>)}</TableBody>
            </Table>
          </Box>
        </Paper>
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Recent Sales</Typography>
          <Box className="table-shell">
            <Table size="small">
              <TableHead><TableRow><TableCell>Invoice</TableCell><TableCell>Amount</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
              <TableBody>{data.sales.map((row) => <TableRow key={row.id}><TableCell>{row.invoice_no}</TableCell><TableCell>₹{row.total_amount}</TableCell><TableCell>{new Date(row.created_at).toLocaleDateString()}</TableCell></TableRow>)}</TableBody>
            </Table>
          </Box>
        </Paper>
      </Grid>
    </Grid>
    <Grid container spacing={{ xs: 2, sm: 3 }}>
      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Request History</Typography>
          <Box className="table-shell">
            <Table size="small">
              <TableHead><TableRow><TableCell>Product</TableCell><TableCell>Qty</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
              <TableBody>{data.requests.map((row) => <TableRow key={row.id}><TableCell>{row.product_name}</TableCell><TableCell>{row.qty}</TableCell><TableCell>{row.status}</TableCell></TableRow>)}</TableBody>
            </Table>
          </Box>
        </Paper>
      </Grid>
      <Grid size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Inventory Movement</Typography>
          <Box className="table-shell">
            <Table size="small">
              <TableHead><TableRow><TableCell>Movement</TableCell><TableCell>Qty</TableCell><TableCell>Balance</TableCell><TableCell>Notes</TableCell></TableRow></TableHead>
              <TableBody>{data.movement.map((row) => <TableRow key={`${row.created_at}-${row.movement_type}`}><TableCell>{row.movement_type}</TableCell><TableCell>{row.quantity_change}</TableCell><TableCell>{row.balance_after}</TableCell><TableCell>{row.notes}</TableCell></TableRow>)}</TableBody>
            </Table>
          </Box>
        </Paper>
      </Grid>
    </Grid>
  </Stack>;
}
