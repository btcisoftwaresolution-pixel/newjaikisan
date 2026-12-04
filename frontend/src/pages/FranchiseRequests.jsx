import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { api } from '../services/api';
import { formatDate } from '../utils/display';

export default function FranchiseRequests() {
  const { id } = useParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErr('');
      try {
        const { data } = await api.get(`/requests/franchise/${id}`);
        if (active) setRows(data);
      } catch (e) {
        if (active) setErr(e.response?.data?.message || e.message || 'Unable to load requests');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'Approved':
      case 'Fulfilled':
        return 'success';
      case 'Rejected':
        return 'error';
      default:
        return 'warning';
    }
  };

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h5" className="page-title">
          Franchise Request Details
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          View request history with status progress for the selected franchise.
        </Typography>
      </Paper>

      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        {loading ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <CircularProgress />
          </Box>
        ) : err ? (
          <Alert severity="error">{err}</Alert>
        ) : !rows.length ? (
          <Typography color="text.secondary">No requests found for this franchise.</Typography>
        ) : (
          <Box className="table-shell">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Product</TableCell>
                  <TableCell>Model</TableCell>
                  <TableCell>Qty</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Remarks</TableCell>
                  <TableCell>Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{row.product_name}</TableCell>
                    <TableCell>{row.model_name || '—'}</TableCell>
                    <TableCell>{row.qty}</TableCell>
                    <TableCell>
                      <Chip
                        label={row.status}
                        size="small"
                        color={getStatusColor(row.status)}
                      />
                    </TableCell>
                    <TableCell>{row.remarks || '—'}</TableCell>
                    <TableCell>{formatDate(row.created_at)}</TableCell>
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
