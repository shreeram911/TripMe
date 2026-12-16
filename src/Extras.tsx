import { useEffect, useState } from "react";
import { money, type Trip } from "./model";
import { settle, split } from "./engine";
export function Group({
  t,
  save,
}: {
  t: Trip;
  save: (a: Partial<Trip>) => void;
}) {
  const n = t.q.people + t.q.children,
    total =
      t.expenses.reduce((s, a) => s + Math.round(a.amount * 100), 0) / 100;
  const [names, setNames] = useState(
    t.group?.names.join(", ") ||
      [...new Set(t.expenses.map((e) => e.paid))].join(", "),
  );
  const [custom, setCustom] = useState(t.group?.shares.join(", ") || "");
  const people = names.split(",").map((s) => s.trim());
  const amounts = custom.trim()
    ? custom.split(",").map((v) => +v.trim())
    : split(total, n);
  const moves = settle(people, amounts, t.expenses);
  return (
    <div className="panel">
      <h3>Settle up</h3>
      <p>
        Enter all {n} names using the same spelling as each payer. Leave amounts
        blank for an equal split.
      </p>
      <div className="grid">
        <label>
          Travellers
          <input
            value={names}
            onChange={(e) => setNames(e.target.value)}
            placeholder="Me, Ravi"
          />
        </label>
        <label>
          Custom shares ₹ in order
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="150, 100"
          />
        </label>
      </div>
      {people.length !== n || !moves ? (
        <p>Use unique names and shares totalling {money(total)}.</p>
      ) : (
        <>
          {moves.length ? (
            moves.map((m, i) => (
              <p key={i}>
                {m.from} pays {m.to} {money(m.amount)}
              </p>
            ))
          ) : (
            <p>Everyone is even.</p>
          )}
          <button
            onClick={() =>
              save({
                group: { names: people, shares: custom.trim() ? amounts : [] },
              })
            }
          >
            Save split settings
          </button>
        </>
      )}
    </div>
  );
}
function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("TripMePhotos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function photos<T>(op: (s: IDBObjectStore) => IDBRequest<T>) {
  const d = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = d.transaction("photos", "readwrite"),
        r = op(tx.objectStore("photos"));
      tx.oncomplete = () => resolve(r.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    d.close();
  }
}
export const removePhotos = (id?: string) =>
  photos((s) => (id ? s.delete(id) : s.clear()));
export function Memories({ id }: { id: string }) {
  const [list, set] = useState<string[]>([]),
    [msg, say] = useState("");
  useEffect(() => {
    photos((s) => s.get(id))
      .then((a) => set(a || []))
      .catch(() => say("Photo storage unavailable"));
  }, [id]);
  async function save(a: string[]) {
    try {
      await photos((s) => s.put(a, id));
      set(a);
      say("Saved locally");
    } catch {
      say("Could not save to device.");
    }
  }
  async function add(file: File) {
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 8000000 ||
        list.length >= 20
      )
        throw Error();
      const pic = await createImageBitmap(file);
      const k = Math.min(1, 1200 / Math.max(pic.width, pic.height)),
        canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(pic.width * k));
      canvas.height = Math.max(1, Math.round(pic.height * k));
      canvas
        .getContext("2d")!
        .drawImage(pic, 0, 0, canvas.width, canvas.height);
      pic.close();
      await save([...list, canvas.toDataURL("image/jpeg", 0.85)]);
    } catch {
      say("Choose a JPEG, PNG or WebP under 8 MB. Limit 20 photos.");
    }
  }
  return (
    <>
      <h3>Travel memories</h3>
      <p>
        Compressed copies stay on this device. Photos are excluded from exports
        and cloud sync.
      </p>
      <input
        aria-label="Add trip photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) add(file);
          e.target.value = "";
        }}
      />
      <p role="status">{msg}</p>
      <div className="grid">
        {list.map((url, i) => (
          <div key={i}>
            <img src={url} className="cover" alt={"Memory " + (i + 1)} />
            <button onClick={() => save(list.filter((_, j) => j !== i))}>
              Delete photo
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
