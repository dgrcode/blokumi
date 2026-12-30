import { Button } from '@workspace/ui/components/button';
import { APP_NAME, APP_URL_SCHEMES } from '@/lib/constants';
import env from '@/env';
import { OpenAppOnLoad } from './OpenAppOnLoad';

export const dynamic = 'force-dynamic';

export default function EmailVerifiedPage() {
  const appLink = `${APP_URL_SCHEMES[env.RUNTIME_ENV]}://login`;

  return (
    <div className='bg-card flex flex-col items-center gap-6 rounded-xl border p-8 text-center shadow-md'>
      <OpenAppOnLoad href={appLink} />
      <div className='flex flex-col gap-2'>
        <h1 className='text-xl font-semibold'>Email verified!</h1>
        <p className='text-muted-foreground text-sm'>
          Your email has been confirmed. Open the app to continue.
        </p>
      </div>

      <Button asChild className='w-full'>
        <a href={appLink}>Open {APP_NAME}</a>
      </Button>

      <p className='text-muted-foreground text-xs'>
        On a desktop? Open the app on your phone to get started.
      </p>
    </div>
  );
}
