import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { formatDateTime } from '../utils/format';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/bookings/mine')
      .then((res) => setBookings(res.data.bookings))
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const cancel = async (id) => {
    setError('');
    try {
      await api.patch(`/bookings/${id}/cancel`);
    } catch (err) {
      setError(errMsg(err));
    }
    load();
  };

  if (loading) return <p className="msg">Loading...</p>;

  return (
    <div className="card">
      <h2>My bookings</h2>
      {error && <p className="error">{error}</p>}
      {bookings.length === 0 && <p className="msg">No bookings yet.</p>}
      <ul className="list">
        {bookings.map((b) => (
          <li key={b._id}>
            <span>
              <strong>{b.resource?.name}</strong> · {formatDateTime(b.startTime)}
            </span>
            <span className={`badge ${b.status}`}>{b.status}</span>
            {b.status === 'confirmed' && new Date(b.startTime) > new Date() && (
              <button onClick={() => cancel(b._id)}>Cancel</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}