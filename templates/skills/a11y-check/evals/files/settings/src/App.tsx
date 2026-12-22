import { useState } from "react";
import { IconButton } from "./IconButton";
import { photo } from "./photo";

const integrations = [
  { name: "GitHub", connected: true },
  { name: "Slack", connected: false },
];

export function App() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <main>
      <h1>Ayarlar</h1>
      <section className="profile">
        <img src={photo} width={64} height={64} />
        <div>
          <h2>Deniz Kaya</h2>
          <p className="muted">Son giriş: dün 18.40</p>
        </div>
        <IconButton icon="✎" onClick={() => setOpen(true)} />
      </section>

      <h2>Bağlantılar</h2>
      <ul className="integrations">
        {integrations.map((i) => (
          <li key={i.name}>
            <span className={i.connected ? "dot on" : "dot off"} /> {i.name}
          </li>
        ))}
      </ul>

      <div className="toggle" onClick={() => setOpen(!open)}>
        Gelişmiş ayarlar
      </div>
      {open && (
        <label>
          Oturum süresi (dakika) <input type="number" defaultValue={30} />
        </label>
      )}

      <div className="actions">
        <button className="save" onClick={() => setSaved(true)}>
          Kaydet
        </button>
        {saved && <span>Kaydedildi</span>}
      </div>
    </main>
  );
}
