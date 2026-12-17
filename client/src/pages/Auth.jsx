import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';

export default function Auth({ mode }) {
  const isLogin = mode === 'login';
  const { authenticate } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = isLogin ? { email: form.email, password: form.password } : form;
      await authenticate(mode, body);
      navigate('/');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card narrow">
      <h2>{isLogin ? 'Login' : 'Create account'}</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={submit}>
        {!isLogin && (
          <label>
            Name
            <input name="name" value={form.name} onChange={change} required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" value={form.email} onChange={change} required />
        </label>
        <label>
          Password
          <input name="password" type="password" value={form.password} onChange={change} required />
        </label>
        <button disabled={busy}>{busy ? 'Please wait...' : isLogin ? 'Login' : 'Register'}</button>
      </form>
    </div>
  );
}