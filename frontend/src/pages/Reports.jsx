import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  InputAdornment,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import FilterListIcon from '@mui/icons-material/FilterList';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SearchIcon from '@mui/icons-material/Search';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AssessmentIcon from '@mui/icons-material/Assessment';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import AssignmentIcon from '@mui/icons-material/Assignment';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import StoreIcon from '@mui/icons-material/Store';
import PaymentIcon from '@mui/icons-material/Payment';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CancelIcon from '@mui/icons-material/Cancel';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import StorefrontIcon from '@mui/icons-material/Storefront';

import { useSelector } from 'react-redux';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { formatDate, formatLabel, formatCurrency } from '../utils/display';

const tabs = [
  { key: 'sales', label: 'Sales Report', endpoint: '/reports/sales', icon: <TrendingUpIcon fontSize="small" /> },
  { key: 'inventory', label: 'Inventory Report', endpoint: '/reports/inventory', icon: <Inventory2Icon fontSize="small" /> },
  { key: 'transfers', label: 'Stock Transfers', endpoint: '/reports/transfers', icon: <SwapHorizIcon fontSize="small" /> },
  { key: 'requests', label: 'Product Requests', endpoint: '/reports/requests', icon: <AssignmentIcon fontSize="small" /> },
  { key: 'movement', label: 'Inventory Movement', endpoint: '/reports/movement', icon: <LocalShippingIcon fontSize="small" /> },
  { key: 'stock', label: 'Franchise Stock', endpoint: '/reports/stock', icon: <StoreIcon fontSize="small" /> },
  { key: 'payments', label: 'Payment Report', endpoint: '/reports/payments', icon: <PaymentIcon fontSize="small" /> }
];

async function downloadReport(name, startDate, endDate) {
  const params = { export: 'excel' };
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  const res = await api.get(`/reports/${name}`, { params, responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}_report_${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

function isDateValue(column, value) {
  if (value === null || value === undefined || value === '') return false;
  if (value instanceof Date) return true;
  const colLower = String(column).toLowerCase();
  if (colLower.includes('date') || colLower.includes('at') || colLower.includes('time') || colLower.includes('created') || colLower.includes('updated')) {
    return !isNaN(new Date(value).getTime());
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed) || /^\d{4}\/\d{2}\/\d{2}/.test(trimmed)) {
      return !isNaN(new Date(trimmed).getTime());
    }
  }
  return false;
}

function renderStatusBadge(valueStr) {
  const val = String(valueStr).trim();
  const lower = val.toLowerCase();

  if (['received', 'completed', 'approved', 'paid', 'success', 'active'].includes(lower)) {
    return (
      <Chip
        icon={<CheckCircleIcon style={{ fontSize: 16 }} />}
        label={val}
        size="small"
        color="success"
        variant="outlined"
        sx={{ fontWeight: 700, borderRadius: '8px' }}
      />
    );
  }
  if (['pending', 'in transit', 'processing', 'in_progress', 'partially_received'].includes(lower)) {
    return (
      <Chip
        icon={<HourglassEmptyIcon style={{ fontSize: 16 }} />}
        label={val}
        size="small"
        color="warning"
        variant="outlined"
        sx={{ fontWeight: 700, borderRadius: '8px' }}
      />
    );
  }
  if (['cancelled', 'rejected', 'failed', 'out_of_stock'].includes(lower)) {
    return (
      <Chip
        icon={<CancelIcon style={{ fontSize: 16 }} />}
        label={val}
        size="small"
        color="error"
        variant="outlined"
        sx={{ fontWeight: 700, borderRadius: '8px' }}
      />
    );
  }
  return null;
}

function formatCellValue(column, value) {
  if (value === null || value === undefined || value === '') return '—';

  const colLower = String(column).toLowerCase();

  if (colLower === 'status') {
    const badge = renderStatusBadge(value);
    if (badge) return badge;
  }

  if (isDateValue(column, value)) {
    return formatDate(value);
  }

  if (colLower.includes('price') || colLower.includes('amount') || colLower.includes('total') || colLower.includes('rate')) {
    if (!isNaN(Number(value)) && String(value).trim() !== '') {
      return formatCurrency(value);
    }
  }

  return String(value);
}

function getPresetDates(presetType) {
  const now = new Date();
  const formatIsoDate = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = formatIsoDate(now);

  if (presetType === 'today') {
    return { start: todayStr, end: todayStr };
  }
  if (presetType === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const yStr = formatIsoDate(y);
    return { start: yStr, end: yStr };
  }
  if (presetType === 'week') {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    return { start: formatIsoDate(startOfWeek), end: todayStr };
  }
  if (presetType === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: formatIsoDate(startOfMonth), end: todayStr };
  }
  if (presetType === 'last30') {
    const start30 = new Date(now);
    start30.setDate(start30.getDate() - 29);
    return { start: formatIsoDate(start30), end: todayStr };
  }
  return { start: '', end: '' };
}

export default function Reports() {
  const user = useSelector((s) => s.auth.user);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const [tab, setTab] = useState(0);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activePreset, setActivePreset] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErr('');
      try {
        const params = {};
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
        const { data } = await api.get(tabs[tab].endpoint, { params });
        if (active) setRows(data);
      } catch (e) {
        if (active) setErr(e.response?.data?.message || e.message || 'Unable to load report data');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [tab, startDate, endDate]);

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchesSearch =
        !search ||
        Object.values(row).some((val) =>
          String(val || '')
            .toLowerCase()
            .includes(search.toLowerCase())
        );

      if (!matchesSearch) return false;

      const dateVal =
        row.created_at ||
        row.date ||
        row.transfer_date ||
        row.timestamp ||
        Object.values(row).find((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v));

      if (dateVal && (startDate || endDate)) {
        const rowDate = new Date(dateVal);
        if (!isNaN(rowDate.getTime())) {
          if (startDate) {
            const s = new Date(`${startDate}T00:00:00`);
            if (rowDate < s) return false;
          }
          if (endDate) {
            const e = new Date(`${endDate}T23:59:59.999`);
            if (rowDate > e) return false;
          }
        }
      }
      return true;
    });
  }, [rows, search, startDate, endDate]);

  const pageRows = filteredRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const activeDateFilterText = useMemo(() => {
    if (!startDate && !endDate) return null;
    if (startDate && endDate) {
      if (startDate === endDate) return `Date: ${formatDate(startDate)}`;
      return `Range: ${formatDate(startDate)} – ${formatDate(endDate)}`;
    }
    if (startDate) return `From: ${formatDate(startDate)}`;
    return `Up to: ${formatDate(endDate)}`;
  }, [startDate, endDate]);

  const metrics = useMemo(() => {
    const totalRecords = filteredRows.length;
    let totalAmount = 0;
    let totalQuantity = 0;

    filteredRows.forEach((r) => {
      const amt = Number(r.total_amount || r.amount || r.selling_price || 0);
      if (!isNaN(amt)) totalAmount += amt;

      const qty = Number(r.qty || r.quantity || r.quantity_change || 0);
      if (!isNaN(qty)) totalQuantity += Math.abs(qty);
    });

    return { totalRecords, totalAmount, totalQuantity };
  }, [filteredRows]);

  function applyPresetFilter(presetKey) {
    if (activePreset === presetKey && presetKey !== 'clear') {
      setActivePreset('');
      setStartDate('');
      setEndDate('');
    } else {
      setActivePreset(presetKey === 'clear' ? '' : presetKey);
      const { start, end } = getPresetDates(presetKey);
      setStartDate(start);
      setEndDate(end);
    }
    setPage(0);
  }

  async function runExport() {
    setErr('');
    setExporting(true);
    try {
      await downloadReport(tabs[tab].key, startDate, endDate);
    } catch (e) {
      setErr(e.response?.data?.message || 'Report download failed');
    } finally {
      setExporting(false);
    }
  }

  const columns = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <Stack spacing={3}>
      {/* Header Banner */}
      <Paper className="surface-card" sx={{ p: { xs: 2, sm: 2.5, md: 3.5 } }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', lg: 'center' }} spacing={2}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 3,
                  bgcolor: 'rgba(13, 92, 69, 0.1)',
                  color: '#0d5c45',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <AssessmentIcon fontSize="medium" />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" className="page-title" sx={{ fontWeight: 800 }}>
                  Executive Reports & Analytics
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Real-time operational reporting with granular date range filtering and export capabilities.
                </Typography>
              </Box>
            </Stack>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'center' }} flexWrap="wrap" useFlexGap>
            <Chip
              icon={isAdmin ? <AdminPanelSettingsIcon fontSize="small" /> : <StorefrontIcon fontSize="small" />}
              label={isAdmin ? 'Super Admin Access' : `Franchise: ${user?.franchise_name || 'My Branch'}`}
              color={isAdmin ? 'primary' : 'default'}
              variant="outlined"
              sx={{ fontWeight: 600, px: 0.5, alignSelf: { xs: 'flex-start', sm: 'center' }, maxWidth: '100%' }}
            />
            <Button
              variant="contained"
              color="primary"
              startIcon={exporting ? <CircularProgress size={18} color="inherit" /> : <FileDownloadIcon />}
              onClick={runExport}
              disabled={exporting || !filteredRows.length}
              sx={{
                borderRadius: '10px',
                px: 2.5,
                py: 1,
                fontWeight: 700,
                boxShadow: '0 4px 14px rgba(13, 92, 69, 0.25)',
                width: { xs: '100%', sm: 'auto' },
              }}
            >
              {exporting ? 'Exporting...' : 'Export Excel'}
            </Button>
          </Stack>
        </Stack>

        {/* Executive KPI Metric Cards */}
        <Grid container spacing={{ xs: 1.5, sm: 2.5 }} sx={{ mt: 1 }}>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card className="report-kpi-card" sx={{ height: '100%' }}>
              <CardContent sx={{ p: '0 !important' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                      Total Records
                    </Typography>
                    <Typography variant="h4" fontWeight={800} color="#0f3d2f" sx={{ mt: 0.5 }}>
                      {loading ? '...' : metrics.totalRecords.toLocaleString()}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {activeDateFilterText ? 'Matching active filter' : 'All available entries'}
                    </Typography>
                  </Box>
                  <Box className="report-kpi-icon">
                    <AssessmentIcon />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card className="report-kpi-card" sx={{ height: '100%' }}>
              <CardContent sx={{ p: '0 !important' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                      Total Volume / Amount
                    </Typography>
                    <Typography variant="h5" fontWeight={800} color="#0d5c45" sx={{ mt: 0.5 }}>
                      {loading
                        ? '...'
                        : metrics.totalAmount > 0
                        ? formatCurrency(metrics.totalAmount)
                        : `${metrics.totalQuantity.toLocaleString()} Units`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Sum of report dataset
                    </Typography>
                  </Box>
                  <Box className="report-kpi-icon">
                    <TrendingUpIcon />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card className="report-kpi-card" sx={{ height: '100%' }}>
              <CardContent sx={{ p: '0 !important' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                      Active Date Filter
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={700} color="#172b24" sx={{ mt: 0.5 }}>
                      {activeDateFilterText || 'All Time'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Display Format: DD/MM/YYYY
                    </Typography>
                  </Box>
                  <Box className="report-kpi-icon">
                    <CalendarTodayIcon />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card className="report-kpi-card" sx={{ height: '100%' }}>
              <CardContent sx={{ p: '0 !important' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} textTransform="uppercase" letterSpacing={0.5}>
                      Current View
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={800} color="#0d5c45" sx={{ mt: 0.5 }}>
                      {tabs[tab].label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {tabs[tab].key.toUpperCase()} Analytics
                    </Typography>
                  </Box>
                  <Box className="report-kpi-icon">{tabs[tab].icon}</Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Tab Selection Navigation */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 3 }}>
          <Tabs
            value={tab}
            onChange={(_, value) => {
              setTab(value);
              setPage(0);
            }}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              '& .MuiTab-root': {
                minHeight: 48,
                fontWeight: 700,
                fontSize: '0.9rem',
                gap: 1,
              },
            }}
          >
            {tabs.map((item) => (
              <Tab key={item.key} icon={item.icon} iconPosition="start" label={item.label} />
            ))}
          </Tabs>
        </Box>

        {/* Filter Control Bar */}
        <Paper className="report-filter-box" sx={{ p: { xs: 2, sm: 2.5 }, mt: 2.5 }}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={1}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <FilterListIcon color="primary" fontSize="small" />
                <Typography variant="subtitle2" fontWeight={700} color="#0f3d2f">
                  Date Range & Search Filters
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {['inventory', 'stock'].includes(tabs[tab].key) && (
                  <Chip
                    label="Live Stock Snapshot (No Date Column)"
                    size="small"
                    variant="outlined"
                    sx={{ fontWeight: 600 }}
                  />
                )}
                {activeDateFilterText && (
                  <Chip
                    icon={<CalendarTodayIcon style={{ fontSize: 14 }} />}
                    label={activeDateFilterText}
                    color="primary"
                    size="small"
                    sx={{ fontWeight: 600 }}
                  />
                )}
              </Stack>
            </Stack>

            <Grid container spacing={2} alignItems="center">
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="From Date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActivePreset('');
                    setPage(0);
                  }}
                  inputProps={{ max: endDate || undefined }}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="To Date"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActivePreset('');
                    setPage(0);
                  }}
                  inputProps={{ min: startDate || undefined }}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search Records"
                  placeholder="Search by invoice, franchise, customer, product..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  InputLabelProps={{ shrink: true }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon color="action" fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Grid>
            </Grid>

            {/* Quick Filter Preset Chips */}
            <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={1} sx={{ pt: 0.5 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ mr: 0.5 }}>
                Quick Presets:
              </Typography>
              <Chip
                label="Today"
                size="small"
                variant={activePreset === 'today' ? 'filled' : 'outlined'}
                color={activePreset === 'today' ? 'primary' : 'default'}
                onClick={() => applyPresetFilter('today')}
                clickable
                sx={{ fontWeight: 600 }}
              />
              <Chip
                label="Yesterday"
                size="small"
                variant={activePreset === 'yesterday' ? 'filled' : 'outlined'}
                color={activePreset === 'yesterday' ? 'primary' : 'default'}
                onClick={() => applyPresetFilter('yesterday')}
                clickable
                sx={{ fontWeight: 600 }}
              />
              <Chip
                label="This Week"
                size="small"
                variant={activePreset === 'week' ? 'filled' : 'outlined'}
                color={activePreset === 'week' ? 'primary' : 'default'}
                onClick={() => applyPresetFilter('week')}
                clickable
                sx={{ fontWeight: 600 }}
              />
              <Chip
                label="This Month"
                size="small"
                variant={activePreset === 'month' ? 'filled' : 'outlined'}
                color={activePreset === 'month' ? 'primary' : 'default'}
                onClick={() => applyPresetFilter('month')}
                clickable
                sx={{ fontWeight: 600 }}
              />
              <Chip
                label="Last 30 Days"
                size="small"
                variant={activePreset === 'last30' ? 'filled' : 'outlined'}
                color={activePreset === 'last30' ? 'primary' : 'default'}
                onClick={() => applyPresetFilter('last30')}
                clickable
                sx={{ fontWeight: 600 }}
              />
              {(startDate || endDate || search || activePreset) && (
                <Chip
                  icon={<RestartAltIcon fontSize="small" />}
                  label="Clear All Filters"
                  size="small"
                  color="secondary"
                  variant="outlined"
                  onClick={() => {
                    applyPresetFilter('clear');
                    setSearch('');
                  }}
                  clickable
                  sx={{ fontWeight: 700 }}
                />
              )}
            </Stack>
          </Stack>
        </Paper>

        {err && <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>{err}</Alert>}

        {/* Data Table */}
        {loading ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <CircularProgress size={44} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              Loading executive report metrics...
            </Typography>
          </Box>
        ) : !filteredRows.length ? (
          <Paper variant="outlined" sx={{ py: 8, textAlign: 'center', mt: 2, borderRadius: 3, borderStyle: 'dashed' }}>
            <AssessmentIcon sx={{ fontSize: 54, color: 'text.disabled', mb: 1 }} />
            <Typography variant="h6" fontWeight={700} color="text.secondary">
              No matching report records found
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 460, mx: 'auto' }}>
              Try adjusting your date range filter or search term to view executive data.
            </Typography>
            {(startDate || endDate || search) && (
              <Button
                variant="outlined"
                size="small"
                color="primary"
                sx={{ mt: 2 }}
                onClick={() => {
                  applyPresetFilter('clear');
                  setSearch('');
                }}
              >
                Reset Filters
              </Button>
            )}
          </Paper>
        ) : (
          <Box className="table-shell" sx={{ mt: 2.5 }}>
            <Table size="small">
              <TableHead className="report-table-head">
                <TableRow>
                  {columns.map((column) => (
                    <TableCell key={column}>{formatLabel(column)}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((row, index) => (
                  <TableRow key={`${row.id || index}-${tab}`} className="report-table-row">
                    {columns.map((column) => (
                      <TableCell key={`${row.id || index}-${column}`} className="report-table-cell">
                        {formatCellValue(column, row[column])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={filteredRows.length}
              page={page}
              rowsPerPage={rowsPerPage}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              onRowsPerPageChange={(event) => {
                setRowsPerPage(parseInt(event.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[10, 25, 50, 100]}
              sx={{ px: 2 }}
            />
          </Box>
        )}
      </Paper>
    </Stack>
  );
}
