const links = [
  { href: "#atolyeler", label: "Atölyeler" },
  { href: "#takvim", label: "Takvim" },
  { href: "#iletisim", label: "İletişim" },
];

export function Menu() {
  return (
    <nav aria-label="Ana menü" className="menu">
      {links.map((l) => (
        <a key={l.href} href={l.href}>
          {l.label}
        </a>
      ))}
    </nav>
  );
}
