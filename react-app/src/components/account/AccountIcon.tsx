import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  HeartIcon, HeadsetIcon, HouseIcon, ListIcon, MapPinIcon, QuestionIcon,
  ReceiptIcon, ShieldCheckIcon, SignOutIcon, SlidersHorizontalIcon, UserIcon,
} from "@phosphor-icons/react";

export default function AccountIcon({name}:{name:string}){
 const icons:Record<string,ReactNode>={
  overview:<HouseIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  profile:<UserIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  settings:<MapPinIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  favorites:<HeartIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  preferences:<SlidersHorizontalIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  orders:<ReceiptIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  support:<HeadsetIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  faq:<QuestionIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  security:<ShieldCheckIcon className={tw("account-nav-icon")} size={21} weight="regular"/>,
  menu:<ListIcon className={tw("account-nav-icon")} size={22} weight="regular"/>,
  logout:<SignOutIcon className={tw("account-nav-icon")} size={21} weight="regular"/>
 };
 return icons[name]||icons.overview;
}
