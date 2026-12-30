import Footer from './Footer';
import Header from './Header';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main className='container mx-auto px-4 lg:px-8'>{children}</main>
      <Footer className='container mx-auto px-4 lg:px-8' />
    </>
  );
}
