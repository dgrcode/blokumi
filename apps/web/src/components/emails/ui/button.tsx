import { Button as BaseButton, Section } from '@react-email/components';

const Button = ({
  children,
  href,
}: {
  children: React.ReactNode;
  href: string;
}) => {
  return (
    <Section>
      <BaseButton
        href={href}
        className='mx-auto box-border block w-full cursor-pointer rounded-lg bg-[#101828] px-4 py-2 text-center text-sm text-white no-underline'
      >
        {children}
      </BaseButton>
    </Section>
  );
};

export default Button;
