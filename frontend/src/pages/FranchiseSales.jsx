import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { api } from '../services/api';
import { formatDate, formatCurrency } from '../utils/display';

export default function FranchiseSales() {
  const { id } = useParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filters, setFilters] = useState({ from: '', to: '' });

  async function load(nextFilters = filters) {
    setLoading(true);
    setErr('');
    try {
      const params = {};
      if (nextFilters.from) params.from = nextFilters.from;
      if (nextFilters.to) params.to = nextFilters.to;
      const { data } = await api.get(`/sales/franchise/${id}`, { params });
      setRows(data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Unable to load sales');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h5" className="page-title">
          Franchise Sales Details
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Current month and filtered sales history for the selected franchise.
        </Typography>
        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              fullWidth
              label="From Date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              fullWidth
              label="To Date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack direction="row" spacing={1} sx={{ height: '100%', alignItems: 'center' }}>
              <Button variant="contained" onClick={() => load(filters)} sx={{ flex: { xs: 1, md: 'initial' }, minHeight: 44 }}>
                Filter
              </Button>
              <Button
                onClick={() => {
                  setFilters({ from: '', to: '' });
                  load({ from: '', to: '' });
                }}
                sx={{ flex: { xs: 1, md: 'initial' }, minHeight: 44 }}
              >
                Reset
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <CircularProgress />
          </Box>
        ) : err ? (
          <Alert severity="error">{err}</Alert>
        ) : !rows.length ? (
          <Typography color="text.secondary">No sales found for this franchise.</Typography>
        ) : (
          <Box className="table-shell">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Invoice Number</TableCell>
                  <TableCell>Product Name</TableCell>
                  <TableCell>Model</TableCell>
                  <TableCell align="right">Quantity</TableCell>
                  <TableCell>Payment Type</TableCell>
                  <TableCell>Sale Date</TableCell>
                  <TableCell align="right">Total Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={`${row.id}-${row.invoice_no}`}>
                    <TableCell sx={{ fontWeight: 600 }}>{row.invoice_no}</TableCell>
                    <TableCell>{row.product_name}</TableCell>
                    <TableCell>{row.model_name || '—'}</TableCell>
                    <TableCell align="right">{row.qty || 1}</TableCell>
                    <TableCell>{row.payment_type}</TableCell>
                    <TableCell>{formatDate(row.created_at)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {formatCurrency(row.total_amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>
    </Stack>
  );
}
