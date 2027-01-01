import { useAcessoAtendimentoComercial } from "@/hooks/useAcessoAtendimentoComercial";
import { useComercial } from "@/pages/comercial/contratacoes/useComercial";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, Briefcase, ClipboardCheck, DollarSign,
  FileText, Handshake, Settings, LogOut, Menu, ChevronDown, Workflow, UserCog, Calendar, Wrench, Database, RefreshCw, Eye, Megaphone, Clock,
  PanelLeftClose, PanelLeftOpen, Bell, BarChart3, Scale, MessageCircle, Bot, ListChecks, FolderKanban, Gavel, Landmark, Mail, Smartphone,
} from "lucide-react";
import { useMuralAvisos } from "@/hooks/useMuralAvisos";
import { useMensagensPortalNaoLidas } from "@/hooks/useMensagensPortalNaoLidas";
import { BrandLogo } from "@/components/BrandLogo";
import { Modulo } from "@/contexts/AuthContext";
import { NotificacoesBadge } from "@/components/layout/NotificacoesBadge";
import { RouteErrorBoundary } from "@/components/RouteErrorBoundary";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
// O assistente flutuante carrega à parte, para o sistema abrir mais rápido.
const AssistenteFlutuante = lazy(() =>
  import("@/components/assistente/AssistenteFlutuante").then((m) => ({ default: m.AssistenteFlutuante })),
);
import { VisualizarComoDialog } from "@/components/VisualizarComoDialog";
import { ArrumarMenu } from "@/components/layout/ArrumarMenu";
import { ehPainel, TrocaPainel } from "@/components/layout/TrocaPainel";
import { useMenuEscondido } from "@/hooks/useMenuEscondido";
import { abertoComoAplicativo, InstalarNoCelular } from "@/components/InstalarNoCelular";
import { PreviewBanner } from "@/components/PreviewBanner";
import { registrarErro } from "@/lib/telemetria";

const STORAGE_KEY = "legisflow_sidebar_collapsed";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  modulo?: Modulo;
  /** Visível se a pessoa tiver acesso a QUALQUER um destes módulos. */
  algumModulo?: Modulo[];
  gestorOnly?: boolean;
  grupo: "Início" | "Clientes e atendimentos" | "Produção jurídica" | "Comercial" | "Financeiro" | "Gestão de pessoas / RH" | "Sistema";
}

/**
 * Menu essencial: as rotas avançadas continuam existindo, mas deixam de disputar
 * atenção com o trabalho diário. A gestão ainda encontra administração em Sistema.
 */
const NAV: NavItem[] = [
  { grupo: "Início", to: "/", label: "Painel inicial", icon: LayoutDashboard },
  { grupo: "Início", to: "/escritorio-em-dia", label: "Escritório em Dia", icon: ListChecks, modulo: "clientes" },

  { grupo: "Clientes e atendimentos", to: "/clientes", label: "Clientes", icon: Users, modulo: "clientes" },
  { grupo: "Clientes e atendimentos", to: "/atendimentos", label: "Atendimentos", icon: MessageCircle, modulo: "clientes" },
  { grupo: "Clientes e atendimentos", to: "/mensagens-portal", label: "Mensagens do portal", icon: Mail, modulo: "clientes" },

  { grupo: "Produção jurídica", to: "/pre-processual", label: "Pré-processual", icon: FolderKanban, algumModulo: ["clientes", "controladoria", "processos"] },
  { grupo: "Produção jurídica", to: "/controladoria", label: "Controladoria", icon: ClipboardCheck, modulo: "controladoria" },
  { grupo: "Produção jurídica", to: "/processos", label: "Processos", icon: Briefcase, modulo: "processos" },
  { grupo: "Produção jurídica", to: "/inss", label: "Pedidos no INSS", icon: Landmark, modulo: "processos" },
  { grupo: "Produção jurídica", to: "/ferramentas/publicacoes-pje", label: "Intimações", icon: Bell, modulo: "processos" },
  { grupo: "Produção jurídica", to: "/agenda", label: "Agenda e prazos", icon: Calendar },
  { grupo: "Produção jurídica", to: "/audiencias", label: "Audiências e perícias", icon: Gavel, modulo: "controladoria" },
  { grupo: "Produção jurídica", to: "/documentos", label: "Peças e documentos", icon: FileText, modulo: "documentos" },
  { grupo: "Produção jurídica", to: "/diligencias", label: "Diligências", icon: Scale },

  { grupo: "Comercial", to: "/comercial", label: "Atendimento comercial", icon: MessageCircle },
  { grupo: "Comercial", to: "/comercial/central-teste", label: "Central (teste)", icon: MessageCircle, gestorOnly: true },
  { grupo: "Comercial", to: "/comercial/contratacoes", label: "Contratações", icon: Handshake },
  { grupo: "Comercial", to: "/comercial/modelos", label: "Modelos e regras", icon: FileText, gestorOnly: true },

  { grupo: "Financeiro", to: "/financeiro", label: "Financeiro", icon: DollarSign, modulo: "financeiro" },
  { grupo: "Gestão de pessoas / RH", to: "/equipe", label: "Equipe e RH", icon: UserCog, modulo: "equipe" },

  { grupo: "Sistema", to: "/escritorio", label: "Escritório virtual", icon: Bot, gestorOnly: true },
  { grupo: "Sistema", to: "/marketing", label: "Marketing", icon: Megaphone, modulo: "marketing", gestorOnly: true },
  { grupo: "Sistema", to: "/ferramentas", label: "Ferramentas", icon: Wrench, gestorOnly: true },
];

const GRUPOS = [
  "Início",
  "Clientes e atendimentos",
  "Produção jurídica",
  "Comercial",
  "Financeiro",
  "Gestão de pessoas / RH",
  "Sistema",
] as const;

/**
 * Item de menu adaptado a estado recolhido/expandido.
 * Usa Tooltip do Radix quando collapsed para mostrar o nome.
 */
function SidebarItem({
  to,
  label,
  icon: Icon,
  collapsed,
  isActive,
  onNavigate,
  rightSlot,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  collapsed: boolean;
  isActive: boolean;
  onNavigate?: () => void;
  rightSlot?: React.ReactNode;
}) {
  const link = (
    <NavLink
      to={to}
      onClick={onNavigate}
      aria-label={label}
      aria-current={isActive ? "page" : false}
      className={cn(
        "flex items-center gap-3 rounded-md text-sm font-medium transition-all",
        collapsed ? "justify-center px-0 py-2.5 mx-1" : "px-3 py-2.5",
        isActive
          ? "bg-sidebar-accent text-sidebar-primary border-l-2 border-primary font-semibold"
          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-primary",
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0", isActive ? "text-sidebar-primary" : "text-sidebar-foreground/70")} />
      {!collapsed && <span className="flex-1 truncate">{label}</span>}
      {!collapsed && rightSlot}
    </NavLink>
  );

  if (!collapsed) return link;

  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="font-medium">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function MuralNavItem({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { naoLidos } = useMuralAvisos();
  const location = useLocation();
  const isActive = location.pathname.startsWith("/mural-avisos");
  return (
    <SidebarItem
      to="/mural-avisos"
      label="Mural"
      icon={Megaphone}
      collapsed={collapsed}
      isActive={isActive}
      onNavigate={onNavigate}
      rightSlot={
        naoLidos > 0 ? (
          <Badge variant="secondary" className="bg-destructive text-destructive-foreground h-5 px-1.5">{naoLidos}</Badge>
        ) : null
      }
    />
  );
}

function SidebarContent({
  collapsed,
  onToggleCollapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
}) {
  const { hasPermission, isGestor, profile, signOut, roles, user } = useAuth();
  const { data: comercial } = useComercial();
  const acessaAtendimentoComercial = useAcessoAtendimentoComercial();
  const isEstagiaria = roles.includes("estagiario");
  const portalNaoLidas = useMensagensPortalNaoLidas(hasPermission("clientes", "visualizar"));
  const location = useLocation();
  const grupoDaRota = GRUPOS.find((grupo) =>
    NAV.some((item) => item.grupo === grupo && (
      item.to === "/" ? location.pathname === "/" :
      location.pathname === item.to || location.pathname.startsWith(item.to + "/")
    )),
  ) ?? (
    location.pathname.startsWith("/painel-producao") ? "Produção jurídica" :
    location.pathname.startsWith("/equipe") || location.pathname.startsWith("/ponto") ? "Gestão de pessoas / RH" :
    location.pathname.startsWith("/configuracoes") || location.pathname.startsWith("/usuarios") || location.pathname.startsWith("/importacao-exportacao") ? "Sistema" :
    "Início"
  );
  const [grupoAberto, setGrupoAberto] = useState<string>(grupoDaRota);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [instalarOpen, setInstalarOpen] = useState(false);

  const { escondidos, salvar: salvarMenu } = useMenuEscondido(user?.id);
  const [arrumarOpen, setArrumarOpen] = useState(false);
  const podeVer = (item: NavItem) => {
    if (item.gestorOnly && !isGestor) return false;
    // Diligências: o banco só libera para estes perfis.
    if (item.to === "/diligencias" && !isGestor && !roles.some((r) => r === "advogado" || r === "controladoria")) return false;
    // Atendimento comercial: mesma regra da tela, para não levar a "sem permissão".
    if (item.to === "/comercial") return acessaAtendimentoComercial;
    if (item.grupo === "Comercial") return item.to === "/comercial/modelos" ? !!comercial?.permissoes.gerenciar : !!(comercial?.permissoes.visualizar || comercial?.permissoes.financeiro_visualizar);
    if (isEstagiaria && item.to === "/") return false;
    if (item.algumModulo) return item.algumModulo.some((m) => hasPermission(m, "visualizar"));
    return !item.modulo || hasPermission(item.modulo, "visualizar");
  };

  useEffect(() => {
    setGrupoAberto(grupoDaRota);
  }, [grupoDaRota, location.pathname, location.search]);

  return (
    <TooltipProvider delayDuration={100}>
      <div className="office-sidebar flex flex-col h-full bg-sidebar text-sidebar-foreground relative">
        {/* Header / Logo */}
        <div
          className={cn(
            "border-b border-sidebar-border bg-[hsl(var(--sidebar-header))] text-[hsl(var(--sidebar-header-foreground))]",
            collapsed ? "p-2 flex justify-center" : "p-4",
          )}
        >
          <NavLink to="/" aria-label="Juliana Araújo — início" className="block w-full">
            <svg role="img" aria-label="Juliana Araújo Advocacia e Assessoria Jurídica"
              viewBox={collapsed ? "800 565 380 480" : "315 565 1290 780"}
              className={collapsed ? "h-12 w-full" : "h-32 w-full"}>
              <image href={`${import.meta.env.BASE_URL}logo-juliana-araujo.png`} width="1920" height="1920" />
            </svg>
          </NavLink>
        </div>

        {/* Toggle button (desktop only) */}
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            className="hidden lg:flex absolute -right-3 top-6 z-10 h-6 w-6 items-center justify-center rounded-full bg-background border border-border shadow-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            {collapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
          </button>
        )}

        <nav className={cn("flex-1 overflow-y-auto scrollbar-thin py-4 space-y-1", collapsed ? "px-1" : "px-3")}>
          {GRUPOS.map((grupo) => {
            const itens = NAV.filter((item) => item.grupo === grupo && podeVer(item) && !escondidos.includes(item.to));
            if (itens.length === 0) return null;
            const aberto = collapsed || grupoAberto === grupo;
            return (
              <section key={grupo} className="space-y-1">
                {collapsed ? (
                  <div className="px-2 pt-3 pb-1"><div className="h-px bg-sidebar-border" /></div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setGrupoAberto((atual) => atual === grupo ? "" : grupo)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-semibold uppercase tracking-[0.12em] transition-colors",
                      aberto ? "bg-sidebar-accent/70 text-sidebar-primary" : "text-sidebar-foreground/60 hover:bg-sidebar-accent",
                    )}
                    aria-expanded={aberto}
                  >
                    <span>{grupo}</span>
                    <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", aberto && "rotate-180")} />
                  </button>
                )}

                {aberto && (
                  <div className="space-y-1">
                    {itens.map((item) => {
                      const isActive = item.to === "/" || item.to === "/comercial"
                        ? location.pathname === item.to
                        : location.pathname === item.to || location.pathname.startsWith(item.to + "/");
                      return <SidebarItem key={item.to} to={item.to} label={item.label} icon={item.icon} collapsed={collapsed} isActive={isActive} onNavigate={onNavigate}
                        rightSlot={item.to === "/mensagens-portal" && portalNaoLidas > 0 ? <Badge variant="secondary" className="bg-destructive text-destructive-foreground h-5 px-1.5">{portalNaoLidas}</Badge> : undefined} />;
                    })}
                    {grupo === "Gestão de pessoas / RH" && isEstagiaria && <SidebarItem to="/ponto" label="Meu ponto" icon={Clock} collapsed={collapsed} isActive={location.pathname.startsWith("/ponto")} onNavigate={onNavigate} />}
                    {grupo === "Sistema" && isGestor && <>
                      <SidebarItem to="/usuarios" label="Usuários e permissões" icon={Users} collapsed={collapsed} isActive={location.pathname.startsWith("/usuarios")} onNavigate={onNavigate} />
                      <SidebarItem to="/importacao-exportacao" label="Importar / Exportar" icon={Database} collapsed={collapsed} isActive={location.pathname.startsWith("/importacao-exportacao")} onNavigate={onNavigate} />
                      <SidebarItem to="/configuracoes" label="Configurações" icon={Settings} collapsed={collapsed} isActive={location.pathname.startsWith("/configuracoes")} onNavigate={onNavigate} />
                    </>}
                  </div>
                )}
              </section>
            );
          })}
        </nav>

        <div className={cn("border-t border-sidebar-border", collapsed ? "p-2" : "p-3")}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Menu do usuário"
                className={cn(
                  "w-full flex items-center rounded-md hover:bg-sidebar-accent transition-colors",
                  collapsed ? "justify-center p-1" : "gap-3 p-2",
                )}
              >
                {collapsed ? (
                  <Tooltip delayDuration={100}>
                    <TooltipTrigger asChild>
                      <Avatar className="h-9 w-9 border border-sidebar-border">
                        <AvatarImage src={profile?.avatar_url ?? undefined} />
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                          {profile?.nome?.split(" ").map((n) => n[0]).slice(0, 2).join("") ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {profile?.nome ?? "Usuário"}
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <>
                    <Avatar className="h-9 w-9 border border-sidebar-border">
                      <AvatarImage src={profile?.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                        {profile?.nome?.split(" ").map((n) => n[0]).slice(0, 2).join("") ?? "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 text-left min-w-0">
                      <p className="text-sm font-medium truncate text-sidebar-foreground">{profile?.nome ?? "Carregando..."}</p>
                      <p className="text-xs text-sidebar-foreground/70 truncate">{isGestor ? "Gestor" : "Usuário"}</p>
                    </div>
                    <ChevronDown className="w-4 h-4 text-sidebar-foreground/70" />
                  </>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{profile?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {isGestor && (
                <>
                  <DropdownMenuItem onClick={() => setPreviewOpen(true)}>
                    <Eye className="w-4 h-4 mr-2" />
                    Visualizar como…
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onClick={() => setArrumarOpen(true)}>
                <ListChecks className="w-4 h-4 mr-2" />
                Arrumar o menu
              </DropdownMenuItem>
              {!abertoComoAplicativo() && (
                <DropdownMenuItem onClick={() => setInstalarOpen(true)}>
                  <Smartphone className="w-4 h-4 mr-2" />
                  Pôr na tela do celular
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => signOut()}>
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <VisualizarComoDialog open={previewOpen} onOpenChange={setPreviewOpen} />
        <ArrumarMenu
          open={arrumarOpen}
          onOpenChange={setArrumarOpen}
          grupos={GRUPOS.map((g) => ({ nome: g, itens: NAV.filter((i) => i.grupo === g && podeVer(i)) })).filter((g) => g.itens.length)}
          escondidos={escondidos}
          onSalvar={salvarMenu}
        />
        <InstalarNoCelular open={instalarOpen} onOpenChange={setInstalarOpen} />
      </div>
    </TooltipProvider>
  );
}

export default function AppLayout() {
  const { refresh, isGestor } = useAuth();
  const [sincronizando, setSincronizando] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) return stored === "1";
    return false;
  });
  const location = useLocation();

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  const sidebarWidth = collapsed ? "w-[64px]" : "w-64";

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Desktop sidebar */}
      <aside className={cn("hidden lg:block shrink-0 border-r border-sidebar-border transition-[width] duration-200", sidebarWidth)}>
        <div className={cn("fixed top-0 left-0 bottom-0 z-40 transition-[width] duration-200", sidebarWidth)}>
          <SidebarContent collapsed={collapsed} onToggleCollapsed={() => setCollapsed((v) => !v)} />
        </div>
      </aside>

      {/* Mobile sidebar (sempre expandido dentro do sheet) */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-72 bg-sidebar border-sidebar-border">
          <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex-1 flex flex-col min-w-0">
        <PreviewBanner />
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-background/80 backdrop-blur-md flex items-center px-4 sm:px-6 gap-4">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <div className="flex-1 flex justify-center max-w-xl mx-auto">
            <GlobalSearch />
          </div>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2"
                  disabled={sincronizando}
                  onClick={async () => {
                    setSincronizando(true);
                    try {
                      // Recarrega perfil/roles/permissões sem recarregar a página:
                      // preserva formulário aberto, filtros e posição de scroll.
                      await refresh();
                      toast({ title: "Acesso atualizado", description: "Permissões e vínculos sincronizados." });
                    } catch (e: any) {
                      registrarErro({
                        tipo: "api",
                        mensagem: `Falha ao sincronizar acesso — ${e?.message ?? "erro desconhecido"}`,
                        modulo: "layout",
                        endpoint: "profiles/user_roles/user_permissions",
                      });
                      toast({ title: "Não foi possível sincronizar", description: e?.message, variant: "destructive" });
                    } finally {
                      setSincronizando(false);
                    }
                  }}
                >
                  <RefreshCw className={cn("w-4 h-4", sincronizando && "animate-spin")} />
                  <span className="hidden sm:inline">Sincronizar acesso</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Força a atualização dos dados após mudanças de responsável, vínculos ou permissões.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <NotificacoesBadge />
        </header>

        <main className="flex-1 min-w-0 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24 relative isolate">
          <RouteErrorBoundary resetKey={location.pathname} modulo="app">
            <div key={location.pathname} className="animate-fade-in">
              {isGestor && ehPainel(location.pathname) && <TrocaPainel />}
              <Outlet />
            </div>
          </RouteErrorBoundary>
        </main>
      </div>

      {!location.pathname.startsWith("/documentos/pecas/") && location.pathname !== "/comercial/central-teste" && (
        <Suspense fallback={null}>
          <AssistenteFlutuante />
        </Suspense>
      )}
    </div>
  );
}
