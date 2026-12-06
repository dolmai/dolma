import type { ReactNode } from "react";
import {
  BowlFoodIcon, CakeIcon, CookieIcon, DeviceMobileIcon, HeartIcon, HouseIcon,
  LeafIcon, MagnifyingGlassIcon, MapPinIcon, MinusIcon, PizzaIcon,
  PlusIcon, ShoppingCartIcon, UserIcon, XIcon,
} from "@phosphor-icons/react";
import { money, products } from "../../data/catalog";

export function Glyph({kind,className=""}:{kind:"home"|"cart"|"user"|"search"|"close"|"plus"|"minus"|"heart";className?:string}) {
 const icons:Record<typeof kind,ReactNode>={
  home:<HouseIcon className={className} size={24} weight="regular"/>,
  cart:<ShoppingCartIcon className={className} size={22} weight="regular"/>,
  user:<UserIcon className={className} size={22} weight="regular"/>,
  search:<MagnifyingGlassIcon className={className} size={22} weight="regular"/>,
  close:<XIcon className={className} size={22} weight="regular"/>,
  plus:<PlusIcon className={className} size={20} weight="regular"/>,
  minus:<MinusIcon className={className} size={20} weight="regular"/>,
  heart:<HeartIcon className={className} size={22} weight="regular"/>
 };
 return <span className="glyph-icon" aria-hidden="true">{icons[kind]}</span>;
}
export const UserIconPlaceholder=()=> <UserIcon size={22} aria-hidden="true" weight="regular"/>;
export const PhoneIconPlaceholder=()=> <DeviceMobileIcon size={22} aria-hidden="true" weight="regular"/>;
export const MapPinIconPlaceholder=()=> <MapPinIcon size={22} aria-hidden="true" weight="regular"/>;
export function CategoryGlyph({id}:{id:string}) {
 const icons:Record<string,ReactNode>={
  dolma:<BowlFoodIcon className="tile-icon" size={22} weight="regular"/>,
  lahanah:<BowlFoodIcon className="tile-icon" size={22} weight="regular"/>,
  grape:<LeafIcon className="tile-icon" size={22} weight="regular"/>,
  pastries:<PizzaIcon className="tile-icon" size={22} weight="regular"/>,
  cakes:<CakeIcon className="tile-icon" size={22} weight="regular"/>,
  basbousa:<CookieIcon className="tile-icon" size={22} weight="regular"/>
 };
 return icons[id]||<BowlFoodIcon className="tile-icon" size={22} weight="regular"/>;
}
export function Card({product,qty,favorite,add,change,toggle}:{product:(typeof products)[number];qty:number;favorite:boolean;add:()=>void;change:(n:number)=>void;toggle:()=>void}){
 const isGrapeBox=product.id.startsWith("grape-");
 const categoryKey=product.id.split("-")[0];
 const horizontal=["dolma","grape","lahanah"].includes(categoryKey);
 const favoriteButton=<button type="button" className={favorite?"product-favorite-toggle is-favorite":"product-favorite-toggle"} onClick={toggle} aria-pressed={favorite}><span aria-hidden="true">{favorite?<HeartIcon size={20} weight="regular"/>:<HeartIcon size={20} weight="regular"/>}</span><span>{favorite?"محفوظ بمفضلتك":"حفظ بالمفضلة"}</span></button>;
 const quantity=<><span className="card-quantity-label">{isGrapeBox?"عدد البوكسات":"الكمية"}</span><div className="card-quantity-control" aria-label={isGrapeBox?"عدد البوكسات في السلة":"الكمية في السلة"}><button type="button" aria-label="زيادة الكمية" disabled={qty>=99} onClick={()=>change(Math.min(99,qty+1))}><Glyph kind="plus"/></button><strong className="card-quantity-number" aria-live="polite">{qty}</strong><button type="button" aria-label="تقليل الكمية" onClick={()=>change(Math.max(0,qty-1))}><Glyph kind="minus"/></button></div></>;
 const cartAction=<div className="product-action" data-product-action data-cart-key={categoryKey}>{qty?quantity:<button type="button" className="add-cart-btn" onClick={add}><Glyph kind="cart" className="add-cart-icon"/><span>أضف للسلة</span></button>}</div>;
 if(horizontal)return <article className="item product-card dolma-horizontal-card dolma-layout-card" data-product-id={product.id}><div className="dolma-product-media">{product.image?<img className="dolma-product-image" src={product.image} alt={product.name} loading="lazy" decoding="async"/>:<div className="dolma-product-image" aria-hidden="true"/>}<div className="dolma-product-name"><b>{product.name}</b></div></div><div className="dolma-product-info">{isGrapeBox&&<span className="product-detail">سعة البوكس ثابتة حسب الحجم المكتوب؛ اختر عدد البوكسات المطلوبة</span>}{product.detail&&<span className="product-detail">{product.detail}</span>}<strong className="product-price">{money(product.price)}</strong>{favoriteButton}{cartAction}</div></article>;
 return <article className="item product-card" data-product-id={product.id}><b>{product.name}</b>{isGrapeBox&&<span className="product-detail">سعة البوكس ثابتة حسب الحجم المكتوب؛ اختر عدد البوكسات المطلوبة</span>}{product.detail&&<span className="product-detail">{product.detail}</span>}<strong className="product-price">{money(product.price)}</strong>{favoriteButton}{qty?quantity:cartAction}</article>;
}
