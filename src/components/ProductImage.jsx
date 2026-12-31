import { useState, useEffect } from "react";
import { productImages } from "../application/productImages";
/** URLs temporárias são revogadas ao trocar imagem, loja ou desmontar a lista. */
export function ProductImage({ tenantId, product, className = "h-16 w-16", fallback = null }) {
  const [image, setImage] = useState(null);
  useEffect(() => {
    let active = true,
      objectUrl = "";
    if (tenantId && product.imageId)
      productImages
        .read(tenantId, product.imageId)
        .then((blob) => {
          if (active && blob) {
            objectUrl = URL.createObjectURL(blob);
            setImage({ tenantId, imageId: product.imageId, url: objectUrl });
          }
        })
        .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [tenantId, product.imageId]);
  const url = image?.tenantId === tenantId && image.imageId === product.imageId ? image.url : "";
  return url ? (
    <img
      src={url}
      alt={product.name}
      className={`${className} shrink-0 rounded-lg object-contain bg-white`}
    />
  ) : fallback || (
    <span
      className={`grid ${className} shrink-0 place-items-center rounded-lg bg-mist text-slate-400`}
      aria-hidden="true"
    >
      ▧
    </span>
  );
}
