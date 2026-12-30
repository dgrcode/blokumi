import Image from 'next/image';
import Link from 'next/link';
import {
  Barcode,
  Camera,
  ChartColumn,
  Layers,
  Smartphone,
  Target,
} from 'lucide-react';
import { Button } from '@workspace/ui/components/button';
import { APP_NAME } from '@/lib/constants';

const features = [
  {
    icon: Camera,
    title: 'Log by text or photo',
    description: `Describe a meal or take a photo of it. ${APP_NAME} reads it and lists each food with its weight.`,
  },
  {
    icon: Barcode,
    title: 'Your own products',
    description:
      'Save the products that you eat with their nutrition. Scan a barcode to find a product.',
  },
  {
    icon: Layers,
    title: 'Meals in order',
    description: `Add food in as many steps as you want. ${APP_NAME} puts each entry in its meal: breakfast, lunch, dinner and the ones between.`,
  },
  {
    icon: ChartColumn,
    title: 'Clear macros',
    description:
      'See the protein, carbs, fat and calories of each product, each meal and each day.',
  },
  {
    icon: Target,
    title: 'Your goals',
    description:
      'Choose your blocks per day. The app calculates your calories and macros, and the day shows how close you are.',
  },
  {
    icon: Smartphone,
    title: 'Data on your phone',
    description: 'Your food log stays in a database on your device.',
  },
];

export default function Home() {
  return (
    <>
      <section className='grid items-center gap-10 py-20 lg:grid-cols-2 lg:gap-20'>
        <div className='mx-auto flex flex-col items-center text-center lg:mx-0 lg:max-w-3xl lg:items-start lg:text-left'>
          <h1 className='my-6 text-4xl font-bold text-pretty lg:text-6xl xl:text-7xl'>
            {APP_NAME}
          </h1>
          <p className='text-muted-foreground mb-8 max-w-xl lg:text-xl'>
            A food log that is fast to fill in. Tell {APP_NAME} what you ate,
            and see your protein, carbs, fat and calories against your goals.
          </p>
          <div className='flex w-full flex-col justify-center gap-2 sm:flex-row lg:justify-start'>
            <Button asChild className='w-full sm:w-auto'>
              <Link href='/signup'>Create account</Link>
            </Button>
            <Button asChild variant='outline'>
              <Link href='/login'>Login</Link>
            </Button>
          </div>
        </div>
        <div className='flex justify-center'>
          <Image
            src='/logo.svg'
            alt={`${APP_NAME} logo`}
            className='w-48 lg:w-80'
            width={320}
            height={320}
            priority
          />
        </div>
      </section>

      <section id='features' className='py-20'>
        <h2 className='text-center text-3xl font-semibold lg:text-4xl'>
          Features
        </h2>
        <div className='mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-3'>
          {features.map(feature => (
            <div key={feature.title} className='flex flex-col gap-3'>
              <feature.icon className='text-primary size-6' />
              <h3 className='font-medium'>{feature.title}</h3>
              <p className='text-muted-foreground text-sm'>
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
