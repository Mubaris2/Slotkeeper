import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import Admin from './Admin';
import api from '../api/client';

vi.mock('../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn(), patch: vi.fn() },
  errMsg: (err) => err.response?.data?.message || err.message,
}));

const court = { _id: 'r1', name: 'Court A', type: 'badminton', openTime: '06:00', closeTime: '22:00', slotMinutes: 60 };

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation((url) => {
    if (url === '/resources') return Promise.resolve({ data: { resources: [court] } });
    if (url === '/resources/r1') return Promise.resolve({ data: { resource: court } });
    if (url === '/bookings') return Promise.resolve({ data: { bookings: [] } });
    return Promise.reject(new Error(`unexpected ${url}`));
  });
});
afterEach(cleanup);

async function openEdit() {
  render(<Admin />);
  fireEvent.click(await screen.findByText('Edit'));
  await screen.findByText('Update');
}

describe('Admin edit resource', () => {
  it('pre-fills the form', async () => {
    await openEdit();
    expect(screen.getByLabelText('Name').value).toBe('Court A');
    expect(screen.getByLabelText('Slot (min)').value).toBe('60');
  });

  it('sends PUT with a numeric slotMinutes and returns to add mode', async () => {
    api.put.mockResolvedValue({ data: {} });
    await openEdit();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Court B' } });
    fireEvent.click(screen.getByText('Update'));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/resources/r1', {
        name: 'Court B', type: 'badminton', openTime: '06:00', closeTime: '22:00', slotMinutes: 60,
      })
    );
    await screen.findByText('Add');
  });

  it('shows the server message on 409 and stays in edit mode', async () => {
    api.put.mockRejectedValue({ response: { data: { message: 'Future bookings exist' } } });
    await openEdit();
    fireEvent.click(screen.getByText('Update'));
    expect(await screen.findByText('Future bookings exist')).toBeTruthy();
    expect(screen.getByText('Update')).toBeTruthy();
  });

  it('disables save while the request runs and sends one request', async () => {
    let finish;
    api.put.mockReturnValue(new Promise((r) => { finish = r; }));
    await openEdit();
    fireEvent.click(screen.getByText('Update'));
    await waitFor(() => expect(screen.getByText('Update').disabled).toBe(true));
    fireEvent.click(screen.getByText('Update'));
    expect(api.put).toHaveBeenCalledTimes(1);
    finish({ data: {} });
    await waitFor(() => expect(screen.getByText('Add').disabled).toBe(false));
  });

  it('cancel clears the form and sends nothing', async () => {
    await openEdit();
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.getByLabelText('Name').value).toBe('');
    expect(screen.getByText('Add')).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('deleting the resource being edited leaves edit mode', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.delete.mockResolvedValue({ data: {} });
    await openEdit();
    fireEvent.click(screen.getByText('Delete'));
    await waitFor(() => expect(api.delete).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText('Add')).toBeTruthy());
  });
});