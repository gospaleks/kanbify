type LogoProps = {
  size?: number;
  className?: string;
  /** Pass "" where the name is already written next to the logo. */
  alt?: string;
};

const Logo = ({ size = 32, className, alt = 'Kanbify' }: LogoProps) => {
  return (
    <img
      src="/images/logo_v1.png"
      alt={alt}
      className={className}
      width={size}
      height={size}
    />
  );
};

export default Logo;
