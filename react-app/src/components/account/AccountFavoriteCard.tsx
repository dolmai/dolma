import { tw } from "../../tailwind";
import { HeartIcon } from "@phosphor-icons/react";

export type AccountFavorite = {
  id: string;
  name: string;
  price: string;
  image: string;
};

type Props = {
  favorite: AccountFavorite;
  onRemove: () => void;
};

export default function AccountFavoriteCard({ favorite, onRemove }: Props) {
  return (
    <article className={tw("account-favorite-card")}>
      <div className={tw("account-favorite-media")}>
        {favorite.image
          ? <img src={favorite.image} alt={favorite.name} loading="lazy" />
          : <HeartIcon size={26} aria-hidden="true" weight="regular" />}
      </div>
      <div className={tw("account-favorite-copy")}>
        <b>{favorite.name}</b>
        <span>{favorite.price}</span>
      </div>
      <button
        className={tw("danger-text")}
        aria-label={"إزالة " + favorite.name + " من المفضلة"}
        onClick={onRemove}
      >
        إزالة
      </button>
    </article>
  );
}
