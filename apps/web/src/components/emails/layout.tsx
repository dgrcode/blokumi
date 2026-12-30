import { ReactNode } from 'react';
import {
  Body,
  Column,
  Container,
  Font,
  Head,
  Html,
  Row,
  Section,
  Tailwind,
} from '@react-email/components';
import { APP_NAME } from '@/lib/constants';
import { Image } from '@/components/emails/ui/image';
import { Link } from '@/components/emails/ui/link';
import env from '@/env/client';

type Props = {
  children: ReactNode;
};

export default function EmailLayout({ children }: Props) {
  return (
    <Html>
      <Tailwind>
        <Head>
          <Font
            fontFamily='-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
            fallbackFontFamily='Arial'
          />
        </Head>
        <Body className='bg-[#f3f4f6] text-[#101828]'>
          <Container className='p-10'>
            <Section className='mb-6 text-center'>
              <Link
                href={`${env.NEXT_PUBLIC_BASE_URL}`}
                className='font-medium text-black no-underline'
              >
                <Row>
                  <Column align='right'>
                    <Image
                      src={`${env.NEXT_PUBLIC_BASE_URL}/logo.png`}
                      alt={`${APP_NAME} logo`}
                      width={32}
                      height={32}
                      className='mr-4'
                    />
                  </Column>
                  <Column align='left'>{APP_NAME}</Column>
                </Row>
              </Link>
            </Section>

            {children}

            <footer className='mt-6 text-center text-xs text-balance text-[#6a7282]'>
              Sent by{' '}
              <Link
                className='text-[#6a7282]'
                href={`${env.NEXT_PUBLIC_BASE_URL}`}
              >
                {APP_NAME}
              </Link>
            </footer>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
