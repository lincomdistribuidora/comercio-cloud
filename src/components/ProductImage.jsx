import { useState, useEffect } from "react";
import { productImages } from "../application/productImages";
/** URLs temporárias são revogadas ao trocar imagem, loja ou desmontar a lista. */
export function ProductImage({ tenantId, product }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true,
      objectUrl = "";
    setUrl("");
    if (product.imageId)
      productImages
        .read(tenantId, product.imageId)
        .then((blob) => {
          if (active && blob) {
            objectUrl = URL.createObjectURL(blob);
            setUrl(objectUrl);
          }
        })
        .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [tenantId, product.imageId]);
  return url ? (
    <img
      src={url}
      alt={product.name}
      className="h-16 w-16 shrink-0 rounded-lg object-contain bg-white"
    />
  ) : (
    <span
      className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-mist text-slate-400"
      aria-hidden="true"
    >
      ▧
    </span>
  );
}
