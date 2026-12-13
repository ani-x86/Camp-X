"use client";

import Image from "next/image";
import type { ActiveMeetingSpotDto } from "@/lib/db/spots";

export function SpotPicker({
  spots,
  selectedSpotId,
  onSelect,
}: {
  spots: ActiveMeetingSpotDto[];
  selectedSpotId: string;
  onSelect: (spotId: string) => void;
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-3">
      {spots.map((spot) => {
        const isSelected = spot.id === selectedSpotId;
        return (
          <button
            key={spot.id}
            type="button"
            onClick={() => onSelect(spot.id)}
            aria-pressed={isSelected}
            className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
              isSelected
                ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40"
                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)]"
            }`}
          >
            <div className="relative aspect-[4/3] w-full bg-[var(--bg-elevated)]">
              <Image
                src={spot.imageUrl}
                alt={spot.name}
                fill
                sizes="(max-width: 640px) 45vw, 220px"
                className="object-cover"
              />
            </div>
            <span className="line-clamp-2 p-2 text-xs font-medium">{spot.name}</span>
          </button>
        );
      })}
    </div>
  );
}
