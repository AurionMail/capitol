export function StateDot({ label, present, hold }: { label: string; present: boolean; hold: boolean }) {
  const text = hold ? `${label}: account currently on hold` : `${label}: ${present ? "present" : "missing"}`;
  return (
    <span
      className={`size-2.5 rounded-full ${hold ? "bg-destructive" :(present ? "bg-success" : "bg-warning")}`}
      title={text}
      role="img"
      aria-label={text}
    />
  );
}

export function KeyIcon() {
  return (
    <svg className="size-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.88,14.13Q4,13.25 4,12T4.88,9.88T7,9T9.13,9.88T10,12T9.13,14.13T7,15T4.88,14.13ZM7,18q1.93,0 3.48-1.1T12.65,14H13l1.3,1.3q0.15,0.15 0.32,0.21T15,15.58t0.38-0.06T15.7,15.3L17,14l1.75,1.38q0.15,0.13 0.34,0.19t0.39,0.04t0.36-0.11t0.29-0.24l2.25-2.58q0.13-0.15 0.19-0.32t0.06-0.38q0-0.2-0.07-0.36t-0.2-0.29L21.33,10.3q-0.15-0.15-0.34-0.22T20.6,10H12.65q-0.6-1.7-2.11-2.85T7,6Q4.5,6 2.75,7.75T1,12t1.75,4.25T7,18Z" />
    </svg>
  );
}