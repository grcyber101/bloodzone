const assetPath = `${import.meta.env.BASE_URL}assets/broadcast/`;
const presenters = [
  { file: "max-sterling.webp", name: "Max Sterling", title: "The King of Prime Time", alt: "Max Sterling smiles in an ivory suit, open black silk shirt and gold jewellery." },
  { file: "nikki-vice.webp", name: "Nikki Vice", title: "Beauty, Brains and Brutality", alt: "Nikki Vice in black leather with platinum-blonde hair and chrome jewellery." },
] as const;

export function BroadcastStudio({ onBack }: { onBack: () => void }) {
  return (
    <section className="broadcast-studio" aria-label="Broadcast Studio artwork">
      <button type="button" className="studio-back" autoFocus onClick={onBack}>Back to Match Lab</button>
      <figure>
        <img src={assetPath + "broadcast-studio.webp"} width={1254} height={1254} decoding="async"
          alt="Max Sterling on the left and Nikki Vice on the right behind the chrome BLOODZONE broadcast desk." />
      </figure>
      <div className="studio-presenters">
        {presenters.map(({ file, name, title, alt }) => (
          <figure key={file}>
            <img src={assetPath + file} alt={alt} width={800} height={1000} loading="lazy" decoding="async" />
            <figcaption><strong>{name}</strong><span>{title}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
