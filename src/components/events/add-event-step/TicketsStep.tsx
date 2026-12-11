"use client";

import { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CircleHelp, Trash } from "lucide-react";
import { getTicketPriceWithTax, getTicketSalePrice, ticketTaxRate } from "@/utils/ticket-sale-price";
import type { EventFormValues } from "./CreateEventDialog";
import { PayphoneEstimate } from "./PayphoneEstimate";

const formatPrice = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });

export function TicketsStep() {
  const { control, register, watch, formState: { errors } } = useFormContext<EventFormValues>();
  const [openSupportModal, setOpenSupportModal] = useState(false);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "tickets",
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          onClick={() => append({
            name: "",
            price: 0,
            quantity: 1,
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

      <p className="text-sm text-muted-foreground">
        Puedes crear entradas gratuitas o de pago. El evento se enviará a revisión y la comisión de TheNextTicket se confirmará antes de publicar.
      </p>

      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No has agregado ninguna entrada todavía.
        </p>
      )}

      {fields.map((field, index) => {
        const enteredPrice = watch(`tickets.${index}.price`);
        const isTable = watch(`tickets.${index}.isTable`);
        const capacityError = errors.tickets?.[index]?.tableCapacity?.message;
        const capacityId = `table-capacity-${field.id}`;
        const locationId = `table-location-${field.id}`;
        const price = getTicketSalePrice(enteredPrice);
        const alternatives = price && !price.matchesTotal
          ? [
              getTicketPriceWithTax(price.base + (price.total > enteredPrice ? -0.01 : 0.01)),
              price.total,
            ].sort((a, b) => a - b)
          : null;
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
              <Label htmlFor={`ticket-name-${field.id}`}>Nombre / tipo de entrada *</Label>
              <Input
                id={`ticket-name-${field.id}`}
                {...register(`tickets.${index}.name`, { required: true })}
                placeholder="Ej: VIP, General, Preventa"
              />
            </div>

            <Label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-primary" {...register(`tickets.${index}.isTable`)} />
              Esta entrada vende una mesa
            </Label>
            {isTable && (
              <div className="grid gap-4 rounded-xl border bg-muted p-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={capacityId}>Personas por mesa *</Label>
                  <Input id={capacityId} type="number" min={1} step={1} aria-invalid={Boolean(capacityError)}
                    aria-describedby={capacityError ? `${capacityId}-error` : undefined}
                    {...register(`tickets.${index}.tableCapacity`, {
                      valueAsNumber: true,
                      validate: value => !watch(`tickets.${index}.isTable`) ||
                        (Number.isSafeInteger(value) && Number(value) > 0) || "Ingresa un número entero de personas mayor que cero.",
                    })} />
                  {capacityError && <p id={`${capacityId}-error`} role="alert" className="text-sm text-destructive">{capacityError}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor={locationId}>Ubicación de referencia (opcional)</Label>
                  <Input id={locationId} maxLength={120} placeholder="Ej. Terraza, sector A" aria-describedby={`${locationId}-help`}
                    {...register(`tickets.${index}.tableLocation`)} />
                  <p id={`${locationId}-help`} className="text-xs text-muted-foreground">Si dejas este campo vacío, se mostrará «Sin ubicación de referencia».</p>
                </div>
                <p className="text-xs text-muted-foreground sm:col-span-2">Cada mesa vendida genera un acceso QR para el comprador.</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={priceId}>Precio de venta (IVA incluido) *</Label>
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
                        <p className="font-semibold text-foreground">Total {isTable ? "por mesa" : "por una entrada"} {formatPrice.format(price.total)}</p>
                      </>
                    ) : alternatives && (
                      <p className="text-destructive">
                        Con el redondeo de IVA por entrada, los precios más cercanos son {formatPrice.format(alternatives[0])} y {formatPrice.format(alternatives[1])}. Elige uno para continuar.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor={`ticket-quantity-${field.id}`}>{isTable ? "Mesas disponibles" : "Cantidad disponible"} *</Label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  id={`ticket-quantity-${field.id}`}
                  placeholder="1"
                  {...register(`tickets.${index}.quantity`, {
                    required: true,
                    min: 1,
                    valueAsNumber: true,
                  })}
                />
              </div>
            </div>
            {price?.matchesTotal && price.total > 0 && (
              <PayphoneEstimate baseCents={Math.round(price.base * 100)} totalCents={Math.round(price.total * 100)} />
            )}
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
