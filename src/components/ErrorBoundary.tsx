import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao renderizar a interface.',
    };
  }

  public componentDidCatch(error: Error) {
    console.error('ByteVortex ErrorBoundary:', error);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050807] text-[#ECF3EE] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#0B110E] border border-[#243B2E] p-6 space-y-4 text-center">
            <h1 className="text-xl font-bold text-white">Falha ao carregar tela</h1>
            <p className="text-sm text-[#9BB3A5]">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#39FF14] text-[#050807] font-semibold text-sm hover:bg-[#52FF33]"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar ByteVortex
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
