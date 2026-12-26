import { useState } from 'react';
import { AppBar, Avatar, Box, Chip, CssBaseline, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Stack, Toolbar, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { DashboardRounded, Inventory2Rounded, ReceiptLongRounded, AssignmentRounded, SwapHorizRounded, AssessmentRounded, StorefrontRounded, MenuRounded, LogoutRounded } from '@mui/icons-material';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../store/authSlice';
import { api } from '../services/api';
import logo from '../assets/logo.png';

const drawerWidth = { md: 248, lg: 272 };
const links = [
  ['/', 'Dashboard', DashboardRounded, false],
  ['inventory', 'Inventory', Inventory2Rounded, false],
  ['sales', 'Sales', ReceiptLongRounded, false],
  ['requests', 'Requests', AssignmentRounded, false],
  ['transfers', 'Transfers', SwapHorizRounded, true],
  ['reports', 'Reports', AssessmentRounded, true],
  ['franchises', 'Franchises', StorefrontRounded, true],
];

export default function AppLayout() {
  const nav = useNavigate();
  const loc = useLocation();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const isAdmin = user?.role_name === 'Super Admin' || user?.role_name === 'Company Admin';
  const visibleLinks = links.filter(([, , , adminOnly]) => isAdmin || !adminOnly);
  const initials = (user?.name || 'J K').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const closeAndNavigate = (path) => { nav(path); setOpen(false); };
  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    const token = localStorage.getItem('token');
    dispatch(logout());
    nav('/login', { replace: true });
    if (token) {
      try {
        await api.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
      } catch (_) {
        /* Local logout already protects the client if the network or token is unavailable. */
      }
    }
    setLoggingOut(false);
  };

  const navigation = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', p: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.25, pt: 1, pb: 3 }}>
        <Box
          component="img"
          src={logo}
          alt="New Jai Kisan Logo"
          sx={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            objectFit: 'cover',
            boxShadow: '0 6px 16px rgba(13, 92, 69, .22)',
            border: '2px solid #e1efe8',
            bgcolor: '#fff',
            flexShrink: 0,
          }}
        />
        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: 17, letterSpacing: '-.4px', lineHeight: 1.2 }}>New Jai Kisan</Typography>
          <Typography sx={{ fontSize: 9.5, letterSpacing: 0.9, color: 'text.secondary', fontWeight: 700 }}>OPERATIONS PLATFORM</Typography>
        </Box>
      </Box>
      <Typography variant="overline" sx={{ px: 1.25, pb: 1, color: 'text.secondary', fontSize: 10, letterSpacing: 1.1 }}>Workspace</Typography>
      <List disablePadding>
        {visibleLinks.map(([path, label, Icon]) => {
          const to = path === '/' ? '/' : `/${path}`;
          const selected = loc.pathname === to || (path !== '/' && loc.pathname.startsWith(`${to}/`));
          return <ListItemButton key={label} selected={selected} onClick={() => closeAndNavigate(to)} aria-current={selected ? 'page' : undefined}>
            <ListItemIcon><Icon fontSize="small" /></ListItemIcon><ListItemText primary={label} primaryTypographyProps={{ fontSize: 14, fontWeight: selected ? 750 : 600 }} />
          </ListItemButton>;
        })}
      </List>
      <Box sx={{ mt: 'auto', p: 1.5, borderRadius: 3, bgcolor: 'rgba(13,92,69,.055)' }}>
        <Typography sx={{ fontSize: 12, fontWeight: 750, color: 'primary.dark' }}>Need help?</Typography>
        <Typography sx={{ mt: .35, fontSize: 11.5, lineHeight: 1.5, color: 'text.secondary' }}>Your workspace keeps stock, requests, transfers, and sales in sync.</Typography>
      </Box>
    </Box>
  );

  return <Box sx={{ display: 'flex', minHeight: '100vh', width: '100%', overflowX: 'clip', bgcolor: 'background.default' }} className="app-shell">
    <CssBaseline />
    <AppBar
      position="fixed"
      elevation={0}
      color="transparent"
      sx={{
        zIndex: (value) => value.zIndex.drawer + 1,
        width: { xs: '100%', md: `calc(100% - ${drawerWidth.md}px)`, lg: `calc(100% - ${drawerWidth.lg}px)` },
        ml: { md: `${drawerWidth.md}px`, lg: `${drawerWidth.lg}px` },
        bgcolor: 'rgba(255,255,255,.88)',
        backdropFilter: 'blur(14px)',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Toolbar sx={{ minHeight: { xs: 64, md: 72 }, px: { xs: 1.25, sm: 2, md: 3 }, gap: { xs: 0.5, sm: 1 } }}>
        {mobile && <IconButton onClick={() => setOpen(true)} aria-label="Open navigation" sx={{ mr: 0.5, width: 44, height: 44 }}><MenuRounded /></IconButton>}
        {mobile && (
          <Box
            component="img"
            src={logo}
            alt="New Jai Kisan"
            sx={{ width: 34, height: 34, borderRadius: '50%', mr: 1, border: '1.5px solid #dce7e1', flexShrink: 0 }}
          />
        )}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: { xs: 14, sm: 15 }, fontWeight: 750, color: 'text.primary' }}>
            {loc.pathname === '/' ? 'Overview' : loc.pathname.split('/').filter(Boolean)[0]?.replace(/^./, (v) => v.toUpperCase())}
          </Typography>
          <Typography noWrap sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 12, color: 'text.secondary' }}>
            New Jai Kisan franchise operations platform
          </Typography>
        </Box>
        {user && Boolean(localStorage.getItem('token')) && <Stack direction="row" spacing={{ xs: 0.75, sm: 1.25 }} alignItems="center" sx={{ flexShrink: 0 }}><Chip label={user.role_name || 'Team member'} size="small" variant="outlined" sx={{ display: { xs: 'none', sm: 'flex' } }} /><Tooltip title={`${user.name || 'User'} — Sign out`}><IconButton onClick={handleLogout} disabled={loggingOut} aria-label="Logout" sx={{ width: 42, height: 42 }}><Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 12, fontWeight: 800 }}>{initials}</Avatar></IconButton></Tooltip></Stack>}
      </Toolbar>
    </AppBar>
    <Drawer variant={mobile ? 'temporary' : 'permanent'} open={mobile ? open : true} onClose={() => setOpen(false)} ModalProps={{ keepMounted: true }} sx={{ width: { md: drawerWidth.md, lg: drawerWidth.lg }, flexShrink: 0, '& .MuiDrawer-paper': { width: { xs: 272, md: drawerWidth.md, lg: drawerWidth.lg }, maxWidth: '85vw', boxSizing: 'border-box' } }}>{navigation}</Drawer>
    <Box component="main" className="content-shell" sx={{ flexGrow: 1, minWidth: 0, mt: { xs: '64px', md: '72px' }, p: { xs: 1.5, sm: 2.5, md: 3, lg: 4 } }}><Outlet /></Box>
  </Box>;
}
