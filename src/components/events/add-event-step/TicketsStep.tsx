"use client";

import { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, CircleHelp, Trash } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { getTicketSalePrice, ticketTaxRate } from "@/utils/ticket-sale-price";

const formatPrice = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });

export function TicketsStep() {
  const { control, register, watch, setValue } = useFormContext();
  const [openSupportModal, setOpenSupportModal] = useState(false);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "tickets",
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Entradas del evento</h2>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => append({
              name: "",
              price: 0,
              quantity: 0,
              validUntil: null,
            })}
          >
            Agregar entrada
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            onClick={() => setOpenSupportModal(true)}
            aria-label="Información sobre pagos"
          >
            <CircleHelp className="h-4 w-4" />
          </Button>

        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Puedes crear entradas gratuitas o de pago. Los pagos con tarjeta se procesan con Payphone.
      </p>

      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No has agregado ninguna entrada todavía.
        </p>
      )}

      {fields.map((field, index) => {
        const selectedDate = watch(`tickets.${index}.validUntil`);
        const price = getTicketSalePrice(watch(`tickets.${index}.price`));
        const priceId = `ticket-sale-price-${field.id}`;
        const breakdownId = `${priceId}-breakdown`;

        return (
          <div key={field.id} className="border p-4 rounded-xl space-y-4 relative">
            <button
              type="button"
              className="absolute top-2 right-2 text-red-500"
              onClick={() => remove(index)}
            >
              <Trash size={18} />
            </button>

            <div className="space-y-2">
              <Label>Nombre / tipo de entrada</Label>
              <Input
                {...register(`tickets.${index}.name`, { required: true })}
                placeholder="Ej: VIP, General, Preventa"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={priceId}>Precio de venta (IVA incluido)</Label>
                <Input
                  id={priceId}
                  type="number"
                  min="0"
                  step="0.01"
                  aria-describedby={price ? breakdownId : undefined}
                  aria-invalid={price?.matchesTotal === false}
                  {...register(`tickets.${index}.price`, { required: true, min: 0, valueAsNumber: true })}
                />
                {price && (
                  <div id={breakdownId} className="space-y-1 text-xs text-muted-foreground" aria-live="polite">
                    {price.matchesTotal ? (
                      <>
                        <p>Base {formatPrice.format(price.base)} · IVA ({(ticketTaxRate * 100).toLocaleString("es-EC")} %) {formatPrice.format(price.tax)}</p>
                        <p className="font-semibold text-foreground">Total por una entrada {formatPrice.format(price.total)}</p>
                      </>
                    ) : (
                      <p className="text-destructive">
                        El redondeo del IVA no permite este importe en el checkout. Usa {formatPrice.format(price.total)} o ajusta el precio.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Cantidad disponible</Label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  {...register(`tickets.${index}.quantity`, {
                    required: true,
                    valueAsNumber: true,
                  })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Válido hasta</Label>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "PPP") : "Selecciona una fecha"}
                  </Button>
                </PopoverTrigger>

                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => setValue(`tickets.${index}.validUntil`, d)}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        );
      })}

      <Dialog open={openSupportModal} onOpenChange={setOpenSupportModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">Pagos con Payphone</DialogTitle>
            <DialogDescription>
              Payphone procesa los pagos con tarjeta de las entradas de tu evento.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="space-y-1 rounded-xl border bg-muted p-4">
              <p className="font-semibold">Comisión de Payphone: 5 % + IVA</p>
              <p className="text-muted-foreground">
                El 5 % se calcula sobre el monto cobrado. El IVA de la pasarela se aplica sobre esa comisión.
              </p>
            </div>
            <p className="text-muted-foreground">
              Por ejemplo, en un cobro de $100,00, el costo de Payphone es de $5,75 con IVA del 15 %.
              La comisión de TheNextTicket se calcula por separado.
            </p>
            <a
              href="https://help.payphone.app/hc/es/articles/31453492724763--Cu%C3%A1nto-cuesta-usar-Payphone-Business"
              target="_blank"
              rel="noreferrer"
              className="inline-block font-medium underline underline-offset-4"
            >
              Consultar tarifas de Payphone
            </a>
          </div>
          <DialogFooter>
            <Button
              size={"lg"}
              type="button"
              className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90"
              onClick={() => setOpenSupportModal(false)}
            >
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
