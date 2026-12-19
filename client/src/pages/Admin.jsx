import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { formatDateTime } from '../utils/format';

const emptyForm = { name: '', type: '', openTime: '06:00', closeTime: '22:00', slotMinutes: 60 };

export default function Admin() {
  const [resources, setResources] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadResources = () =>
    api
      .get('/resources')
      .then((res) => setResources(res.data.resources))
      .catch((err) => setError(errMsg(err)));

  const loadBookings = () =>
    api
      .get('/bookings', { params: date ? { date } : {} })
      .then((res) => setBookings(res.data.bookings))
      .catch((err) => setError(errMsg(err)));

  useEffect(() => {
    loadResources();
  }, []);

  useEffect(() => {
    loadBookings();
  }, [date]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const edit = async (id) => {
    setError('');
    try {
      const res = await api.get(`/resources/${id}`);
      const r = res.data.resource;
      setForm({ name: r.name, type: r.type, openTime: r.openTime, closeTime: r.closeTime, slotMinutes: r.slotMinutes });
      setEditingId(id);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const cancelEdit = () => {
    resetForm();
  };

  const create = async (e) => {
    e.preventDefault();
    if (editingId) {
      await updateResource(e);
      return;
    }
    setError('');
    setSaving(true);
    try {
      await api.post('/resources', { ...form, slotMinutes: Number(form.slotMinutes) });
      resetForm();
      loadResources();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const updateResource = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.put(`/resources/${editingId}`, { ...form, slotMinutes: Number(form.slotMinutes) });
      resetForm();
      loadResources();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const removeResource = async (id) => {
    if (!window.confirm('Delete this resource?')) return;
    setError('');
    try {
      await api.delete(`/resources/${id}`);
      if (id === editingId) resetForm();
      loadResources();
      loadBookings();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const cancel = async (id) => {
    setError('');
    try {
      await api.patch(`/bookings/${id}/cancel`);
    } catch (err) {
      setError(errMsg(err));
    }
    loadBookings();
  };

  return (
    <>
      {error && <p className="error">{error}</p>}

      <div className="card">
        <h2>Resources</h2>
        <form onSubmit={create} className="row">
          <label>Name<input name="name" value={form.name} onChange={change} required /></label>
          <label>Type<input name="type" value={form.type} onChange={change} required /></label>
          <label>Opens<input name="openTime" type="time" value={form.openTime} onChange={change} required /></label>
          <label>Closes<input name="closeTime" type="time" value={form.closeTime} onChange={change} required /></label>
          <label>Slot (min)<input name="slotMinutes" type="number" value={form.slotMinutes} onChange={change} required /></label>
          <button type="submit" disabled={saving}>{editingId ? 'Update' : 'Add'}</button>
          {editingId && <button type="button" onClick={cancelEdit} disabled={saving}>Cancel</button>}
        </form>
        <ul className="list">
          {resources.map((r) => (
            <li key={r._id}>
              <span>
                <strong>{r.name}</strong> ({r.type}) · {r.openTime} to {r.closeTime} · {r.slotMinutes} min
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={() => edit(r._id)}>Edit</button>
                <button onClick={() => removeResource(r._id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2>All bookings</h2>
        <label>
          Filter by date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {bookings.length === 0 && <p className="msg">No bookings found.</p>}
        <ul className="list">
          {bookings.map((b) => (
            <li key={b._id}>
              <span>
                <strong>{b.resource?.name}</strong> · {formatDateTime(b.startTime)} · {b.user?.name} ({b.user?.email})
              </span>
              <span className={`badge ${b.status}`}>{b.status}</span>
              {b.status === 'confirmed' && new Date(b.startTime) > new Date() && (
                <button onClick={() => cancel(b._id)}>Cancel</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}