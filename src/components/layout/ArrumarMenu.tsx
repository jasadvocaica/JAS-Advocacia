import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  grupos: { nome: string; itens: { to: string; label: string }[] }[];
  escondidos: string[];
  onSalvar: (lista: string[]) => void;
}

export function ArrumarMenu({ open, onOpenChange, grupos, escondidos, onSalvar }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Arrumar o menu</DialogTitle>
          <DialogDescription>Deixe marcado só o que você usa. Nada é apagado, e vale só para você, neste aparelho.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {grupos.map((g) => (
            <fieldset key={g.nome}>
              <legend className="mb-1 text-sm font-semibold">{g.nome}</legend>
              <div className="grid gap-1 sm:grid-cols-2">
                {g.itens.map((i) => (
                  <label key={i.to} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
                    <Checkbox
                      checked={!escondidos.includes(i.to)}
                      disabled={i.to === "/"}
                      onCheckedChange={(v) => onSalvar(v === true ? escondidos.filter((x) => x !== i.to) : [...escondidos, i.to])}
                    />
                    {i.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onSalvar([])} disabled={!escondidos.length}>Mostrar tudo</Button>
          <Button onClick={() => onOpenChange(false)}>Pronto</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
