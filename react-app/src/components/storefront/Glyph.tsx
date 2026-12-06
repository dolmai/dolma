import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  Smartphone, Heart, House, Search, MapPin,
  Minus, Plus, ShoppingCart, UserRound, X,
} from "lucide-react";

export function Glyph({
  kind,
  className = "",
}: {
  kind: "home" | "cart" | "user" | "search" | "close" | "plus" | "minus" | "heart";
  className?: string;
}) {
  const icons: Record<typeof kind, ReactNode> = {
    home: <House className={tw(className)} size={24} />,
    cart: <ShoppingCart className={tw(className)} size={22} />,
    user: <UserRound className={tw(className)} size={22} />,
    search: <Search className={tw(className)} size={22} />,
    close: <X className={tw(className)} size={22} />,
    plus: <Plus className={tw(className)} size={20} />,
    minus: <Minus className={tw(className)} size={20} />,
    heart: <Heart className={tw(className)} size={22} />,
  };
  return <span className={tw("glyph-icon")} aria-hidden="true">{icons[kind]}</span>;
}

export const UserIconPlaceholder = () => <UserRound size={22} aria-hidden="true" />;
export const PhoneIconPlaceholder = () => <Smartphone size={22} aria-hidden="true" />;
export const MapPinIconPlaceholder = () => <MapPin size={22} aria-hidden="true" />;
