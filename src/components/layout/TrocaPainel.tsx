import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const PRINCIPAIS = [
  { to: "/", label: "Meu dia" },
  { to: "/painel-juliana", label: "Escritório" },
];
/** Painéis antigos: continuam funcionando, só saíram da frente. */
const OUTROS = [
  { to: "/painel-operacional", label: "Dia da equipe" },
  { to: "/painel-producao", label: "Produção" },
  { to: "/painel-comercial", label: "Comercial" },
  { to: "/dashboard-gestor", label: "Números do escritório" },
  { to: "/painel-agentes", label: "Agentes de IA" },
];

export const ehPainel = (caminho: string) => [...PRINCIPAIS, ...OUTROS].some((p) => p.to === caminho);

/** Dois painéis à vista e o resto guardado: só para a gestora. */
export function TrocaPainel() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const outro = OUTROS.find((o) => o.to === pathname);
  return (
    <nav aria-label="Painéis" className="mb-6 flex flex-wrap items-center gap-1 border-b border-border">
      {PRINCIPAIS.map((p) => (
        <NavLink key={p.to} to={p.to} end className={({ isActive }) => cn(
          "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
          isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
        )}>{p.label}</NavLink>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className={cn("ml-auto", outro && "font-semibold")}>{outro?.label ?? "Outros painéis"}<ChevronDown className="ml-1 h-3.5 w-3.5" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {OUTROS.map((o) => <DropdownMenuItem key={o.to} onClick={() => navigate(o.to)}>{o.label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
