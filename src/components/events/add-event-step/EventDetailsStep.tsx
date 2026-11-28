"use client";

import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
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

interface Props {
  categories: Category[];
}

export function EventDetailsStep({ categories }: Props) {
  const { register, setValue, watch } = useFormContext();
  const eventDate = watch("eventDate");
  const endDate = watch("endDate");
  const categoryId = watch("categoryId");
  const locationLat = watch("locationLat");
  const locationLon = watch("locationLon");
  const locationName = watch("location");

  const handleLocationSelect = (location: { name: string; lat: string; lon: string }) => {
    setValue("locationLat", location.lat);
    setValue("locationLon", location.lon);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="space-y-2">
        <Label htmlFor="title">Nombre del evento</Label>
        <Input {...register("title", { required: true })} id="title" placeholder="Ej: Concierto de Rock en vivo" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <Textarea {...register("description", { required: true })} placeholder="Describe tu evento..." />
      </div>

      <div className="space-y-2">
        <Label htmlFor="location">Agregar ubicación del evento</Label>
        <LocationInput 
          value={watch("location") || ""}
          onChange={(value) => setValue("location", value)}
          onLocationSelect={handleLocationSelect}
          placeholder="Ej: Calle Malecón, Guayaquil, Ecuador"
        />
      </div>

      {locationLat && locationLon && (
        <MapPreview 
          latitude={locationLat} 
          longitude={locationLon} 
          locationName={locationName}
        />
      )}

      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <Label htmlFor="category">Categoría</Label>
          <Select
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
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Fecha del evento</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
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
          <Label htmlFor="eventTime">Hora del evento</Label>
          <Input {...register("eventTime", { required: true })} type="time" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Fecha de finalización</Label>
          <Popover><PopoverTrigger asChild><Button type="button" variant="outline" className={cn("w-full justify-start text-left font-normal", !endDate && "text-muted-foreground")}><CalendarIcon className="mr-2 h-4 w-4" />{endDate ? format(endDate, "PPP", { locale: es }) : "Selecciona fecha"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" locale={es} selected={endDate || undefined} onSelect={(value) => setValue("endDate", value)} disabled={{ before: eventDate ? new Date(new Date(eventDate).setHours(0, 0, 0, 0)) : new Date(new Date().setHours(0, 0, 0, 0)) }} initialFocus /></PopoverContent></Popover>
        </div>
        <div className="space-y-2"><Label htmlFor="endTime">Hora de finalización</Label><Input id="endTime" {...register("endTime", { required: true })} type="time" /></div>
      </div>
    </div>
  );
}
