"use client";

import { useState } from "react";
import Image from "next/image";
import type { RoomPhoto } from "@/lib/room-photos";

interface Props {
  title: string;
  imageUrl: string;
  width: number;
  height: number;
  sold?: boolean;
  roomPhoto?: RoomPhoto;
}

export function ArtworkPhotos({ title, imageUrl, width, height, sold, roomPhoto }: Props) {
  const [showRoom, setShowRoom] = useState(false);
  const current =
    showRoom && roomPhoto
      ? { src: roomPhoto.src, width: roomPhoto.width, height: roomPhoto.height, alt: `${title} shown in a room` }
      : { src: imageUrl, width, height, alt: title };

  return (
    <div>
      <div
        className="relative overflow-hidden bg-sand/30"
        style={{ aspectRatio: current.width + "/" + current.height }}
      >
        <Image
          key={current.src}
          src={current.src}
          alt={current.alt}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
        {sold && (
          <div className="absolute top-3 right-3 bg-coral text-pearl text-xs px-3 py-1 uppercase tracking-wider">
            Sold
          </div>
        )}
      </div>
      {roomPhoto && (
        <div className="mt-2 flex gap-2" role="group" aria-label={`${title} photos`}>
          {[
            { room: false, src: imageUrl, label: "Painting" },
            { room: true, src: roomPhoto.src, label: "In a room" },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setShowRoom(t.room)}
              aria-pressed={showRoom === t.room}
              className={`relative h-14 w-14 overflow-hidden border-2 transition-colors ${
                showRoom === t.room ? "border-turquoise" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={t.src} alt={`${title}: ${t.label}`} fill className="object-cover" sizes="56px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
