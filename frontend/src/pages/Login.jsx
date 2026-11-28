import { Alert, Box, Button, CircularProgress, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import { LockRounded } from '@mui/icons-material';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { setAuth } from '../store/authSlice';
import logo from '../assets/logo.png';

export default function Login() {
  const [email, setEmail] = useState('admin@jaykisan.com');
  const [password, setPassword] = useState('Admin@123');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const nav = useNavigate();
  async function submit(event) {
    event.preventDefault(); setErr(''); setLoading(true);
    try { const { data } = await api.post('/auth/login', { email, password }); dispatch(setAuth(data)); nav('/'); }
    catch (error) { setErr(error.response?.data?.message || 'Unable to sign in. Check your email and password.'); }
    finally { setLoading(false); }
  }
  return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', px: 2, py: 4, bgcolor: '#f5f9f6', background: 'radial-gradient(circle at 15% 10%, #dff1e6 0, transparent 30rem), radial-gradient(circle at 90% 90%, #eaf3d9 0, transparent 25rem)' }}>
    <Container maxWidth="sm"><Paper elevation={0} sx={{ overflow: 'hidden', borderRadius: 5, boxShadow: '0 24px 64px rgba(14, 64, 45, .14)' }}>
      <Box sx={{ p: { xs: 3, sm: 4 }, bgcolor: 'primary.main', color: '#fff' }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box
            component="img"
            src={logo}
            alt="New Jai Kisan Logo"
            sx={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              objectFit: 'cover',
              boxShadow: '0 4px 16px rgba(0,0,0,.22)',
              border: '2.5px solid #fff',
              bgcolor: '#fff',
              flexShrink: 0
            }}
          />
          <Box>
            <Typography sx={{ fontSize: 22, fontWeight: 800, letterSpacing: '-.4px' }}>New Jai Kisan</Typography>
            <Typography sx={{ fontSize: 11, opacity: .92, letterSpacing: 1, fontWeight: 700 }}>OPERATIONS PLATFORM</Typography>
            <Typography sx={{ fontSize: 11, opacity: .85, fontWeight: 500 }}>शेतीची प्रगती, आमची बांधिलकी</Typography>
          </Box>
        </Stack>
      </Box>
      <Box sx={{ p: { xs: 3, sm: 4.5 } }}><Stack spacing={3}><Box><Typography variant="h4">Welcome back</Typography><Typography sx={{ mt: .75, color: 'text.secondary' }}>Sign in to your secure franchise operations workspace.</Typography></Box>{err && <Alert severity="error">{err}</Alert>}<Box component="form" onSubmit={submit}><Stack spacing={2.25}><TextField required autoFocus autoComplete="email" fullWidth label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><TextField required autoComplete="current-password" fullWidth label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /><Button type="submit" size="large" variant="contained" fullWidth disabled={loading} startIcon={loading ? <CircularProgress size={17} color="inherit" /> : <LockRounded />}>{loading ? 'Signing in…' : 'Sign in securely'}</Button></Stack></Box><Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>Access is restricted to authorised JayKisan users.</Typography></Stack></Box>
    </Paper></Container>
  </Box>;
}

