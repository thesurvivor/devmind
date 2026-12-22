export function IconButton({ icon, onClick }: { icon: string; onClick: () => void }) {
  return (
    <button className="icon" onClick={onClick}>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}
