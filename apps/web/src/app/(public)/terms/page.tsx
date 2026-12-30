import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { APP_CONTACT_EMAIL, APP_LEGAL_REGION, APP_NAME } from '@/lib/constants';

export default function TermsOfServicePage() {
  return (
    <div className='min-h-screen bg-gray-50 px-4 py-12 sm:px-6 lg:px-8'>
      <div className='mx-auto max-w-3xl'>
        <h1 className='mb-8 scroll-m-20 text-center text-4xl font-extrabold tracking-tight lg:text-5xl'>
          Terms of Service
        </h1>

        <Card className='shadow-md'>
          <CardHeader>
            <CardTitle className='scroll-m-20 text-2xl font-semibold tracking-tight'>
              Last Updated: April 09, 2025
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-6'>
            <p className='leading-7 [&:not(:first-child)]:mt-6'>
              Welcome to {APP_NAME}! These Terms of Service (&quot;Terms&quot;)
              govern your use of our website, application, or services
              (collectively, the &quot;Service&quot;) provided by
              {APP_NAME} (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;).
              By accessing or using the Service, you agree to be bound by these
              Terms. If you do not agree, please do not use the Service.
            </p>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                1. Eligibility
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                You must be at least 13 years old to use the Service. By using
                the Service, you represent that you meet this age requirement
                and have the legal capacity to enter into these Terms.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                2. User Accounts
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                - You may need to create an account to access certain features.
                You are responsible for maintaining the confidentiality of your
                account credentials.
                <br />
                - You agree to provide accurate and complete information when
                creating your account and to update it as necessary.
                <br />- You are responsible for all activities that occur under
                your account.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                3. Acceptable Use
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                You agree not to:
                <br />
                - Use the Service for any illegal or unauthorized purpose.
                <br />
                - Post or share content that is harmful, offensive, or infringes
                on the rights of others.
                <br />- Attempt to interfere with the Service&apos;s
                functionality, security, or integrity.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                4. Content Ownership
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                - You retain ownership of any content you upload or create
                through the Service (&quot;User Content&quot;).
                <br />
                - By submitting User Content, you grant us a worldwide,
                non-exclusive, royalty-free license to use, display, and
                distribute it solely to provide and improve the Service.
                <br />- We reserve the right to remove any User Content that
                violates these Terms.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                5. Intellectual Property
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                All content, trademarks, and materials provided by us on the
                Service (excluding User Content) are owned by or licensed to us
                and are protected by intellectual property laws.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                6. Termination
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                - We may suspend or terminate your access to the Service at our
                discretion, with or without notice, for any violation of these
                Terms.
                <br />- You may terminate your account at any time by following
                the instructions on the Service.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                7. Disclaimer of Warranties
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                The Service is provided &quot;as is&quot; without warranties of
                any kind, express or implied. We do not guarantee that the
                Service will be uninterrupted, error-free, or secure.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                8. Limitation of Liability
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                To the fullest extent permitted by law, we shall not be liable
                for any indirect, incidental, or consequential damages arising
                from your use of the Service.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                9. Changes to These Terms
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We may update these Terms from time to time. We will notify you
                of significant changes by posting the updated Terms on the
                Service or through other reasonable means. Your continued use of
                the Service after such changes constitutes acceptance of the new
                Terms.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                10. Governing Law
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                These Terms are governed by the laws of {APP_LEGAL_REGION},
                without regard to conflict of law principles.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                11. Contact Us
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                If you have questions about these Terms, please contact us at{' '}
                <a
                  className='underline hover:text-blue-500'
                  href={`mailto:${APP_CONTACT_EMAIL}`}
                  target='_blank'
                  rel='noopener noreferrer'
                >
                  {APP_CONTACT_EMAIL}
                </a>
                .
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
