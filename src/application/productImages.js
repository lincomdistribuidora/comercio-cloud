import { repository } from "./repository";
import { localFileStore } from "../infrastructure/localFileStore";
import { isFirebase } from "../infrastructure/firebase";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore";
import { httpsCallable } from "firebase/functions";
import { firebase } from "../infrastructure/firebase";
/** Imagens ficam como blobs por empresa; nenhum base64 entra no cadastro ou CSV. */
export const productImages = {
  async searchPublic(tenantId, query, page = 1) {
    if (isFirebase) {
      return (await httpsCallable(firebase.functions, "searchProductImages")({
        tenantId, query, page,
      })).data;
    }
    const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    url.searchParams.set("search_terms", query);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "8");
    url.searchParams.set("page", String(page));
    url.searchParams.set("fields", "product_name,product_name_pt,brands,quantity,code,categories_tags,image_front_small_url,image_front_url");
    const response = await fetch(url);
    if (!response.ok) throw Error("A busca pública de produtos está indisponível. Tente novamente.");
    const data = await response.json();
    return {
      page,
      total: Number(data.count) || 0,
      results: (data.products || []).filter((item) => item.image_front_small_url || item.image_front_url).map((item) => ({
        name: item.product_name_pt || item.product_name || "",
        brand: item.brands || "",
        quantity: item.quantity || "",
        barcode: item.code || "",
        categories: Array.isArray(item.categories_tags) ? item.categories_tags : [],
        imageUrl: item.image_front_small_url || item.image_front_url,
        productUrl: item.code ? `https://world.openfoodfacts.org/product/${encodeURIComponent(item.code)}` : "",
        source: "Open Food Facts",
      })),
    };
  },
  async importPublicImage(tenantId, url) {
    const parsedUrl = new URL(String(url || ""));
    if (parsedUrl.protocol !== "https:" || !["images.openfoodfacts.org", "static.openfoodfacts.org"].includes(parsedUrl.hostname))
      throw Error("A imagem selecionada não pertence a uma fonte permitida.");
    if (isFirebase) {
      return (await httpsCallable(firebase.functions, "importProductImage")({
        tenantId, url,
      })).data;
    }
    const response = await fetch(url);
    if (!response.ok) throw Error("Não foi possível baixar essa imagem.");
    const blob = await response.blob();
    const type = ["image/png", "image/jpeg", "image/webp"].includes(blob.type) ? blob.type : "image/jpeg";
    const file = new File([blob], "open-food-facts-product-image", { type });
    return this.upload(tenantId, file);
  },
  async read(tenantId, id) {
    if (isFirebase) return id ? firebaseMediaStore.read(tenantId,id,"products",false) : null;
    await repository.assertProductAccess(tenantId, false, id);
    return localFileStore.download(tenantId, id);
  },
  async upload(tenantId, file) {
    
    if (!isFirebase) await repository.assertProductAccess(tenantId, true);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Use imagem PNG, JPEG ou WebP de até 5 MB.");
    return isFirebase
      ? firebaseMediaStore.upload(tenantId,file,"products",false,true)
      : localFileStore.upload(tenantId, file);
  },
  async remove(tenantId, id) {
    if (!isFirebase) await repository.assertProductAccess(tenantId, true);
    return isFirebase
      ? firebaseMediaStore.remove(tenantId,id,"products",false)
      : localFileStore.remove(tenantId, id);
  },
};
