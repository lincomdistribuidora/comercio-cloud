import { Component } from "react";

export class PageLoadBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(previousProps) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <section
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <h2 className="font-semibold">Não foi possível abrir esta página.</h2>
          <p className="mt-2 text-sm">
            O menu continua disponível. Volte ao painel e tente acessar a página novamente.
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
