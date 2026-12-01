import { describe, expect, it, vi } from 'vitest';
import type { MonitoringStatus } from './ipc-channels';
import { buildMenuTemplate, type TrayActions } from './tray-menu';

const actions: TrayActions = {
  start: vi.fn(),
  pause: vi.fn(),
  stop: vi.fn(),
  openSettings: vi.fn(),
  openDebug: vi.fn(),
  quit: vi.fn(),
};
const running: MonitoringStatus = { state: 'running', errorKind: null, errorSource: null, cameraActive: true };

describe('buildMenuTemplate', () => {
  it('puts the disabled counter line directly below the camera status line', () => {
    const items = buildMenuTemplate(running, 'de', { total: 12, since: '2026-12-03' }, actions);
    expect(items[0]).toEqual({ label: 'Kamera an', enabled: false });
    expect(items[1]?.enabled).toBe(false);
    expect(items[1]?.label).toMatch(/^12 Erinnerungen seit 3\. Dez/);
    expect(items[2]).toEqual({ type: 'separator' });
  });

  it('shows a neutral line while nothing was counted', () => {
    const items = buildMenuTemplate(running, 'en', { total: 0, since: null }, actions);
    expect(items[1]).toEqual({ label: 'No reminders counted yet', enabled: false });
  });
});
