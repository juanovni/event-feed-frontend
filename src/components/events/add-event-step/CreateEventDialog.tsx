"use client";

import { getTicketPriceWithTax, getTicketSalePrice } from "@/utils/ticket-sale-price";

import Link from "next/link";
import { accountLabel, type Connection } from "@/app/(site)/(social-event)/sales/SmartPayAccounts";
import { useSmartPayAccess } from "@/hooks/useSmartPayAccess";
import { useAuthStore } from "@/store";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { useForm, FormProvider } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { closeSearchableSelectOnEscape } from "@/components/ui/searchable-select";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EventDetailsStep } from "./EventDetailsStep";
import { MediaUploadStep } from "./MediaUploadStep";
import { TicketsStep } from "./TicketsStep";
import { useCategories, useCreateEvent } from "@/hooks";
import { UserStatus } from "@/interfaces";
import { formatReviewCommission, type EventReview } from "@/interfaces/event-review.interface";
import { combineDateAndTime } from "@/utils";

interface CreateEventDialogProps {
  revision?: EventReview;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface EventFormValues {
  title: string;
  description: string;
  city: string;
  venue: string;
  address: string;
  locationSearch?: string | null;
  locationLat: string;
  locationLon: string;
  eventDate: string | Date;
  endDate: string | Date;
  endTime: string;
  mediaType: string;
  eventTime: string;
  cost: number,
  currency: string,
  attendees: number,
  userStatus: UserStatus;
  categoryId: string;
  mediaFile?: File | null;
  tickets: {
    name: string;
    price: number;
    quantity: number;
    isTable?: boolean;
    tableCapacity?: number;
    tableLocation?: string;
  }[];
}

const localTime = (date?: string | null) => date
  ? new Date(date).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  : "";

export function CreateEventDialog({ open, onOpenChange, revision }: CreateEventDialogProps) {
  const [step, setStep] = useState(1);
  const [paymentAccount, setPaymentAccount] = useState(revision?.smartPayConnectionId ?? "");
  const userId = useAuthStore(state => state.user?.id);
  const { data: smartPayAllowed } = useSmartPayAccess();
  const { data: accounts, isPending: accountsPending, isError: accountsError } = useQuery({
    queryKey: ["smartpay-accounts", userId],
    queryFn: async () => (await eventApi.get<Connection[]>("/smartpay/connections")).data,
    enabled: open && step === 3 && !!smartPayAllowed,
  });
  const activeAccounts = accounts?.filter(account => account.status === "ACTIVE") ?? [];
  const selectedAccount = activeAccounts.find(account => account.id === paymentAccount);
  const { mutate, isPending } = useCreateEvent(revision?.id);
  const { data: categories, isLoading } = useCategories();
  const { data: commission } = useQuery({
    queryKey: ["event-review-submission-commission"],
    queryFn: async () => (await eventApi.get<{ value: number; taxValue: number }>("/event-reviews/submission-commission")).data,
    enabled: open && step === 3,
    retry: false,
  });

  const methods = useForm<EventFormValues>({
    defaultValues: {
      title: revision?.title ?? "",
      description: revision?.description ?? "",
      city: revision?.city ?? "",
      venue: revision?.venue ?? "",
      address: revision?.address ?? "",
      locationLat: revision?.lat?.toString() ?? "",
      locationLon: revision?.log?.toString() ?? "",
      eventDate: revision ? new Date(revision.eventDate) : "",
      endDate: revision?.endDate ? new Date(revision.endDate) : "",
      endTime: localTime(revision?.endDate),
      eventTime: localTime(revision?.eventDate),
      mediaType: revision?.mediaType ?? "image",
      cost: 0,
      currency: "USA",
      attendees: 0,
      userStatus: "none",
      categoryId: revision?.categoryId ?? "",
      mediaFile: null,
      tickets: revision?.eventTicketTypes.map(ticket => ({
        name: ticket.name,
        price: getTicketPriceWithTax(ticket.price),
        quantity: ticket.quantity,
        isTable: Boolean(ticket.tableDetails),
        tableCapacity: ticket.tableDetails?.capacity,
        tableLocation: ticket.tableDetails?.location ?? "",
      })) ?? []
    },
  });

  const { handleSubmit, getValues, setValue, trigger } = methods;

  const hasMedia = (file: EventFormValues["mediaFile"]) => Boolean(file || revision?.mediaUrl);

  const onSubmit = (data: EventFormValues) => {
    if (step !== 3) return;
    const hasPaidTickets = data.tickets.some(ticket => Number(ticket.price) > 0);
    if (smartPayAllowed && hasPaidTickets && paymentAccount && !selectedAccount &&
      !window.confirm("SmartPay requiere una cuenta activa. ¿Enviar el evento a revisión solo con PayPhone?")) return;
    const tickets = data.tickets.map(({ name, quantity, price: enteredPrice, isTable, tableCapacity, tableLocation }) => {
      const price = getTicketSalePrice(enteredPrice);
      if (!price?.matchesTotal) return null;
      return {
        name, quantity, price: price.base,
        tableDetails: isTable && tableCapacity ? { capacity: tableCapacity, location: tableLocation?.trim() || null } : undefined,
      };
    });
    if (tickets.some(ticket => ticket === null)) {
      toast.error("Revisa el precio con IVA de las entradas antes de publicar");
      return;
    }

    const formData = new FormData();
    const eventToSave = {
      ...data,
      tickets: tickets.filter(ticket => ticket !== null),
    };
    if (!hasMedia(data.mediaFile)) {
      toast.error("Sube una imagen o un video para el evento");
      return;
    }

    const eventDateTime = getFutureEventDate(data.eventDate, data.eventTime);
    if (!eventDateTime) return;
    const endDateTime = getEndEventDate(data.endDate, data.endTime, eventDateTime);
    if (!endDateTime) return;

    formData.append("title", eventToSave.title);
    formData.append("description", eventToSave.description);
    formData.append("city", eventToSave.city.trim());
    formData.append("venue", eventToSave.venue.trim());
    formData.append("address", eventToSave.address.trim());
    if (eventToSave.locationLat && eventToSave.locationLon) {
      formData.append("lat", eventToSave.locationLat);
      formData.append("log", eventToSave.locationLon);
    }
    formData.append("eventDate", eventDateTime.toISOString());
    formData.append("endDate", endDateTime.toISOString());
    formData.append("mediaType", eventToSave.mediaType);
    if (data.mediaFile) formData.append("mediaFile", data.mediaFile);
    formData.append("cost", Math.max(0, ...eventToSave.tickets.map((ticket) => ticket.price)).toString());
    formData.append("currency", eventToSave.currency);
    formData.append("attendees", eventToSave.attendees.toString());
    formData.append("userStatus", eventToSave.userStatus);
    formData.append("categoryId", eventToSave.categoryId);
    formData.append("eventTicketTypes", JSON.stringify(eventToSave.tickets));
    if (smartPayAllowed) formData.append("smartPayConnectionId", hasPaidTickets ? selectedAccount?.id ?? "" : "");
    if (commission) {
      formData.append("submittedCommissionValue", String(commission.value));
      formData.append("submittedCommissionTaxValue", String(commission.taxValue));
    }
    mutate(formData, {
      onSuccess: () => {
        onOpenChange(false);
        methods.reset();
        setStep(1);
        setPaymentAccount("");
      },
    });
  };

  const handleNextFormStep = () => {
    if (!hasMedia(getValues("mediaFile"))) {
      toast.error("Sube una imagen o un video para el evento");
      return;
    }
    setStep(2);
  };

  const handleNextTicketStep = async () => {
    const valid = await trigger(["title", "city", "venue"], { shouldFocus: true });
    if (!valid || !getValues("categoryId")) {
      toast.error("Completa el nombre, la categoría, la ciudad y el lugar del evento.");
      return;
    }
    const start = getFutureEventDate(getValues("eventDate"), getValues("eventTime"));
    if (!start || !getEndEventDate(getValues("endDate"), getValues("endTime"), start)) return;
    setStep(3);
  };

  function getEndEventDate(date: Date | string, time: string, start: Date): Date | null {
    try {
      if (!date || !time) throw new Error();
      const end = combineDateAndTime(date instanceof Date ? date.toISOString() : date, time);
      if (!Number.isFinite(end.getTime()) || end.getTime() <= start.getTime()) throw new Error();
      return end;
    } catch {
      toast.error("Selecciona una fecha y hora de finalización posteriores al inicio.");
      return null;
    }
  }

  function getFutureEventDate(date: Date | string, time: string): Date | null {
    try {
      if (!date || !time) throw new Error();
      const result = combineDateAndTime(date instanceof Date ? date.toISOString() : date, time);
      if (!Number.isFinite(result.getTime()) || result.getTime() <= Date.now()) throw new Error();
      return result;
    } catch {
      toast.error("Selecciona una fecha y hora futuras para el evento.");
      return null;
    }
  }

  if (isLoading) return <p></p>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl" onEscapeKeyDown={closeSearchableSelectOnEscape}>
        <DialogHeader className="border-b px-2 py-2">
          <div className="grid min-h-8 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center">
            {step > 1 && (
              <Button type="button" variant="ghost" size="icon" aria-label="Volver al paso anterior" onClick={() => setStep(step - 1)} className="col-start-1 row-start-1 size-8">
                <ArrowLeft className="size-4" />
              </Button>
            )}
            <DialogTitle className="col-start-2 row-start-1 text-center text-lg font-semibold">
              {step === 1 ? "Sube tu imagen" : step === 2 ? "Detalles del evento" : "Entradas del evento"}
            </DialogTitle>
          </div>
        </DialogHeader>

        <FormProvider {...methods}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="max-h-[70vh] overflow-y-auto">
              {step === 1 ? (
                <>
                  {revision && <p className="px-6 pt-4 text-sm text-muted-foreground">Puedes conservar el afiche actual o subir uno nuevo.</p>}
                  <MediaUploadStep setValue={setValue} />
                </>
              ) : step === 2 ? (
                <EventDetailsStep categories={categories} />
              ) : (
                <>
                  <TicketsStep />
                  {smartPayAllowed && methods.watch("tickets").some(ticket => Number(ticket.price) > 0) && (
                    <fieldset className="mt-5 space-y-2 rounded-xl border p-4">
                      <legend className="px-1 text-sm font-semibold">Métodos de pago</legend>
                      <p className="text-sm">PayPhone{selectedAccount ? " y transferencia bancaria SmartPay" : ""}</p>
                      <label htmlFor="event-smartpay-account" className="block text-sm font-medium">Transferencia bancaria SmartPay</label>
                      <select
                        id="event-smartpay-account"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary"
                        value={paymentAccount}
                        onChange={event => setPaymentAccount(event.target.value)}
                        disabled={accountsPending || accountsError}
                      >
                        <option value="">Sin transferencia bancaria</option>
                        {paymentAccount && !selectedAccount && paymentAccount !== "pending" && (
                          <option value={paymentAccount}>Cuenta vinculada · no disponible</option>
                        )}
                        {activeAccounts.map(account => <option key={account.id} value={account.id}>{accountLabel(account)}</option>)}
                        {accounts?.some(account => account.status === "PENDING") && (
                          <option value="pending">Cuenta pendiente de verificación</option>
                        )}
                      </select>
                      {accountsPending && <p role="status" className="text-sm text-muted-foreground">Cargando cuentas SmartPay…</p>}
                      {accountsError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar tus cuentas SmartPay.</p>}
                      <Link href="/smartpay" target="_blank" className="text-sm text-primary underline underline-offset-4">
                        Configurar cuentas SmartPay (abre otra pestaña)
                      </Link>
                    </fieldset>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-4 border-t bg-muted/30">
              {step === 3 && (
                <div className="mb-3 space-y-1 text-xs text-muted-foreground">
                  {commission ? (
                    <>
                      <p><strong>Comisión provisional de TheNextTicket</strong> · {formatReviewCommission("percent", commission.value)} sobre el precio de la entrada sin IVA, más IVA del {formatReviewCommission("percent", commission.taxValue)} sobre la comisión.</p>
                      <p>Si durante la revisión se propone una comisión distinta, deberás aceptarla antes de publicar.</p>
                    </>
                  ) : (
                    <p>La comisión de TheNextTicket se definirá durante la revisión. Deberás aceptarla antes de publicar.</p>
                  )}
                </div>
              )}
              {step === 1 ? (
                <Button
                  type="button"
                  onClick={(e) => { e.preventDefault(); handleNextFormStep(); }}
                  className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90"
                  size="lg"
                >
                  Siguiente
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>

              ) : step === 2 ? (
                <Button
                  type="button"
                  onClick={(e) => { e.preventDefault(); void handleNextTicketStep(); }}
                  className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90 "
                  size="lg"
                >
                  Asignar entradas
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (

                <Button
                  type="submit"
                  className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90"
                  size="lg"
                  disabled={isPending || (!!smartPayAllowed && !!paymentAccount && accountsPending)}
                >
                  {revision ? "Reenviar a revisión" : "Enviar a revisión"}
                  <Check className="ml-2 h-4 w-4" />
                </Button>
              )}
            </div>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
