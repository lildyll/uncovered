import { Trophy } from "lucide-react";

export default function LobbyTrophies({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span role="img" aria-label={`${count} ${count === 1 ? "trophy" : "trophies"}`} title={`${count} trophies earned in this room`} className="mt-1 flex w-fit items-center gap-0.5 text-amber-600 dark:text-amber-300">
      {Array.from({ length: count > 3 ? 1 : count }, (_, i) => (
        <Trophy key={i} aria-hidden="true" className="h-4 w-4 shrink-0 fill-amber-200 dark:fill-amber-900 motion-safe:animate-[lobbyTrophyPop_350ms_ease-out_both]" />
      ))}
      {count > 3 && <span aria-hidden="true" className="ml-1 text-xs font-black">×{count}</span>}
      <style>{`@keyframes lobbyTrophyPop { from { transform: scale(.65); opacity: .3; } to { transform: scale(1); opacity: 1; } }`}</style>
    </span>
  );
}
