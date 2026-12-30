import { expect, it } from 'vitest';
import { stripUrlQueries } from '../strip-url-queries';

it('removes the query and the hash from URLs only', () => {
  expect(
    stripUrlQueries({
      $current_url: 'https://blokumi.test/reset-password?token=secret#top',
      $referrer: '$direct',
      utm_source: 'news?letter',
      $screen_width: 1920,
    })
  ).toEqual({
    $current_url: 'https://blokumi.test/reset-password',
    $referrer: '$direct',
    utm_source: 'news?letter',
    $screen_width: 1920,
  });
});
