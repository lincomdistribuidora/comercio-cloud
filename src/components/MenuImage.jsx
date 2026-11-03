import { useEffect, useState } from "react";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { localFileStore } from "../infrastructure/localFileStore";
export function MenuImage({
  tenantId,
  id,
  alt = "",
  className = "h-44 w-full object-cover",
  publicView = false,
}) {
  const [image, setImage] = useState(null);
  useEffect(() => {
    let active = true,
      temp = "";
    setImage(null);
    if (id) {
      const remote = `/__orbita-media/${encodeURIComponent(tenantId)}/${encodeURIComponent(id)}`;
      if (publicView && sharedLocal) setImage({ id, tenantId, url: remote });
      else
        localFileStore
          .download(tenantId, id)
          .then((blob) => {
            if (!active) return;
            if (blob) {
              temp = URL.createObjectURL(blob);
              setImage({ id, tenantId, url: temp });
            } else if (sharedLocal) setImage({ id, tenantId, url: remote });
          })
          .catch(() => {});
    }
    return () => {
      active = false;
      if (temp) URL.revokeObjectURL(temp);
    };
  }, [tenantId, id, publicView]);
  return image?.id === id && image.tenantId === tenantId ? (
    <img
      className={className}
      src={image.url}
      alt={alt}
      loading="lazy"
      onError={() => setImage(null)}
    />
  ) : null;
}
