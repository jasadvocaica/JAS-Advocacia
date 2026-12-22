import { useAuth } from "@/contexts/AuthContext";
import { useMeusItens } from "./hooks/useMeusItens";
import { HeaderPainel } from "./components/HeaderPainel";
import { PainelValeska } from "./views/PainelValeska";
import { PainelEsther } from "./views/PainelEsther";
import { PainelLana } from "./views/PainelLana";
import { ListaMeusItens } from "./components/ListaMeusItens";
import { Skeleton } from "@/components/ui/skeleton";
import { MuralBlocoTopo } from "@/components/mural/MuralBlocoTopo";
import { CardPontoOperacional } from "@/components/ponto/CardPontoOperacional";
import { ProximoEventoCard } from "./components/ProximoEventoCard";
import { ComentariosNovosCard } from "./components/ComentariosNovosCard";
import { MeusCasosCard } from "@/components/casos/MeusCasosCard";

const PAINEIS = {
  comercial: { papel: "Comercial e atendimento", render: PainelValeska },
  suporte: { papel: "Suporte e pesquisa", render: PainelEsther },
  producao: { papel: "Operacional e processual", render: PainelLana },
} as const;

export default function PainelOperacional() {
  const { profile, user } = useAuth();
  const { itens, loading, error, ultimaCarga, recarregar } = useMeusItens();

  const nome = profile?.nome ?? "Equipe";
  const configuracao = profile?.painel_operacional
    ? PAINEIS[profile.painel_operacional]
    : null;
  const papel = configuracao?.papel ?? "Painel operacional";
  const PainelConfigurado = configuracao?.render;
  const view = PainelConfigurado
    ? <PainelConfigurado itens={itens} />
    : <ListaMeusItens itens={itens} />;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex-1">
          <HeaderPainel nome={nome} papel={papel} loading={loading} onRefresh={recarregar} ultimaCarga={ultimaCarga} />
        </div>
        <CardPontoOperacional />
      </div>
      <ComentariosNovosCard />
      <ProximoEventoCard />
      {user?.id && <MeusCasosCard userId={user.id} />}
      <MuralBlocoTopo />
      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Erro ao carregar: {error}
        </div>
      )}
      {loading && !itens.length ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        view
      )}
    </div>
  );
}
