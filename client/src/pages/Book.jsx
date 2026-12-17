import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { todayString } from '../utils/format';

export default function Book() {
  const [resources, setResources] = useState([]);
  const [resourceId, setResourceId] = useState('');
  const [date, setDate] = useState(todayString());
  const [slots, setSlots] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    api
      .get('/resources')
      .then((res) => {
        setResources(res.data.resources);
        if (res.data.resources[0]) setResourceId(res.data.resources[0]._id);
      })
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoaded(true));
  }, []);

  const loadSlots = () => {
    if (!resourceId || !date) return;
    api
      .get(`/resources/${resourceId}/availability`, { params: { date } })
      .then((res) => setSlots(res.data.slots))
      .catch((err) => {
        setSlots([]);
        setError(errMsg(err));
      });
  };

  useEffect(loadSlots, [resourceId, date]);

  const book = async (startTime) => {
    setError('');
    setSuccess('');
    try {
      await api.post('/bookings', { resourceId, date, startTime });
      setSuccess(`Booked ${startTime} on ${date}`);
    } catch (err) {
      setError(errMsg(err));
    }
    loadSlots(); // refresh so the grid shows the latest state
  };

  if (!loaded) return <p className="msg">Loading...</p>;
  if (resources.length === 0) {
    return <p className="msg">No resources yet. An admin needs to add one.</p>;
  }

  return (
    <div className="card">
      <h2>Book a slot</h2>
      <div className="row">
        <label>
          Resource
          <select value={resourceId} onChange={(e) => setResourceId(e.target.value)}>
            {resources.map((r) => (
              <option key={r._id} value={r._id}>
                {r.name} ({r.type})
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input type="date" value={date} min={todayString()} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <div className="slots">
        {slots.map((s) => (
          <button
            key={s.label}
            className={`slot ${s.status}${s.mine ? ' mine' : ''}`}
            disabled={s.status !== 'available'}
            onClick={() => book(s.label)}
          >
            {s.label}
            <small>{s.mine ? 'yours' : s.status}</small>
          </button>
        ))}
      </div>
    </div>
  );
}