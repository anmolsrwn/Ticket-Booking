import { eventPhoto } from './eventMedia';
import { makeEvent } from '../test/fixtures';

describe('eventPhoto', () => {
  it('picks a photo that matches the event name', () => {
    expect(eventPhoto(makeEvent({ name: 'T20 Cricket Final', category: 'sports' }))).toContain('photo-1531415074968');
    expect(eventPhoto(makeEvent({ name: 'Jazz by the Lake' }), 300)).toContain('w=300');
  });

  it('gives different events different photos', () => {
    const names = ['Jazz by the Lake', 'Rock Night', 'Neon Nights EDM Festival', 'Hamlet', 'Improv Comedy Night', 'Design Systems Day'];
    const photos = names.map((name) => eventPhoto(makeEvent({ name })));
    expect(new Set(photos).size).toBe(names.length);
  });

  it('falls back to a steady photo from the type when the name says nothing', () => {
    const a = makeEvent({ id: 'a-1', name: 'Something', category: 'theatre' });
    expect(eventPhoto(a)).toBe(eventPhoto({ ...a }));
    expect(eventPhoto(a)).toMatch(/images\.unsplash\.com\/photo-/);
  });
});
