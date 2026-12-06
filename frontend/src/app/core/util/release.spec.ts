import {
  RELEASE_ID,
  RELEASE_STORAGE_KEY,
  hasSeenRelease,
  markReleaseSeen,
} from './release';

describe('release util', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports unseen when nothing is stored', () => {
    expect(hasSeenRelease()).toBe(false);
  });

  it('reports seen when the stored release matches', () => {
    localStorage.setItem(RELEASE_STORAGE_KEY, RELEASE_ID);

    expect(RELEASE_STORAGE_KEY).toBe('pdfextract-seen-release');
    expect(hasSeenRelease()).toBe(true);
  });

  it('reports unseen when the stored release differs', () => {
    localStorage.setItem(RELEASE_STORAGE_KEY, '2025-01-v1');

    expect(hasSeenRelease()).toBe(false);
  });

  it('marks the release seen so the next check is true', () => {
    markReleaseSeen();

    expect(localStorage.getItem(RELEASE_STORAGE_KEY)).toBe(RELEASE_ID);
    expect(hasSeenRelease()).toBe(true);
  });

  it('fails closed and stays quiet when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(hasSeenRelease()).toBe(true);
    expect(() => markReleaseSeen()).not.toThrow();
  });

  it('fails closed when storage is unavailable', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(hasSeenRelease()).toBe(true);
    expect(() => markReleaseSeen()).not.toThrow();
  });
});
