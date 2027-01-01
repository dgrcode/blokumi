import { act } from 'react';
import { AppState } from 'react-native';
import { createRoot, type Root } from 'test-renderer';
import { useToday } from '../use-today';

jest.mock('react-native', () => ({
  AppState: { addEventListener: jest.fn() },
}));

const addEventListener = jest.mocked(AppState.addEventListener);
const removeListener = jest.fn();

function TodayText() {
  return <>{useToday()}</>;
}

function changeAppState(state: 'active' | 'background') {
  return act(async () => {
    for (const [, listener] of addEventListener.mock.calls) listener(state);
  });
}

describe('useToday', () => {
  let root: Root;

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.useFakeTimers({ now: new Date(2026, 4, 3, 22, 0) });
    addEventListener.mockReset();
    addEventListener.mockReturnValue({ remove: removeListener });
    removeListener.mockReset();
    root = createRoot();
    await act(async () => root.render(<TodayText />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    jest.useRealTimers();
  });

  it('gives the new day when the app opens again on a different day', async () => {
    expect(root.container.children).toEqual(['2026-05-03']);

    await changeAppState('background');
    jest.setSystemTime(new Date(2026, 4, 4, 8, 0));
    expect(root.container.children).toEqual(['2026-05-03']);

    await changeAppState('active');
    expect(root.container.children).toEqual(['2026-05-04']);
  });

  it('removes its listener when the component unmounts', async () => {
    await act(async () => root.unmount());
    expect(removeListener).toHaveBeenCalledTimes(1);
  });
});
