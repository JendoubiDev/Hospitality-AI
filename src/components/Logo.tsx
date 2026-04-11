import Image from "next/image";

export function LogoFull({ className }: { className?: string }) {
  return (
    <Image
      src="/logo-bedly.svg"
      alt="Bedly"
      width={120}
      height={52}
      className={className}
      priority
    />
  );
}

export function LogoIcon({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/logo-icon.svg"
      alt="Bedly"
      width={size}
      height={size}
      className={className}
      priority
    />
  );
}
