import { Img } from '@react-email/components';

export const Image = ({
  src,
  alt,
  width,
  height,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}) => {
  if (src.endsWith('.svg')) {
    throw new Error('SVG images are not supported in emails');
  }
  return (
    <Img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
    />
  );
};
