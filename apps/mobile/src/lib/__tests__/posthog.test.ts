import PostHog from 'posthog-react-native';
import { useShareUsage } from '@/lib/privacy-choices';
import '@/lib/posthog';

jest.mock('posthog-react-native', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('@/env', () => ({ __esModule: true, default: {} }));

type BeforeSend = (event: object | null) => object | null;

const options = jest.mocked(PostHog).mock.calls[0]?.[1];
const beforeSend = options?.before_send as unknown as BeforeSend;

const event = {
  event: 'Application Opened',
  properties: { url: 'blokumi://verify?token=secret', $app_version: '1.6.0' },
};

describe('posthog', () => {
  it('sends events by default, without the URL that opened the app', () => {
    expect(beforeSend(event)).toEqual({
      event: 'Application Opened',
      properties: { $app_version: '1.6.0' },
    });
  });

  it('sends only error reports when the user does not share usage statistics', () => {
    useShareUsage.set(false);
    expect(beforeSend(event)).toBeNull();
    expect(beforeSend({ event: '$exception', properties: {} })).not.toBeNull();
  });
});
