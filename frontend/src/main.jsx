import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider, useSelector } from 'react-redux';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CssBaseline } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { store } from './store/store';
import AppLayout from './components/AppLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Franchises from './pages/Franchises';
import Products from './pages/Products';
import Inventory from './pages/Inventory';
import Sales from './pages/Sales';
import Requests from './pages/Requests';
import Transfers from './pages/Transfers';
import Reports from './pages/Reports';
import FranchiseDetails from './pages/FranchiseDetails';
import FranchiseSales from './pages/FranchiseSales';
import FranchiseRequests from './pages/FranchiseRequests';
import './styles.css';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0d5c45', dark: '#083f31', light: '#e7f3ed', contrastText: '#ffffff' },
    secondary: { main: '#536b61', light: '#edf4ef' },
    background: { default: '#f6f8f7', paper: '#ffffff' },
    text: { primary: '#172b24', secondary: '#63756e' },
    success: { main: '#157347' },
    warning: { main: '#ad6c00' },
    error: { main: '#bb3030' },
    info: { main: '#2563eb' }
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: 'Inter, Roboto, "Segoe UI", Arial, sans-serif',
    h4: { fontWeight: 800, lineHeight: 1.16, letterSpacing: '-.7px' },
    h5: { fontWeight: 800, lineHeight: 1.22, letterSpacing: '-.45px' },
    h6: { fontWeight: 750, lineHeight: 1.3, letterSpacing: '-.2px' },
    body1: { fontSize: '0.95rem', lineHeight: 1.6 },
    body2: { fontSize: '0.9rem', lineHeight: 1.5 }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: '#f4f6f8', color: '#18212d' },
        '*': { boxSizing: 'border-box' },
        a: { color: 'inherit', textDecoration: 'none' }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          border: '1px solid #e2eae5',
          boxShadow: '0 6px 24px rgba(19, 48, 38, 0.055)',
          backgroundImage: 'none'
        }
      }
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 10,
          textTransform: 'none',
          fontWeight: 600,
          padding: '8px 15px',
          minHeight: 40
        },
        containedPrimary: { boxShadow: 'none' }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 10, backgroundColor: '#ffffff', transition: 'box-shadow .18s ease, border-color .18s ease', '&.Mui-focused': { boxShadow: '0 0 0 3px rgba(13,92,69,.12)' } },
        input: { fontSize: '0.95rem' }
      }
    },
    MuiTableCell: {
      styleOverrides: {
        head: { fontWeight: 750, color: '#526860', backgroundColor: '#f4f8f6', fontSize: '0.72rem', letterSpacing: '.04em', textTransform: 'uppercase' },
        root: { borderColor: '#e8efeb', padding: '13px 16px' }
      }
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: 999, fontWeight: 600 } }
    },
    MuiDrawer: {
      styleOverrides: { paper: { borderRight: '1px solid #e2eae5', backgroundColor: '#ffffff' } }
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 10, marginBottom: 4, minHeight: 44,
          '& .MuiListItemIcon-root': { minWidth: 34, color: '#73847c' },
          '&.Mui-selected': { backgroundColor: '#e7f3ed', color: '#0d5c45', '& .MuiListItemIcon-root': { color: '#0d5c45' } },
          '&.Mui-selected:hover': { backgroundColor: '#dceee6' }
        }
      }
    }
  }
});
function Protected({children}){return localStorage.getItem('token') ? children : <Navigate to="/login" replace />}
function RoleGate({children, allowAdmin}){const user=useSelector(s=>s.auth.user); const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin'; if (allowAdmin && !isAdmin) return <Navigate to="/" replace />; return children;}
createRoot(document.getElementById('root')).render(
  <Provider store={store}><ThemeProvider theme={theme}><CssBaseline /><BrowserRouter><Routes>
    <Route path="/login" element={<Login/>}/>
    <Route path="/" element={<Protected><AppLayout/></Protected>}>
      <Route index element={<Dashboard/>}/>
      <Route path="inventory" element={<Inventory/>}/>
      <Route path="sales" element={<Sales/>}/>
      <Route path="requests" element={<Requests/>}/>
      <Route path="transfers" element={<Transfers/>}/>
      <Route path="reports" element={<Reports/>}/>
      <Route path="franchises" element={<RoleGate allowAdmin><Franchises/></RoleGate>}/>
      <Route path="franchises/:id" element={<FranchiseDetails/>}/>
      <Route path="sales/franchise/:id" element={<FranchiseSales/>}/>
      <Route path="requests/franchise/:id" element={<FranchiseRequests/>}/>
      <Route path="products" element={<RoleGate allowAdmin><Products/></RoleGate>}/>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />}/>
  </Routes></BrowserRouter></ThemeProvider></Provider>
);
