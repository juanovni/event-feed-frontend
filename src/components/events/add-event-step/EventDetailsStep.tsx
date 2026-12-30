"use client";

import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Category } from "@/interfaces";
import { LocationInput } from "@/components/locations/LocationInput";
import { MapPreview } from "@/components/locations/MapPreview";

const ECUADOR_CITIES = [
  "Ambato", "Azogues", "Babahoyo", "Bahía de Caráquez", "Cayambe", "Chone",
  "Cuenca", "Daule", "Durán", "El Carmen", "Esmeraldas", "General Villamil Playas",
  "Guaranda", "Guayaquil", "Ibarra", "La Libertad", "Latacunga", "Loja",
  "Macas", "Machala", "Manta", "Milagro", "Nueva Loja", "Otavalo", "Portoviejo",
  "Puerto Baquerizo Moreno", "Puerto Francisco de Orellana (El Coca)", "Puerto López",
  "Puyo", "Quevedo", "Quito", "Riobamba", "Salinas", "Samborondón", "Santa Elena",
  "Santo Domingo", "Tena", "Tulcán", "Zamora",
];

const OTHER_CITY = "__other_city__";
const POPULAR_CITIES = ["Guayaquil", "Quito", "Cuenca", "Manta", "Ambato"];
const CITY_OPTIONS = [...POPULAR_CITIES, ...ECUADOR_CITIES.filter(city => !POPULAR_CITIES.includes(city))]
  .map(city => ({ value: city, label: city }));
const OTHER_CITY_OPTION = { value: OTHER_CITY, label: "Otra ciudad" };

interface Props {
  categories: Category[];
}

export function EventDetailsStep({ categories }: Props) {
  const { control, register, setValue, watch } = useFormContext();
  const city = watch("city");
  const [customCity, setCustomCity] = useState(() => Boolean(city && !ECUADOR_CITIES.includes(city)));
  const eventDate = watch("eventDate");
  const endDate = watch("endDate");
  const categoryId = watch("categoryId");
  const locationLat = watch("locationLat");
  const locationLon = watch("locationLon");
  const suggestedLocation = [watch("venue"), watch("city"), watch("address")]
    .map(value => value?.trim()).filter(Boolean).join(", ");
  const locationName = watch("locationSearch") ?? suggestedLocation;

  const clearCoordinates = () => {
    setValue("locationLat", "");
    setValue("locationLon", "");
  };

  const onAddressChange = () => {
    clearCoordinates();
    setValue("locationSearch", null);
  };

  const requiredText = (value: string) => Boolean(value?.trim());

  const handleLocationSelect = (location: { name: string; lat: string; lon: string }) => {
    setValue("locationLat", location.lat);
    setValue("locationLon", location.lon);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="space-y-2">
        <Label htmlFor="title">Nombre del evento *</Label>
        <Input {...register("title", { required: true, validate: requiredText })} id="title" placeholder="Ej: Concierto de Rock en vivo" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción (opcional)</Label>
        <Textarea
          id="description"
          rows={3}
          className="resize-none field-sizing-fixed"
          placeholder="Ej: El domingo abre 1 hora antes. Entrada +18. Dresscode blanco..."
          {...register("description")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="category">Categoría *</Label>
          <Select
            required
            value={categoryId || ""}
            onValueChange={(v) => setValue("categoryId", v)} >
            <SelectTrigger id="category" translate="no" className="w-[100%]">
              <SelectValue placeholder="Selecciona una categoría" />
            </SelectTrigger>
            <SelectContent translate="no">
              <SelectGroup>
                <SelectLabel>Categorías</SelectLabel>
                {categories.map((category) => (
                  <SelectItem
                    key={category.id}
                    value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">Ciudad *</Label>
          <Controller
            name="city"
            control={control}
            rules={{ required: true, validate: requiredText, maxLength: 120 }}
            render={({ field, fieldState }) => (
              <>
                <SearchableSelect
                  id="city"
                  options={CITY_OPTIONS}
                  extraOption={OTHER_CITY_OPTION}
                  required
                  value={customCity ? OTHER_CITY : field.value || ""}
                  inputRef={customCity ? undefined : field.ref}
                  onBlur={field.onBlur}
                  invalid={!customCity && fieldState.invalid}
                  placeholder="Busca una ciudad"
                  onChange={(value) => {
                    const isCustom = value === OTHER_CITY;
                    setCustomCity(isCustom);
                    field.onChange(isCustom ? "" : value);
                    onAddressChange();
                  }}
                />
                {customCity && (
                  <Input
                    id="custom-city"
                    aria-label="Otra ciudad"
                    aria-invalid={fieldState.invalid}
                    placeholder="Escribe la ciudad"
                    maxLength={120}
                    ref={field.ref}
                    value={field.value || ""}
                    onBlur={field.onBlur}
                    onChange={(event) => {
                      field.onChange(event.target.value);
                      onAddressChange();
                    }}
                  />
                )}
              </>
            )}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="venue">Lugar del evento *</Label>
        <Input id="venue" placeholder="Ej: Estadio Modelo Alberto Spencer" maxLength={200} {...register("venue", { required: true, validate: requiredText, onChange: onAddressChange })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="address">Dirección (opcional)</Label>
        <Input id="address" placeholder="Ej: Av. de las Américas, 090512 Guayaquil" maxLength={300} {...register("address", { onChange: onAddressChange })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="event-map-location">Cómo llegar (opcional)</Label>
        <LocationInput
          id="event-map-location"
          value={locationName}
          onChange={value => { setValue("locationSearch", value); clearCoordinates(); }}
          onLocationSelect={handleLocationSelect}
          placeholder="Busca el lugar para agregarlo al mapa"
        />
        <p className="text-xs text-muted-foreground">Selecciona un resultado de la búsqueda para ubicar el evento en el mapa.</p>
        {locationLat && locationLon && (
          <>
            <MapPreview latitude={locationLat} longitude={locationLon} locationName={locationName} />
            <Button type="button" variant="ghost" size="sm" onClick={clearCoordinates}>Quitar del mapa</Button>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="eventDate">Fecha del evento *</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="eventDate"
                type="button"
                variant="outline"
                className={cn("w-full justify-start text-left font-normal", !eventDate && "text-muted-foreground")}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {eventDate ? format(eventDate, "PPP", { locale: es }) : "Selecciona fecha"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" locale={es} selected={eventDate || undefined} onSelect={(v) => setValue("eventDate", v)} disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }} initialFocus />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-2">
          <Label htmlFor="eventTime">Hora del evento *</Label>
          <Input id="eventTime" {...register("eventTime", { required: true })} type="time" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="endDate">Fecha de finalización *</Label>
          <Popover><PopoverTrigger asChild><Button id="endDate" type="button" variant="outline" className={cn("w-full justify-start text-left font-normal", !endDate && "text-muted-foreground")}><CalendarIcon className="mr-2 h-4 w-4" />{endDate ? format(endDate, "PPP", { locale: es }) : "Selecciona fecha"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" locale={es} selected={endDate || undefined} onSelect={(value) => setValue("endDate", value)} disabled={{ before: eventDate ? new Date(new Date(eventDate).setHours(0, 0, 0, 0)) : new Date(new Date().setHours(0, 0, 0, 0)) }} initialFocus /></PopoverContent></Popover>
        </div>
        <div className="space-y-2"><Label htmlFor="endTime">Hora de finalización *</Label><Input id="endTime" {...register("endTime", { required: true })} type="time" /></div>
      </div>
    </div>
  );
}
