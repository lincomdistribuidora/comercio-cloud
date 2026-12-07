import { Component } from "react";

export class PageLoadBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("[Órbita] Falha ao renderizar página", {
      page: this.props.pageName || "desconhecida",
      message: error?.message || String(error),
      componentStack: info?.componentStack || "",
    });
  }

  render() {
    if (this.state.failed) {
      return (
        <section
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <h2 className="font-semibold">Não foi possível abrir esta página.</h2>
          <p className="mt-2 text-sm">
            O menu e o cabeçalho continuam disponíveis. Você pode voltar ao painel ou abrir outra página pelo menu.
          </p>
          <button
            type="button"
            onClick={this.props.onReturn}
            className="mt-4 rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900"
          >
            Voltar ao painel
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
