import { tw } from "../../tailwind";
import type { ReactNode } from "react";
import {
  Heart, Headset, House, List, MapPin, CircleHelp, History,
  ReceiptText, ShieldCheck, LogOut, SlidersHorizontal, UserRound,
} from "lucide-react";

export default function AccountIcon({name}:{name:string}){
 const icons:Record<string,ReactNode>={
  overview:<House className={tw("account-nav-icon")} size={21}/>,
  profile:<UserRound className={tw("account-nav-icon")} size={21}/>,
  settings:<MapPin className={tw("account-nav-icon")} size={21}/>,
  favorites:<Heart className={tw("account-nav-icon")} size={21}/>,
  preferences:<SlidersHorizontal className={tw("account-nav-icon")} size={21}/>,
  orders:<ReceiptText className={tw("account-nav-icon")} size={21}/>,
  history:<History className={tw("account-nav-icon")} size={21}/>,
  support:<Headset className={tw("account-nav-icon")} size={21}/>,
  faq:<CircleHelp className={tw("account-nav-icon")} size={21}/>,
  security:<ShieldCheck className={tw("account-nav-icon")} size={21}/>,
  menu:<List className={tw("account-nav-icon")} size={22}/>,
  logout:<LogOut className={tw("account-nav-icon")} size={21}/>
 };
 return icons[name]||icons.overview;
}
