// Reels 59 QA: two models downloaded together; a late "verifying" progress tick after model.installed left the row on
// "Memverifikasi…" until the Model Manager was reopened.
import { describe, expect, it } from 'vitest';
import { initialState, reducer } from '../src/state/reducer.js';

describe('model rows', () => {
  it('a progress event after model.installed does not move the row back', () => {
    const row = { key: 'whisper-medium-q5', status: 'downloading', bytesDone: 0, bytesTotal: 100 } as never;
    let s = reducer({ ...initialState, models: [row] }, { type: 'event', event: { name: 'model.installed', data: { model: { key: 'whisper-medium-q5', status: 'installed', bytesDone: 100, bytesTotal: 100 } } } as never });
    s = reducer(s, { type: 'event', event: { name: 'model.progress', data: { key: 'whisper-medium-q5', bytesDone: 100, bytesTotal: 100, status: 'verifying' } } as never });
    expect(s.models[0]!.status).toBe('installed');
    // while it downloads, progress still updates the row
    let d = reducer({ ...initialState, models: [row] }, { type: 'event', event: { name: 'model.progress', data: { key: 'whisper-medium-q5', bytesDone: 40, bytesTotal: 100, status: 'downloading' } } as never });
    expect(d.models[0]).toMatchObject({ status: 'downloading', bytesDone: 40 });
    d = reducer(d, { type: 'event', event: { name: 'model.progress', data: { key: 'whisper-medium-q5', bytesDone: 100, bytesTotal: 100, status: 'verifying' } } as never });
    expect(d.models[0]!.status).toBe('verifying');
  });
});
