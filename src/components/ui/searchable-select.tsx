"use client";

import { useState, type Ref } from "react";
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Input } from "@/components/ui/input";

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  id: string;
  options: readonly SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  onBlur?: () => void;
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
  extraOption?: SearchableSelectOption;
}

// Radix dialogs handle Escape in the capture phase, ahead of the combobox.
export function closeSearchableSelectOnEscape(event: KeyboardEvent) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const toggle = target.closest('[data-slot="searchable-select"]')
    ?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
  if (!toggle) return;

  event.preventDefault();
  toggle.dispatchEvent(new PointerEvent("pointerdown", {
    bubbles: true, cancelable: true, pointerType: "mouse", button: 0,
  }));
}

const INITIAL_LIMIT = 6;
const MAX_MENU_HEIGHT = 256;

function positionOptions(element: HTMLElement | null) {
  const anchor = element?.parentElement;
  if (!element || !anchor) return;

  const bounds = anchor.getBoundingClientRect();
  let top = 0;
  let bottom = window.innerHeight;
  for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
    if (!/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowY)) continue;
    const clip = parent.getBoundingClientRect();
    top = Math.max(top, clip.top);
    bottom = Math.min(bottom, clip.bottom);
  }

  const above = bounds.top - top - 4;
  const below = bottom - bounds.bottom - 4;
  const openAbove = below < MAX_MENU_HEIGHT && above > below;
  element.dataset.placement = openAbove ? "above" : "below";
  element.style.maxHeight = `${Math.max(0, Math.min(MAX_MENU_HEIGHT, openAbove ? above : below))}px`;
}
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function SearchableSelect({
  id, options, value, onChange, inputRef, onBlur, placeholder = "Busca una opción",
  required, invalid, extraOption,
}: SearchableSelectProps) {
  const [query, setQuery] = useState("");
  const search = normalize(query);
  const matches = search ? options.filter(option => normalize(option.label).includes(search)) : options;
  const visibleOptions = search ? matches : matches.slice(0, INITIAL_LIMIT - Number(Boolean(extraOption)));
  const displayedOptions = extraOption ? [...visibleOptions, extraOption] : visibleOptions;
  const labelFor = (selected: string | null) =>
    displayedOptions.find(option => option.value === selected)?.label ??
    options.find(option => option.value === selected)?.label ?? "";

  return (
    <Combobox
      as="div"
      data-slot="searchable-select"
      className="relative min-w-0"
      value={value || null}
      onChange={selected => onChange(selected ?? "")}
      onClose={() => setQuery("")}
      invalid={invalid}
      immediate
    >
      <ComboboxInput
        as={Input}
        id={id}
        ref={inputRef}
        autoComplete="off"
        aria-required={required}
        aria-invalid={invalid}
        placeholder={placeholder}
        displayValue={labelFor}
        onChange={event => setQuery(event.target.value)}
        onBlur={onBlur}
        className="pr-9"
      />
      <ComboboxButton
        type="button"
        aria-label="Mostrar opciones"
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground"
      >
        <ChevronsUpDown aria-hidden className="size-4" />
      </ComboboxButton>
      <ComboboxOptions
        modal={false}
        ref={positionOptions}
        className="brand-scrollbar absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto overscroll-contain rounded-md border bg-popover p-1 text-popover-foreground shadow-lg empty:hidden data-[placement=above]:top-auto data-[placement=above]:bottom-full data-[placement=above]:mt-0 data-[placement=above]:mb-1"
      >
        {matches.length === 0 && (
          <div role="presentation" className="px-2 py-2 text-sm text-muted-foreground">No encontramos resultados</div>
        )}
        {displayedOptions.map(option => (
          <ComboboxOption
            key={option.value}
            value={option.value}
            className="flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-2 text-sm data-focus:bg-[var(--brand-accent)] data-focus:text-neutral-950"
          >
            {({ selected }) => (
              <>
                <span className="min-w-0 break-words">{option.label}</span>
                {selected && <Check aria-hidden className="size-4 shrink-0" />}
              </>
            )}
          </ComboboxOption>
        ))}
        {!search && matches.length > visibleOptions.length && (
          <div role="presentation" className="border-t px-2 py-2 text-xs text-muted-foreground">Escribe para buscar más opciones</div>
        )}
      </ComboboxOptions>
    </Combobox>
  );
}
