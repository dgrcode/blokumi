import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { APP_CONTACT_EMAIL, APP_NAME } from '@/lib/constants';

export default function PrivacyPolicyPage() {
  return (
    <div className='min-h-screen bg-gray-50 px-4 py-12 sm:px-6 lg:px-8'>
      <div className='mx-auto max-w-3xl'>
        <h1 className='mb-8 scroll-m-20 text-center text-4xl font-extrabold tracking-tight lg:text-5xl'>
          Privacy Policy
        </h1>

        <Card className='shadow-md'>
          <CardHeader>
            <CardTitle className='scroll-m-20 text-2xl font-semibold tracking-tight'>
              Last Updated: April 09, 2025
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-6'>
            <p className='leading-7 [&:not(:first-child)]:mt-6'>
              At {APP_NAME}, we value your privacy. This Privacy Policy explains
              how we collect, use, disclose, and protect your personal
              information when you use our website, application, or services
              (collectively, the &quot;Service&quot;). By using the Service, you
              agree to the practices described in this policy. If you have
              questions, please contact us at{' '}
              <a
                className='underline hover:text-blue-500'
                target='_blank'
                rel='noopener noreferrer'
                href={`mailto:${APP_CONTACT_EMAIL}`}
              >
                {APP_CONTACT_EMAIL}
              </a>
              .
            </p>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                1. Information We Collect
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We may collect the following types of information:
                <br />- <strong>Personal Information:</strong> Name, email
                address, and other details you provide when creating an account
                or contacting us.
                <br />- <strong>Usage Data:</strong> Information about how you
                interact with the Service, such as IP address, browser type, and
                pages visited.
                <br />- <strong>Cookies:</strong> Small data files stored on
                your device to enhance your experience (see Section 5 for
                details).
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                2. How We Use Your Information
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We use your information to:
                <br />
                - Provide, maintain, and improve the Service.
                <br />
                - Communicate with you, including responding to inquiries and
                sending updates.
                <br />
                - Analyze usage trends to enhance user experience.
                <br />- Comply with legal obligations and protect our rights.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                3. Sharing Your Information
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We may share your information with:
                <br />- <strong>Service Providers:</strong> Third parties who
                assist us in operating the Service (e.g., hosting or analytics
                providers).
                <br />- <strong>Legal Authorities:</strong> When required by law
                or to protect our rights and safety.
                <br />- <strong>Business Transfers:</strong> In the event of a
                merger, acquisition, or sale of assets.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                4. Your Choices
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                You can:
                <br />
                - Update or delete your account information by logging into the
                Service.
                <br />
                - Opt out of promotional emails by following the unsubscribe
                link in those messages.
                <br />- Disable cookies through your browser settings (though
                this may affect functionality).
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                5. Cookies and Tracking
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We use cookies and similar technologies to:
                <br />
                - Remember your preferences and settings.
                <br />
                - Analyze how you use the Service.
                <br />
                - Deliver personalized content.
                <br />
                You can manage cookie preferences in your browser, but disabling
                them may limit some features.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                6. Data Security
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We implement reasonable measures to protect your information
                from unauthorized access, loss, or misuse. However, no system is
                completely secure, and we cannot guarantee absolute security.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                7. Children’s Privacy
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                The Service is not intended for children under 13. We do not
                knowingly collect personal information from children under 13.
                If we learn such data has been collected, we will delete it
                promptly.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                8. International Data Transfers
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                Your information may be transferred to and processed in
                countries other than your own, where data protection laws may
                differ. We take steps to ensure adequate safeguards are in
                place.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                9. Changes to This Policy
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                We may update this Privacy Policy from time to time. We will
                notify you of significant changes by posting the updated policy
                on the Service or via email. Your continued use of the Service
                after changes indicates your acceptance.
              </p>
            </section>

            <section>
              <h2 className='scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0'>
                10. Contact Us
              </h2>
              <p className='leading-7 [&:not(:first-child)]:mt-6'>
                If you have questions or concerns about this Privacy Policy,
                please reach out to us at{' '}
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
