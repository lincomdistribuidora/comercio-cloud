import { Info } from "lucide-react";
import { useEffect, useRef } from "react";

export function PosInfo({ section, saleStep = 0 }) {
  const ref = useRef(null);
  useEffect(() => {
    const close = event => {
      if (event.type === "keydown" ? event.key === "Escape" : !ref.current?.contains(event.target)) {
        if (ref.current) ref.current.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const guides = {
    sale: ["Venda por grupo", "Selecione um grupo e use + ou − para ajustar os itens. Confira o total, informe o pagamento e finalize a venda.", "Se ainda não houver produtos cadastrados ou disponíveis para venda, consulte o administrador da empresa para cadastrá-los."],
    history: ["Minhas vendas", "Consulte suas vendas pelo período ou pela busca. A edição depende das permissões da loja."],
    communication: ["Central de comunicação", "Envie mensagens ao administrador ou aos canais dos quais você participa."]
  };
  const paymentGuides = [
    ["Pagamento", "Selecione a forma de pagamento e confira o preço atualizado. Identifique o cliente quando necessário.", "Débito e crédito sem cliente dependem da autorização da empresa."],
    ["Confirmar venda", "Confira os itens, os pagamentos e o cliente antes de finalizar."]
  ];
  const guide = section === "sale" && saleStep > 0 ? paymentGuides[saleStep - 1] : guides[section];
  const [title, ...messages] = guide || guides.sale;
  return <details ref={ref} className="relative shrink-0">
    <summary aria-label="Informações desta tela" title="Informações desta tela"
      className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-amber-500 bg-amber-400/15 text-amber-500 hover:bg-amber-400/25 focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
      <Info size={21} aria-hidden="true" />
    </summary>
    <div className="absolute right-0 top-12 z-40 w-72 max-w-[calc(100vw-2rem)] space-y-2 rounded-xl border border-amber-500/50 bg-surface p-4 text-sm shadow-xl">
      <b className="text-amber-600 dark:text-amber-400">{title}</b>
      {messages.map(message => <p key={message}>{message}</p>)}
    </div>
  </details>;
}
