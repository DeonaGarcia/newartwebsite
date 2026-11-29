/**
 * "In a room" photos shown as a second picture for some paintings.
 * Keyed by the painting's main imageUrl so it works for both the Blob
 * catalog and the static fallback. To add one, drop the photo in
 * public/art/rooms/ and add a line here.
 */
export interface RoomPhoto {
  src: string;
  width: number;
  height: number;
}

const roomPhotos: Record<string, RoomPhoto> = {
  "/art/IMG_0628.jpg": { src: "/art/rooms/sunday-in-the-bay-room.jpg", width: 793, height: 990 },
  "/art/IMG_0389.jpg": { src: "/art/rooms/sunset-glow-room.jpg", width: 792, height: 990 },
  "/art/IMG_0626.jpg": { src: "/art/rooms/into-the-deep-room.jpg", width: 1120, height: 700 },
  "/art/GA_3645.jpg": { src: "/art/rooms/hookena-beach-room.jpg", width: 793, height: 990 },
  "/art/volcano.jpg": { src: "/art/rooms/volcano-dreams-room.jpg", width: 1118, height: 702 },
  "/art/IMG_0586.jpg": { src: "/art/rooms/iiwi-room.jpg", width: 768, height: 1024 },
  "/art/GA_3631.jpg": { src: "/art/rooms/honaunau-bay-room.jpg", width: 792, height: 990 },
  "/art/IMG_2345.jpg": { src: "/art/rooms/palila-birds-room.jpg", width: 1120, height: 702 },
};

export function getRoomPhoto(imageUrl: string): RoomPhoto | undefined {
  return roomPhotos[imageUrl];
}
