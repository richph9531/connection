import { Badge } from "@/components/ui/badge";
import { heartIdolLabel, moodFor, triggerLabel } from "@/lib/checkin/options";

export function CleanBadge({ clean }: { clean: boolean }) {
  return clean ? <Badge>Clean</Badge> : <Badge variant="secondary">Hard day</Badge>;
}

export function MoodFace({ mood }: { mood: number }) {
  const info = moodFor(mood);
  if (!info) return null;
  return (
    <span role="img" aria-label={`Mood: ${info.label}`} title={info.label} className="text-xl leading-none">
      {info.face}
    </span>
  );
}

function BadgeList({ values, label }: { values: string[]; label: (value: string) => string }) {
  if (!values.length) return <span className="text-muted-foreground">None</span>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <li key={value}>
          <Badge variant="outline">{label(value)}</Badge>
        </li>
      ))}
    </ul>
  );
}

export function TriggerList({ triggers }: { triggers: string[] }) {
  return <BadgeList values={triggers} label={triggerLabel} />;
}

export function HeartIdolList({ idols }: { idols: string[] }) {
  return <BadgeList values={idols} label={heartIdolLabel} />;
}
