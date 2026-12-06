import type { ReactNode } from "react";
import {
  HeartIcon, HeadsetIcon, HouseIcon, ListIcon, MapPinIcon, QuestionIcon,
  ReceiptIcon, ShieldCheckIcon, SignOutIcon, SlidersHorizontalIcon, UserIcon,
} from "@phosphor-icons/react";

export default function AccountIcon({name}:{name:string}){
 const icons:Record<string,ReactNode>={
  overview:<HouseIcon className="account-nav-icon" size={21} weight="regular"/>,
  profile:<UserIcon className="account-nav-icon" size={21} weight="regular"/>,
  settings:<MapPinIcon className="account-nav-icon" size={21} weight="regular"/>,
  favorites:<HeartIcon className="account-nav-icon" size={21} weight="regular"/>,
  preferences:<SlidersHorizontalIcon className="account-nav-icon" size={21} weight="regular"/>,
  orders:<ReceiptIcon className="account-nav-icon" size={21} weight="regular"/>,
  support:<HeadsetIcon className="account-nav-icon" size={21} weight="regular"/>,
  faq:<QuestionIcon className="account-nav-icon" size={21} weight="regular"/>,
  security:<ShieldCheckIcon className="account-nav-icon" size={21} weight="regular"/>,
  menu:<ListIcon className="account-nav-icon" size={22} weight="regular"/>,
  logout:<SignOutIcon className="account-nav-icon" size={21} weight="regular"/>
 };
 return icons[name]||icons.overview;
}
