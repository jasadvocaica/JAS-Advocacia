import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface PedidoInstalar extends Event { prompt: () => Promise<void> }
let pedido: PedidoInstalar | null = null;

/** Guarda o convite do Android, que o navegador dispara uma vez só, logo ao abrir. */
export function guardarConviteDeInstalacao() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    pedido = e as PedidoInstalar;
  });
  window.addEventListener("appinstalled", () => { pedido = null; });
}

/** Já está aberto como aplicativo? */
export const abertoComoAplicativo = () =>
  Boolean(window.matchMedia?.("(display-mode: standalone)").matches) || (navigator as { standalone?: boolean }).standalone === true;

export function InstalarNoCelular({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [direto, setDireto] = useState(false);
  useEffect(() => { if (open) setDireto(Boolean(pedido)); }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sistema na tela do celular</DialogTitle>
          <DialogDescription>Ele abre com um toque, em tela cheia, e pede o mesmo login.</DialogDescription>
        </DialogHeader>
        {direto && (
          <Button onClick={async () => { await pedido?.prompt(); pedido = null; onOpenChange(false); }}>Pôr na tela agora</Button>
        )}
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <h3 className="font-semibold">iPhone, no Safari</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>Toque em Compartilhar, o quadrado com a seta.</li>
              <li>Escolha Adicionar à Tela de Início.</li>
              <li>Toque em Adicionar.</li>
            </ol>
          </div>
          <div>
            <h3 className="font-semibold">Android, no Chrome</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>Toque nos três pontos, no alto.</li>
              <li>Escolha Adicionar à tela inicial.</li>
              <li>Confirme em Instalar ou Adicionar.</li>
            </ol>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
