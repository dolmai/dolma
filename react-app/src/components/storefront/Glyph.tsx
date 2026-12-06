import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  DeviceMobileIcon, HeartIcon, HouseIcon, MagnifyingGlassIcon, MapPinIcon,
  MinusIcon, PlusIcon, ShoppingCartIcon, UserIcon, XIcon,
} from "@phosphor-icons/react";

export function Glyph({
  kind,
  className={tw("")},
}: {
  kind: "home" | "cart" | "user" | "search" | "close" | "plus" | "minus" | "heart";
  className?: string;
}) {
  const icons: Record<typeof kind, ReactNode> = {
    home: <HouseIcon className={tw(className)} size={24} weight="regular" />,
    cart: <ShoppingCartIcon className={tw(className)} size={22} weight="regular" />,
    user: <UserIcon className={tw(className)} size={22} weight="regular" />,
    search: <MagnifyingGlassIcon className={tw(className)} size={22} weight="regular" />,
    close: <XIcon className={tw(className)} size={22} weight="regular" />,
    plus: <PlusIcon className={tw(className)} size={20} weight="regular" />,
    minus: <MinusIcon className={tw(className)} size={20} weight="regular" />,
    heart: <HeartIcon className={tw(className)} size={22} weight="regular" />,
  };
  return <span className={tw("glyph-icon")} aria-hidden="true">{icons[kind]}</span>;
}

export const UserIconPlaceholder = () => <UserIcon size={22} aria-hidden="true" weight="regular" />;
export const PhoneIconPlaceholder = () => <DeviceMobileIcon size={22} aria-hidden="true" weight="regular" />;
export const MapPinIconPlaceholder = () => <MapPinIcon size={22} aria-hidden="true" weight="regular" />;
