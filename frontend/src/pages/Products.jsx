import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { formatLabel } from '../utils/display';
import {
  Alert,
  Box,
  Button,
  Grid,
  IconButton,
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
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';

const initialModel = { model_name: '', size: '', mrp: '', selling_price: '' };

const TABLE_COLUMNS = [
  'product_id',
  'product_name',
  'category',
  'model_id',
  'model_name',
  'size',
  'mrp',
  'selling_price',
];

export default function Products() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({
    product_name: '',
    category: '',
    models: [{ ...initialModel }],
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const loadProducts = async () => {
    try {
      const res = await api.get('/products');
      setRows(res.data);
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Failed to load products');
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleModelChange = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      models: prev.models.map((m, idx) => (idx === index ? { ...m, [field]: value } : m)),
    }));
  };

  const addModelRow = () => {
    setForm((prev) => ({
      ...prev,
      models: [...prev.models, { ...initialModel }],
    }));
  };

  const removeModelRow = (index) => {
    setForm((prev) => ({
      ...prev,
      models: prev.models.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setLoading(true);

    try {
      const validModels = form.models.filter((m) => m.model_name.trim());
      if (!validModels.length) {
        setErr('At least one model with a valid model name is required.');
        setLoading(false);
        return;
      }

      await api.post('/products', {
        ...form,
        models: validModels,
      });

      setMsg('Product and models created successfully');
      setForm({ product_name: '', category: '', models: [{ ...initialModel }] });
      await loadProducts();
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Paper className="surface-card" sx={{ p: 3 }}>
        <Typography variant="h5" className="page-title">
          Product Catalog
        </Typography>
        <Typography className="page-copy" sx={{ mb: 2 }}>
          Create products and their pricing models in a structured, easy-to-manage form.
        </Typography>

        {msg && (
          <Alert severity="success" sx={{ my: 1.5 }} onClose={() => setMsg('')}>
            {msg}
          </Alert>
        )}
        {err && (
          <Alert severity="error" sx={{ my: 1.5 }} onClose={() => setErr('')}>
            {err}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={5}>
              <TextField
                required
                fullWidth
                label="Product Name"
                value={form.product_name}
                onChange={(e) => handleFieldChange('product_name', e.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={5}>
              <TextField
                required
                fullWidth
                label="Category"
                value={form.category}
                onChange={(e) => handleFieldChange('category', e.target.value)}
              />
            </Grid>

            {form.models.map((model, index) => (
              <Grid item xs={12} key={index}>
                <Grid container spacing={1.5} alignItems="center">
                  <Grid item xs={12} md={3}>
                    <TextField
                      required
                      fullWidth
                      label="Model Name"
                      value={model.model_name}
                      onChange={(e) => handleModelChange(index, 'model_name', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={3}>
                    <TextField
                      fullWidth
                      label="Size"
                      value={model.size}
                      onChange={(e) => handleModelChange(index, 'size', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={2}>
                    <TextField
                      required
                      type="number"
                      fullWidth
                      label="MRP (₹)"
                      value={model.mrp}
                      onChange={(e) => handleModelChange(index, 'mrp', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={2}>
                    <TextField
                      required
                      type="number"
                      fullWidth
                      label="Selling Price (₹)"
                      value={model.selling_price}
                      onChange={(e) => handleModelChange(index, 'selling_price', e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} md={2}>
                    <IconButton
                      color="error"
                      aria-label="Remove product model"
                      disabled={form.models.length === 1}
                      onClick={() => removeModelRow(index)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Grid>
                </Grid>
              </Grid>
            ))}

            <Grid item xs={12} sx={{ pt: 2 }}>
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={addModelRow}
                sx={{ mr: 1.5 }}
              >
                Add Model
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Save Product'}
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Paper>

      <Paper className="surface-card" sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2, px: 1 }}>
          Product List
        </Typography>
        <Box className="table-shell">
          <Table size="small">
            <TableHead>
              <TableRow>
                {TABLE_COLUMNS.map((col) => (
                  <TableCell key={col}>{formatLabel(col)}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {!rows.length ? (
                <TableRow>
                  <TableCell colSpan={TABLE_COLUMNS.length} sx={{ textAlign: 'center', py: 4 }}>
                    No products found
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row, index) => (
                  <TableRow key={`${row.product_id}-${row.model_id || index}`}>
                    {TABLE_COLUMNS.map((col) => (
                      <TableCell key={col}>{String(row[col] ?? '—')}</TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>
      </Paper>
    </Stack>
  );
}
